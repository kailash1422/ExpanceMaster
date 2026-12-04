import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  increment,
  onSnapshot,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import type {
  Account,
  Category,
  Expense,
  Income,
  IncomeSource,
  LendingRecord,
  BorrowingRecord,
  PaymentMode,
  RecurringPayment,
  RecoveryTransaction,
  RepaymentTransaction,
  AppNotification,
  SmsEntry,
  SmsSyncSettings,
  SyncStatus,
} from '../types';
import {
  initialAccounts,
  initialCategories,
  initialExpenses,
  initialIncomes,
  initialLendings,
  initialBorrowings,
  initialRecurring,
} from '../data/initialData';
import { generateId, parseDateToISO, getDaysDiff } from '../utils/formatters';
import {
  buildExpenseTitleFromSms,
  buildIncomeTitleFromSms,
  parseBankSms,
  type ParsedSmsResult,
} from '../utils/smsParser';
import SmsInbox, { isAndroidSmsSupported } from '../plugins/smsInbox';
import { db } from '../firebase/config';
import {
  getUserCollectionRef,
  getUserDocRef,
  getUserItemDocRef,
  patchUserItem,
  removeUserItem,
  replaceUserDatabase,
  starterAccounts,
  stripUndefined,
  updateUserProfileDoc,
  upsertUserItem,
  type FinancialDataSnapshot,
} from '../firebase/firestoreService';
import { useAuth } from './AuthContext';

interface FinancialContextType {
  // Data
  accounts: Account[];
  categories: Category[];
  expenses: Expense[];
  incomes: Income[];
  lendings: LendingRecord[];
  borrowings: BorrowingRecord[];
  recurring: RecurringPayment[];
  smsEntries: SmsEntry[];
  smsSettings: SmsSyncSettings;
  smsPermissionGranted: boolean | null;
  notificationPermissionGranted: boolean | null;
  isSmsSyncing: boolean;
  notifications: AppNotification[];

  // Sync & loading state
  isDataLoading: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;

  // Expense operations
  addExpense: (expense: Omit<Expense, 'id' | 'createdAt'>) => void;
  updateExpense: (id: string, expense: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;

  // Income operations
  addIncome: (income: Omit<Income, 'id' | 'createdAt'>) => void;
  updateIncome: (id: string, income: Partial<Income>) => void;
  deleteIncome: (id: string) => void;

  // Lending operations
  addLending: (lending: Omit<LendingRecord, 'id' | 'createdAt' | 'recoveries'>) => void;
  updateLending: (id: string, lending: Partial<LendingRecord>) => void;
  deleteLending: (id: string) => void;
  addRecovery: (lendingId: string, recovery: Omit<RecoveryTransaction, 'id' | 'createdAt'>) => void;
  deleteRecovery: (lendingId: string, recoveryId: string) => void;

  // Borrowing operations
  addBorrowing: (borrowing: Omit<BorrowingRecord, 'id' | 'createdAt' | 'repayments'>) => void;
  updateBorrowing: (id: string, borrowing: Partial<BorrowingRecord>) => void;
  deleteBorrowing: (id: string) => void;
  addRepayment: (borrowingId: string, repayment: Omit<RepaymentTransaction, 'id' | 'createdAt'>) => void;
  deleteRepayment: (borrowingId: string, repaymentId: string) => void;

  // Recurring & EMI operations
  addRecurring: (recurring: Omit<RecurringPayment, 'id'>) => void;
  updateRecurring: (id: string, recurring: Partial<RecurringPayment>) => void;
  deleteRecurring: (id: string) => void;
  markRecurringPaid: (id: string, paymentDate?: string) => void;

  // Categories & Accounts
  addCategory: (category: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, category: Partial<Category>) => void;
  deleteCategory: (id: string) => void;
  addAccount: (account: Omit<Account, 'id'>) => Account | undefined;
  updateAccount: (id: string, account: Partial<Account>) => void;
  deleteAccount: (id: string) => void;

  // System & Cloud DB Management
  resetAllData: () => Promise<void>;
  clearAllData: () => Promise<void>;
  importUserData: (data: FinancialDataSnapshot) => Promise<void>;
  markNotificationRead: (id: string) => void;
  clearNotifications: () => void;

  // Mobile SMS / Messenger Auto-Tracker
  updateSmsSettings: (updates: Partial<SmsSyncSettings>) => Promise<void>;
  requestAndroidSmsPermission: () => Promise<boolean>;
  openAndroidNotificationSettings: () => Promise<void>;
  refreshAndroidPermissions: () => Promise<void>;
  syncAndroidSmsInbox: (options?: {
    lookbackDays?: number;
  }) => Promise<{ scanned: number; detected: number; added: number; queued: number }>;
  processRawSmsMessage: (
    sender: string,
    body: string,
    receivedAtMs?: number
  ) => Promise<{
    detected: boolean;
    status?: 'added' | 'pending' | 'duplicate';
    entry?: SmsEntry;
  }>;
  approveSmsEntry: (
    entryId: string,
    overrides?: {
      title?: string;
      amount?: number;
      date?: string;
      account?: string;
      paymentMode?: PaymentMode;
      category?: string;
      source?: IncomeSource;
      merchantOrParty?: string;
      notes?: string;
    }
  ) => Promise<void>;
  ignoreSmsEntry: (entryId: string) => Promise<void>;
  deleteSmsEntry: (entryId: string) => Promise<void>;
  clearIgnoredSmsEntries: () => Promise<void>;

  // Computed Financial Totals
  summary: {
    totalIncome: number;
    totalExpenses: number;
    availableBalance: number;
    totalMoneyGiven: number;
    totalMoneyReceivedBack: number;
    totalMoneyBorrowed: number;
    totalMoneyRepaid: number;
    pendingReceivables: number;
    pendingPayables: number;
    upcomingPaymentsTotal: number;
    netCashFlow: number;
    savingsRate: number;
  };
}

const FinancialContext = createContext<FinancialContextType | undefined>(undefined);

export const FinancialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const uid = user?.uid;

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [lendings, setLendings] = useState<LendingRecord[]>([]);
  const [borrowings, setBorrowings] = useState<BorrowingRecord[]>([]);
  const [recurring, setRecurring] = useState<RecurringPayment[]>([]);
  const [smsEntries, setSmsEntries] = useState<SmsEntry[]>([]);
  const [smsSettings, setSmsSettings] = useState<SmsSyncSettings>({
    enabled: false,
    autoAdd: false,
  });
  const [smsPermissionGranted, setSmsPermissionGranted] = useState<boolean | null>(null);
  const [notificationPermissionGranted, setNotificationPermissionGranted] = useState<boolean | null>(null);
  const [isSmsSyncing, setIsSmsSyncing] = useState<boolean>(false);
  const [readNotifications, setReadNotifications] = useState<string[]>([]);

  const [isDataLoading, setIsDataLoading] = useState<boolean>(Boolean(uid && db));
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(uid && db ? 'syncing' : 'idle');
  const [syncError, setSyncError] = useState<string | null>(null);

  // Real-time user-wise Firestore subscriptions
  useEffect(() => {
    if (!uid || !db) {
      return;
    }

    const loaded = new Set<string>();
    const TOTAL_SUBSCRIPTIONS = 9;
    const markLoaded = (key: string) => {
      loaded.add(key);
      if (loaded.size >= TOTAL_SUBSCRIPTIONS) {
        setIsDataLoading(false);
        setSyncStatus('synced');
      }
    };

    const handleSnapshotError = (err: Error) => {
      console.error('Firestore sync error:', err);
      setSyncStatus('error');
      setSyncError(err.message || 'Failed to sync with Firebase.');
      setIsDataLoading(false);
    };

    const unsubProfile = onSnapshot(
      getUserDocRef(uid),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setReadNotifications(Array.isArray(data.readNotifications) ? data.readNotifications : []);
          if (data.smsSettings && typeof data.smsSettings === 'object') {
            const raw = data.smsSettings as Partial<SmsSyncSettings>;
            setSmsSettings({
              enabled: Boolean(raw.enabled),
              autoAdd: Boolean(raw.autoAdd),
              defaultExpenseAccount: raw.defaultExpenseAccount,
              defaultIncomeAccount: raw.defaultIncomeAccount,
              lastSyncedAt: raw.lastSyncedAt,
            });
          }
        }
        markLoaded('profile');
      },
      handleSnapshotError
    );

    const unsubAccounts = onSnapshot(
      getUserCollectionRef(uid, 'accounts'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Account);
        list.sort((a, b) => a.name.localeCompare(b.name));
        setAccounts(list);
        markLoaded('accounts');
      },
      handleSnapshotError
    );

    const unsubCategories = onSnapshot(
      getUserCollectionRef(uid, 'categories'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Category);
        list.sort((a, b) => a.name.localeCompare(b.name));
        setCategories(list);
        markLoaded('categories');
      },
      handleSnapshotError
    );

    const unsubExpenses = onSnapshot(
      getUserCollectionRef(uid, 'expenses'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Expense);
        list.sort(
          (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
        );
        setExpenses(list);
        markLoaded('expenses');
      },
      handleSnapshotError
    );

    const unsubIncomes = onSnapshot(
      getUserCollectionRef(uid, 'incomes'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Income);
        list.sort(
          (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
        );
        setIncomes(list);
        markLoaded('incomes');
      },
      handleSnapshotError
    );

    const unsubLendings = onSnapshot(
      getUserCollectionRef(uid, 'lendings'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as LendingRecord);
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setLendings(list);
        markLoaded('lendings');
      },
      handleSnapshotError
    );

    const unsubBorrowings = onSnapshot(
      getUserCollectionRef(uid, 'borrowings'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as BorrowingRecord);
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setBorrowings(list);
        markLoaded('borrowings');
      },
      handleSnapshotError
    );

    const unsubRecurring = onSnapshot(
      getUserCollectionRef(uid, 'recurring'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as RecurringPayment);
        list.sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
        setRecurring(list);
        markLoaded('recurring');
      },
      handleSnapshotError
    );

    const unsubSmsEntries = onSnapshot(
      getUserCollectionRef(uid, 'smsEntries'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as SmsEntry);
        list.sort(
          (a, b) =>
            b.receivedAt.localeCompare(a.receivedAt) || b.createdAt.localeCompare(a.createdAt)
        );
        setSmsEntries(list);
        markLoaded('smsEntries');
      },
      handleSnapshotError
    );

    return () => {
      unsubProfile();
      unsubAccounts();
      unsubCategories();
      unsubExpenses();
      unsubIncomes();
      unsubLendings();
      unsubBorrowings();
      unsubRecurring();
      unsubSmsEntries();
    };
  }, [uid]);

  const runDbAction = useCallback(async (action: () => Promise<void>) => {
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      await action();
      setSyncStatus('synced');
    } catch (err) {
      console.error('Database write error:', err);
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Failed to save changes to Firebase.');
    }
  }, []);

          /**
           * Accumulates balance changes per account ID and appends a single atomic increment()
           * update per affected account into the Firestore WriteBatch.
           */
          const applyAccountDeltasToBatch = useCallback(
            (batch: WriteBatch, userId: string, deltas: Array<{ accountName: string; delta: number }>) => {
              const merged = new Map<string, number>();
              for (const { accountName, delta } of deltas) {
                if (!delta) continue;
                const matched = accounts.find(
                  (acc) => acc.name.toLowerCase() === accountName.toLowerCase()
                );
                if (matched) {
                  merged.set(matched.id, (merged.get(matched.id) || 0) + delta);
                }
}
merged.forEach((totalDelta, accountId) => {
  if (totalDelta !== 0) {
    batch.update(getUserItemDocRef(userId, 'accounts', accountId), {
      balance: increment(totalDelta),
    });
  }
});
    },
[accounts]
  );

// Expense Handlers
const addExpense = (expenseData: Omit<Expense, 'id' | 'createdAt'>) => {
  if (!uid || !db) return;
  const newExpense: Expense = {
    ...expenseData,
    id: generateId('EXP'),
    createdAt: new Date().toISOString(),
  };
  const firestore = db;
  void runDbAction(async () => {
    const batch = writeBatch(firestore);
    batch.set(getUserItemDocRef(uid, 'expenses', newExpense.id), stripUndefined(newExpense));
    applyAccountDeltasToBatch(batch, uid, [
      { accountName: expenseData.paidFromAccount, delta: -expenseData.amount },
    ]);
    await batch.commit();
  });
};

const updateExpense = (id: string, updated: Partial<Expense>) => {
        if (!uid || !db) return;
        const item = expenses.find((e) => e.id === id);
        if (!item) return;

  const oldAmount = item.amount;
  const newAmount = updated.amount !== undefined ? updated.amount : oldAmount;
  const oldAcc = item.paidFromAccount;
  const newAcc = updated.paidFromAccount || oldAcc;

  const deltas =
    oldAcc === newAcc
      ? [{ accountName: oldAcc, delta: oldAmount - newAmount }]
      : [
        { accountName: oldAcc, delta: oldAmount },
        { accountName: newAcc, delta: -newAmount },
      ];

  const firestore = db;
  void runDbAction(async () => {
    const batch = writeBatch(firestore);
    batch.update(getUserItemDocRef(uid, 'expenses', id), stripUndefined(updated));
    applyAccountDeltasToBatch(batch, uid, deltas);
    await batch.commit();
  });
};

const deleteExpense = (id: string) => {
  if (!uid || !db) return;
  const toDelete = expenses.find((e) => e.id === id);
  const firestore = db;
  void runDbAction(async () => {
    const batch = writeBatch(firestore);
    batch.delete(getUserItemDocRef(uid, 'expenses', id));
    if (toDelete) {
      applyAccountDeltasToBatch(batch, uid, [
        { accountName: toDelete.paidFromAccount, delta: toDelete.amount },
      ]);
    }
    await batch.commit();
  });
};

// Income Handlers
const addIncome = (incomeData: Omit<Income, 'id' | 'createdAt'>) => {
  if (!uid || !db) return;
  const newIncome: Income = {
    ...incomeData,
    id: generateId('INC'),
    createdAt: new Date().toISOString(),
  };
  const firestore = db;
  void runDbAction(async () => {
    const batch = writeBatch(firestore);
    batch.set(getUserItemDocRef(uid, 'incomes', newIncome.id), stripUndefined(newIncome));
    applyAccountDeltasToBatch(batch, uid, [
      { accountName: incomeData.receivedInAccount, delta: incomeData.amount },
    ]);
    await batch.commit();
  });
};

const updateIncome = (id: string, updated: Partial<Income>) => {
        if (!uid || !db) return;
        const item = incomes.find((i) => i.id === id);
        if (!item) return;

  const oldAmount = item.amount;
  const newAmount = updated.amount !== undefined ? updated.amount : oldAmount;
  const oldAcc = item.receivedInAccount;
  const newAcc = updated.receivedInAccount || oldAcc;

  const deltas =
    oldAcc === newAcc
      ? [{ accountName: oldAcc, delta: newAmount - oldAmount }]
      : [
        { accountName: oldAcc, delta: -oldAmount },
        { accountName: newAcc, delta: newAmount },
      ];

  const firestore = db;
  void runDbAction(async () => {
    const batch = writeBatch(firestore);
    batch.update(getUserItemDocRef(uid, 'incomes', id), stripUndefined(updated));
    applyAccountDeltasToBatch(batch, uid, deltas);
    await batch.commit();
  });
};

const deleteIncome = (id: string) => {
  if (!uid || !db) return;
  const toDelete = incomes.find((i) => i.id === id);
  const firestore = db;
  void runDbAction(async () => {
    const batch = writeBatch(firestore);
    batch.delete(getUserItemDocRef(uid, 'incomes', id));
    if (toDelete) {
      applyAccountDeltasToBatch(batch, uid, [
        { accountName: toDelete.receivedInAccount, delta: -toDelete.amount },
      ]);
    }
    await batch.commit();
  });
};

// Lending Handlers
const addLending = (lendingData: Omit<LendingRecord, 'id' | 'createdAt' | 'recoveries'>) => {
  if (!uid || !db) return;
  const newLending: LendingRecord = {
    ...lendingData,
    id: generateId('LEN'),
    recoveries: [],
    createdAt: new Date().toISOString(),
  };
  const firestore = db;
  void runDbAction(async () => {
    const batch = writeBatch(firestore);
    batch.set(getUserItemDocRef(uid, 'lendings', newLending.id), stripUndefined(newLending));
    applyAccountDeltasToBatch(batch, uid, [
      { accountName: lendingData.givenFromAccount, delta: -lendingData.amountGiven },
    ]);
    await batch.commit();
  });
};

const updateLending = (id: string, updated: Partial<LendingRecord>) => {
  if (!uid) return;
  void runDbAction(() => patchUserItem(uid, 'lendings', id, updated as Record<string, unknown>));
};

const deleteLending = (id: string) => {
  if (!uid || !db) return;
  const toDelete = lendings.find((l) => l.id === id);
  const firestore = db;
  void runDbAction(async () => {
    const batch = writeBatch(firestore);
    batch.delete(getUserItemDocRef(uid, 'lendings', id));
    if (toDelete) {
      const deltas = [
        { accountName: toDelete.givenFromAccount, delta: toDelete.amountGiven },
        ...toDelete.recoveries.map((rec) => ({
          accountName: rec.receivedInAccount,
          delta: -rec.amountReceived,
        })),
      ];
      applyAccountDeltasToBatch(batch, uid, deltas);
    }
    await batch.commit();
  });
};

  const addRecovery = (
    lendingId: string,
    recoveryData: Omit<RecoveryTransaction, 'id' | 'createdAt'>
  ) => {
    if (!uid || !db) return;
    const item = lendings.find((l) => l.id === lendingId);
    if (!item) return;

    const newRecovery: RecoveryTransaction = {
      ...recoveryData,
      id: generateId('REC'),
      createdAt: new Date().toISOString(),
    };

    const updatedRecoveries = [...item.recoveries, newRecovery];
    const totalReceived = updatedRecoveries.reduce((sum, r) => sum + r.amountReceived, 0);
    let newStatus = item.status;
    if (totalReceived >= item.amountGiven) {
      newStatus = 'Fully Received';
    } else if (totalReceived > 0) {
      newStatus = 'Partially Received';
    }

    const firestore = db;
    void runDbAction(async () => {
      const batch = writeBatch(firestore);
      batch.update(
        getUserItemDocRef(uid, 'lendings', lendingId),
        stripUndefined({
          recoveries: updatedRecoveries,
          status: newStatus,
        })
      );
      applyAccountDeltasToBatch(batch, uid, [
        { accountName: recoveryData.receivedInAccount, delta: recoveryData.amountReceived },
      ]);
      await batch.commit();
    });
  };

  const deleteRecovery = (lendingId: string, recoveryId: string) => {
    if (!uid || !db) return;
    const item = lendings.find((l) => l.id === lendingId);
    if (!item) return;

    const recToDelete = item.recoveries.find((r) => r.id === recoveryId);
    const updatedRecoveries = item.recoveries.filter((r) => r.id !== recoveryId);
    const totalReceived = updatedRecoveries.reduce((sum, r) => sum + r.amountReceived, 0);

    let newStatus = item.status;
    if (totalReceived >= item.amountGiven) {
      newStatus = 'Fully Received';
    } else if (totalReceived > 0) {
      newStatus = 'Partially Received';
    } else {
      newStatus = 'Pending';
    }

    const firestore = db;
    void runDbAction(async () => {
      const batch = writeBatch(firestore);
      batch.update(
        getUserItemDocRef(uid, 'lendings', lendingId),
        stripUndefined({
          recoveries: updatedRecoveries,
          status: newStatus,
        })
      );
      if (recToDelete) {
        applyAccountDeltasToBatch(batch, uid, [
          { accountName: recToDelete.receivedInAccount, delta: -recToDelete.amountReceived },
        ]);
      }
      await batch.commit();
    });
  };

  // Borrowing Handlers
    const addBorrowing = (
      borrowingData: Omit<BorrowingRecord, 'id' | 'createdAt' | 'repayments'>
    ) => {
      if (!uid || !db) return;
      const newBorrowing: BorrowingRecord = {
        ...borrowingData,
        id: generateId('BOR'),
        repayments: [],
        createdAt: new Date().toISOString(),
      };
      const firestore = db;
      void runDbAction(async () => {
        const batch = writeBatch(firestore);
        batch.set(getUserItemDocRef(uid, 'borrowings', newBorrowing.id), stripUndefined(newBorrowing));
        applyAccountDeltasToBatch(batch, uid, [
          { accountName: borrowingData.receivedInAccount, delta: borrowingData.amountBorrowed },
        ]);
        await batch.commit();
      });
    };

    const updateBorrowing = (id: string, updated: Partial<BorrowingRecord>) => {
      if (!uid) return;
      void runDbAction(() => patchUserItem(uid, 'borrowings', id, updated as Record<string, unknown>));
    };

    const deleteBorrowing = (id: string) => {
      if (!uid || !db) return;
      const toDelete = borrowings.find((b) => b.id === id);
      const firestore = db;
      void runDbAction(async () => {
        const batch = writeBatch(firestore);
        batch.delete(getUserItemDocRef(uid, 'borrowings', id));
        if (toDelete) {
          const deltas = [
            { accountName: toDelete.receivedInAccount, delta: -toDelete.amountBorrowed },
            ...toDelete.repayments.map((rep) => ({
              accountName: rep.paidFromAccount,
              delta: rep.amountPaid,
            })),
          ];
          applyAccountDeltasToBatch(batch, uid, deltas);
        }
        await batch.commit();
      });
    };

      const addRepayment = (
        borrowingId: string,
        repaymentData: Omit<RepaymentTransaction, 'id' | 'createdAt'>
      ) => {
        if (!uid || !db) return;
        const item = borrowings.find((b) => b.id === borrowingId);
        if (!item) return;

        const newRepayment: RepaymentTransaction = {
          ...repaymentData,
          id: generateId('REP'),
          createdAt: new Date().toISOString(),
        };

        const updatedRepayments = [...item.repayments, newRepayment];
        const totalRepaid = updatedRepayments.reduce((sum, r) => sum + r.amountPaid, 0);
        let newStatus = item.status;
        if (totalRepaid >= item.amountBorrowed) {
          newStatus = 'Fully Repaid';
        } else if (totalRepaid > 0) {
          newStatus = 'Partially Repaid';
        }

        const firestore = db;
        void runDbAction(async () => {
          const batch = writeBatch(firestore);
          batch.update(
            getUserItemDocRef(uid, 'borrowings', borrowingId),
            stripUndefined({
              repayments: updatedRepayments,
              status: newStatus,
            })
          );
          applyAccountDeltasToBatch(batch, uid, [
            { accountName: repaymentData.paidFromAccount, delta: -repaymentData.amountPaid },
          ]);
          await batch.commit();
        });
      };

      const deleteRepayment = (borrowingId: string, repaymentId: string) => {
        if (!uid || !db) return;
        const item = borrowings.find((b) => b.id === borrowingId);
        if (!item) return;

        const repToDelete = item.repayments.find((r) => r.id === repaymentId);
        const updatedRepayments = item.repayments.filter((r) => r.id !== repaymentId);
        const totalRepaid = updatedRepayments.reduce((sum, r) => sum + r.amountPaid, 0);

        let newStatus = item.status;
        if (totalRepaid >= item.amountBorrowed) {
          newStatus = 'Fully Repaid';
        } else if (totalRepaid > 0) {
          newStatus = 'Partially Repaid';
        } else {
          newStatus = 'Pending';
        }

        const firestore = db;
        void runDbAction(async () => {
          const batch = writeBatch(firestore);
          batch.update(
            getUserItemDocRef(uid, 'borrowings', borrowingId),
            stripUndefined({
              repayments: updatedRepayments,
              status: newStatus,
            })
          );
          if (repToDelete) {
            applyAccountDeltasToBatch(batch, uid, [
              { accountName: repToDelete.paidFromAccount, delta: repToDelete.amountPaid },
            ]);
          }
          await batch.commit();
        });
      };

      // Recurring Handlers
      const addRecurring = (recurringData: Omit<RecurringPayment, 'id'>) => {
        if (!uid) return;
        const newRec: RecurringPayment = {
          ...recurringData,
          id: generateId('REC-PAY'),
        };
        void runDbAction(() => upsertUserItem(uid, 'recurring', newRec));
      };

      const updateRecurring = (id: string, updated: Partial<RecurringPayment>) => {
        if (!uid) return;
        void runDbAction(() => patchUserItem(uid, 'recurring', id, updated as Record<string, unknown>));
      };

      const deleteRecurring = (id: string) => {
        if (!uid) return;
        void runDbAction(() => removeUserItem(uid, 'recurring', id));
      };

      const markRecurringPaid = (id: string, paymentDate?: string) => {
        if (!uid || !db) return;
        const item = recurring.find((r) => r.id === id);
        if (!item) return;

        const actualDate = paymentDate || parseDateToISO();
          const newExpense: Expense = {
            id: generateId('EXP'),
            title: `${item.title} (Auto Payment)`,
            date: actualDate,
            category: item.category,
            amount: item.amount,
            paymentMode: 'Net Banking',
            paidFromAccount: item.linkedAccount,
            description: `Recurring payment for ${item.title}`,
            tags: ['recurring', item.type.toLowerCase()],
        createdAt: new Date().toISOString(),
    };

      const currentDate = new Date(item.nextDueDate);
      const nextDate = new Date(currentDate);

      switch (item.frequency) {
        case 'Monthly':
          nextDate.setMonth(nextDate.getMonth() + 1);
          break;
        case 'Quarterly':
          nextDate.setMonth(nextDate.getMonth() + 3);
          break;
        case 'Half-Yearly':
          nextDate.setMonth(nextDate.getMonth() + 6);
          break;
        case 'Yearly':
          nextDate.setFullYear(nextDate.getFullYear() + 1);
          break;
      }

      const newNextDue = parseDateToISO(nextDate);
      const newPaidCount = item.paidInstallments + 1;
      const isCompleted = item.totalInstallments ? newPaidCount >= item.totalInstallments : false;

        const firestore = db;
        void runDbAction(async () => {
          const batch = writeBatch(firestore);
          batch.set(getUserItemDocRef(uid, 'expenses', newExpense.id), stripUndefined(newExpense));
          applyAccountDeltasToBatch(batch, uid, [
            { accountName: item.linkedAccount, delta: -item.amount },
          ]);
          batch.update(
            getUserItemDocRef(uid, 'recurring', id),
            stripUndefined({
              nextDueDate: newNextDue,
              paidInstallments: newPaidCount,
              status: isCompleted ? 'Completed' : 'Active',
            })
          );
          await batch.commit();
        });
      };

      // Categories & Accounts
      const addCategory = (cat: Omit<Category, 'id'>) => {
        if (!uid) return;
        const newCat: Category = { ...cat, id: generateId('CAT') };
        void runDbAction(() => upsertUserItem(uid, 'categories', newCat));
      };

      const updateCategory = (id: string, cat: Partial<Category>) => {
        if (!uid) return;
        void runDbAction(() => patchUserItem(uid, 'categories', id, cat as Record<string, unknown>));
      };

      const deleteCategory = (id: string) => {
        if (!uid) return;
        void runDbAction(() => removeUserItem(uid, 'categories', id));
      };

      const addAccount = (acc: Omit<Account, 'id'>): Account | undefined => {
        if (!uid) return undefined;
        const newAcc: Account = { ...acc, id: generateId('ACC') };
        void runDbAction(() => upsertUserItem(uid, 'accounts', newAcc));
        return newAcc;
      };

      const updateAccount = (id: string, acc: Partial<Account>) => {
        if (!uid) return;
        void runDbAction(() => patchUserItem(uid, 'accounts', id, acc as Record<string, unknown>));
      };

      const deleteAccount = (id: string) => {
        if (!uid) return;
        void runDbAction(() => removeUserItem(uid, 'accounts', id));
      };

        const resetAllData = async () => {
          if (!uid) return;
          await runDbAction(() =>
            replaceUserDatabase(uid, {
              accounts: initialAccounts,
              categories: initialCategories,
              expenses: initialExpenses,
              incomes: initialIncomes,
              lendings: initialLendings,
              borrowings: initialBorrowings,
              recurring: initialRecurring,
              smsEntries: [],
            })
          );
        };

        const clearAllData = async () => {
          if (!uid) return;
          await runDbAction(() =>
            replaceUserDatabase(uid, {
              accounts: starterAccounts,
              categories: initialCategories,
              expenses: [],
              incomes: [],
              lendings: [],
              borrowings: [],
              recurring: [],
              smsEntries: [],
            })
          );
        };

        const importUserData = async (data: FinancialDataSnapshot) => {
          if (!uid) return;
          await runDbAction(() => replaceUserDatabase(uid, data));
        };

        const markNotificationRead = (id: string) => {
          if (!uid) return;
          if (readNotifications.includes(id)) return;
          const next = [...readNotifications, id];
          setReadNotifications(next);
          void runDbAction(() => updateUserProfileDoc(uid, { readNotifications: next }));
        };

        const clearNotifications = () => {
          if (!uid) return;
          const allIds = notifications.map((n) => n.id);
          setReadNotifications(allIds);
          void runDbAction(() => updateUserProfileDoc(uid, { readNotifications: allIds }));
        };

        // Keep refs for live SMS BroadcastReceiver callbacks without re-subscribing
        const smsRuntimeRef = useRef({
          accounts,
          categories,
          smsEntries,
          smsSettings,
        });
        useEffect(() => {
          smsRuntimeRef.current = { accounts, categories, smsEntries, smsSettings };
        }, [accounts, categories, smsEntries, smsSettings]);

        const persistParsedSmsBatch = useCallback(
          async (
            parsedItems: ParsedSmsResult[],
            autoAddMode: boolean,
            updateLastSynced: boolean
          ): Promise<{ added: number; queued: number; createdEntries: SmsEntry[] }> => {
            if (!uid || !db) {
              return { added: 0, queued: 0, createdEntries: [] };
            }
            const firestore = db;
            const knownHashes = new Set(smsRuntimeRef.current.smsEntries.map((e) => e.smsHash));
            const recentSignatures = smsRuntimeRef.current.smsEntries
              .filter((e) => e.status !== 'ignored')
              .map((e) => ({
                type: e.type,
                amount: e.amount,
                sender: e.sender.toLowerCase(),
                ts: Date.parse(e.receivedAt) || 0,
              }));
            const ops: Array<(batch: WriteBatch) => void> = [];
            const balanceDeltas: Array<{ accountName: string; delta: number }> = [];
            const createdEntries: SmsEntry[] = [];
            let added = 0;
            let queued = 0;

            for (const parsed of parsedItems) {
              if (knownHashes.has(parsed.smsHash)) {
                continue;
              }
              const parsedTs = Date.parse(parsed.receivedAt) || Date.now();
              const parsedSenderLower = parsed.sender.toLowerCase();
              const isCrossSourceDuplicate = recentSignatures.some(
                (sig) =>
                  sig.type === parsed.type &&
                  Math.abs(sig.amount - parsed.amount) < 0.01 &&
                  sig.sender !== parsedSenderLower &&
                  Math.abs(sig.ts - parsedTs) <= 120_000
              );
              if (isCrossSourceDuplicate) {
                continue;
              }
              knownHashes.add(parsed.smsHash);
              recentSignatures.push({
                type: parsed.type,
                amount: parsed.amount,
                sender: parsedSenderLower,
                ts: parsedTs,
              });

              const nowIso = new Date().toISOString();
              const entryId = generateId('SMS');
              const fallbackAccount =
                parsed.type === 'debit'
                  ? smsRuntimeRef.current.smsSettings.defaultExpenseAccount ||
                    smsRuntimeRef.current.accounts[0]?.name ||
                    ''
                  : smsRuntimeRef.current.smsSettings.defaultIncomeAccount ||
                    smsRuntimeRef.current.accounts[0]?.name ||
                    '';
              const targetAccount = (parsed.matchedAccount || fallbackAccount).slice(0, 100);

              let linkedRecordId: string | undefined;
              let status: SmsEntry['status'] = 'pending';

              if (autoAddMode) {
                status = 'added';
                if (parsed.type === 'debit') {
                  const expId = generateId('EXP');
                  linkedRecordId = expId;
                  const newExpense: Expense = {
                    id: expId,
                    date: parsed.date,
                    title: buildExpenseTitleFromSms(parsed),
                    category: (parsed.suggestedCategory || 'Other').slice(0, 100),
                    amount: parsed.amount,
                    paymentMode: parsed.paymentMode,
                    paidFromAccount: targetAccount,
                    merchant: parsed.merchantOrParty?.slice(0, 150),
                    description: `Auto-added from SMS (${parsed.sender}): ${parsed.body}`.slice(0, 1000),
                    tags: ['sms-auto', parsed.paymentMode.toLowerCase().replace(/\s+/g, '-')],
                    createdAt: nowIso,
                  };
                  ops.push((batch) =>
                    batch.set(getUserItemDocRef(uid, 'expenses', expId), stripUndefined(newExpense))
                  );
                  if (targetAccount) {
                    balanceDeltas.push({ accountName: targetAccount, delta: -parsed.amount });
                  }
                  added++;
                } else {
                  const incId = generateId('INC');
                  linkedRecordId = incId;
                  const newIncome: Income = {
                    id: incId,
                    date: parsed.date,
                    source: parsed.suggestedIncomeSource || 'Other Income',
                    title: buildIncomeTitleFromSms(parsed),
                    amount: parsed.amount,
                    receivedInAccount: targetAccount,
                    paymentMode: parsed.paymentMode,
                    description: `Auto-added from SMS (${parsed.sender}): ${parsed.body}`.slice(0, 1000),
                    createdAt: nowIso,
                  };
                  ops.push((batch) =>
                    batch.set(getUserItemDocRef(uid, 'incomes', incId), stripUndefined(newIncome))
                  );
                  if (targetAccount) {
                    balanceDeltas.push({ accountName: targetAccount, delta: parsed.amount });
                  }
                  added++;
                }
              } else {
                queued++;
              }

              const entry: SmsEntry = {
                id: entryId,
                smsHash: parsed.smsHash,
                sender: parsed.sender,
                body: parsed.body,
                receivedAt: parsed.receivedAt,
                date: parsed.date,
                type: parsed.type,
                amount: parsed.amount,
                accountHint: parsed.accountHint,
                matchedAccount: targetAccount || undefined,
                merchantOrParty: parsed.merchantOrParty,
                paymentMode: parsed.paymentMode,
                suggestedCategory: parsed.suggestedCategory,
                suggestedIncomeSource: parsed.suggestedIncomeSource,
                referenceId: parsed.referenceId,
                status,
                linkedRecordId,
                createdAt: nowIso,
              };
              createdEntries.push(entry);
              ops.push((batch) =>
                batch.set(getUserItemDocRef(uid, 'smsEntries', entryId), stripUndefined(entry))
              );
            }

            if (balanceDeltas.length > 0) {
              ops.push((batch) => applyAccountDeltasToBatch(batch, uid, balanceDeltas));
            }

            if (updateLastSynced) {
              const nextSettings: SmsSyncSettings = {
                ...smsRuntimeRef.current.smsSettings,
                lastSyncedAt: new Date().toISOString(),
              };
              ops.push((batch) =>
                batch.set(
                  getUserDocRef(uid),
                  stripUndefined({ smsSettings: nextSettings, updatedAt: new Date().toISOString() }),
                  { merge: true }
                )
              );
            }

            if (ops.length > 0) {
              await runDbAction(async () => {
                const CHUNK_SIZE = 350;
                for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
                  const batch = writeBatch(firestore);
                  ops.slice(i, i + CHUNK_SIZE).forEach((fn) => fn(batch));
                  await batch.commit();
                }
              });
            }

            return { added, queued, createdEntries };
          },
          [uid, applyAccountDeltasToBatch, runDbAction]
        );

        const updateSmsSettings = useCallback(
          async (updates: Partial<SmsSyncSettings>) => {
            if (!uid) return;
            const next: SmsSyncSettings = {
              ...smsRuntimeRef.current.smsSettings,
              ...updates,
            };
            setSmsSettings(next);
            await runDbAction(() => updateUserProfileDoc(uid, { smsSettings: next }));
          },
          [uid, runDbAction]
        );

        const checkAndroidSmsPermission = useCallback(async () => {
          if (!isAndroidSmsSupported()) {
            setSmsPermissionGranted(false);
            return false;
          }
          try {
            const res = await SmsInbox.hasSmsPermission();
            setSmsPermissionGranted(res.granted);
            return res.granted;
          } catch (err) {
            console.error('Failed to check SMS permission:', err);
            setSmsPermissionGranted(false);
            return false;
          }
        }, []);

        const checkAndroidNotificationPermission = useCallback(async () => {
          if (!isAndroidSmsSupported()) {
            setNotificationPermissionGranted(false);
            return false;
          }
          try {
            const res = await SmsInbox.hasNotificationListenerPermission();
            setNotificationPermissionGranted(res.granted);
            return res.granted;
          } catch (err) {
            console.error('Failed to check Notification Listener permission:', err);
            setNotificationPermissionGranted(false);
            return false;
          }
        }, []);

        const refreshAndroidPermissions = useCallback(async () => {
          await Promise.all([
            checkAndroidSmsPermission(),
            checkAndroidNotificationPermission(),
          ]);
        }, [checkAndroidSmsPermission, checkAndroidNotificationPermission]);

        const openAndroidNotificationSettings = useCallback(async () => {
          if (!isAndroidSmsSupported()) return;
          try {
            await SmsInbox.openNotificationListenerSettings();
          } catch (err) {
            console.error('Failed to open Notification Access settings:', err);
          }
        }, []);

        const requestAndroidSmsPermission = useCallback(async () => {
          if (!isAndroidSmsSupported()) {
            setSmsPermissionGranted(false);
            return false;
          }
          try {
            const res = await SmsInbox.requestSmsPermission();
            setSmsPermissionGranted(res.granted);
            return res.granted;
          } catch (err) {
            console.error('Failed to request SMS permission:', err);
            setSmsPermissionGranted(false);
            return false;
          }
        }, []);

        const syncAndroidSmsInbox = useCallback(
          async (options?: { lookbackDays?: number }) => {
            if (!isAndroidSmsSupported()) {
              return { scanned: 0, detected: 0, added: 0, queued: 0 };
            }
            const granted = await checkAndroidSmsPermission();
            if (!granted) {
              throw new Error('Android SMS permission is required to read your message inbox.');
            }

            setIsSmsSyncing(true);
            try {
              const lookbackDays = options?.lookbackDays ?? 14;
              const fallbackSince = Date.now() - lookbackDays * 24 * 60 * 60 * 1000;
              const lastSyncedMs = smsRuntimeRef.current.smsSettings.lastSyncedAt
                ? Date.parse(smsRuntimeRef.current.smsSettings.lastSyncedAt)
                : NaN;
              // Overlap by 5 minutes to avoid boundary misses
              const sinceTimestamp =
                !options?.lookbackDays && Number.isFinite(lastSyncedMs)
                  ? Math.max(fallbackSince, lastSyncedMs - 5 * 60 * 1000)
                  : fallbackSince;

              const { messages } = await SmsInbox.getRecentSms({
                sinceTimestamp,
                limit: 120,
              });

              const parsedList: ParsedSmsResult[] = [];
              for (const msg of messages) {
                const parsed = parseBankSms({
                  sender: msg.sender,
                  body: msg.body,
                  receivedAtMs: msg.timestamp,
                  accounts: smsRuntimeRef.current.accounts,
                  categories: smsRuntimeRef.current.categories,
                  defaultExpenseAccount: smsRuntimeRef.current.smsSettings.defaultExpenseAccount,
                  defaultIncomeAccount: smsRuntimeRef.current.smsSettings.defaultIncomeAccount,
                });
                if (parsed) {
                  parsedList.push(parsed);
                }
              }

              const { added, queued } = await persistParsedSmsBatch(
                parsedList,
                smsRuntimeRef.current.smsSettings.autoAdd,
                true
              );

              return {
                scanned: messages.length,
                detected: parsedList.length,
                added,
                queued,
              };
            } finally {
              setIsSmsSyncing(false);
            }
          },
          [checkAndroidSmsPermission, persistParsedSmsBatch]
        );

        const processRawSmsMessage = useCallback(
          async (sender: string, body: string, receivedAtMs?: number) => {
            const parsed = parseBankSms({
              sender,
              body,
              receivedAtMs,
              accounts: smsRuntimeRef.current.accounts,
              categories: smsRuntimeRef.current.categories,
              defaultExpenseAccount: smsRuntimeRef.current.smsSettings.defaultExpenseAccount,
              defaultIncomeAccount: smsRuntimeRef.current.smsSettings.defaultIncomeAccount,
            });
            if (!parsed) {
              return { detected: false };
            }
            const alreadyExists = smsRuntimeRef.current.smsEntries.some(
              (e) => e.smsHash === parsed.smsHash
            );
            if (alreadyExists) {
              return { detected: true, status: 'duplicate' as const };
            }
            const { createdEntries } = await persistParsedSmsBatch(
              [parsed],
              smsRuntimeRef.current.smsSettings.autoAdd,
              false
            );
            const created = createdEntries[0];
            return {
              detected: true,
              status: created?.status === 'added' ? ('added' as const) : ('pending' as const),
              entry: created,
            };
          },
          [persistParsedSmsBatch]
        );

        const approveSmsEntry = useCallback(
          async (
            entryId: string,
            overrides?: {
              title?: string;
              amount?: number;
              date?: string;
              account?: string;
              paymentMode?: PaymentMode;
              category?: string;
              source?: IncomeSource;
              merchantOrParty?: string;
              notes?: string;
            }
          ) => {
            if (!uid || !db) return;
            const entry = smsEntries.find((e) => e.id === entryId);
            if (!entry || entry.status === 'added') return;

            const firestore = db;
            const amount = overrides?.amount && overrides.amount > 0 ? overrides.amount : entry.amount;
            const date = overrides?.date || entry.date;
            const paymentMode = overrides?.paymentMode || entry.paymentMode;
            const accountName = (
              overrides?.account ||
              entry.matchedAccount ||
              accounts[0]?.name ||
              ''
            ).slice(0, 100);
            const nowIso = new Date().toISOString();

            await runDbAction(async () => {
              const batch = writeBatch(firestore);
              let linkedRecordId: string;

              if (entry.type === 'debit') {
                linkedRecordId = generateId('EXP');
                const newExpense: Expense = {
                  id: linkedRecordId,
                  date,
                  title: (overrides?.title?.trim() || buildExpenseTitleFromSms(entry)).slice(0, 200),
                  category: (overrides?.category || entry.suggestedCategory || 'Other').slice(0, 100),
                  amount,
                  paymentMode,
                  paidFromAccount: accountName,
                  merchant: (overrides?.merchantOrParty ?? entry.merchantOrParty)?.slice(0, 150),
                  description: (
                    overrides?.notes?.trim() ||
                    `Added from SMS (${entry.sender}): ${entry.body}`
                  ).slice(0, 1000),
                  tags: ['sms-import', paymentMode.toLowerCase().replace(/\s+/g, '-')],
                  createdAt: nowIso,
                };
                batch.set(
                  getUserItemDocRef(uid, 'expenses', linkedRecordId),
                  stripUndefined(newExpense)
                );
                if (accountName) {
                  applyAccountDeltasToBatch(batch, uid, [
                    { accountName, delta: -amount },
                  ]);
                }
              } else {
                linkedRecordId = generateId('INC');
                const newIncome: Income = {
                  id: linkedRecordId,
                  date,
                  source: overrides?.source || entry.suggestedIncomeSource || 'Other Income',
                  title: (overrides?.title?.trim() || buildIncomeTitleFromSms(entry)).slice(0, 200),
                  amount,
                  receivedInAccount: accountName,
                  paymentMode,
                  description: (
                    overrides?.notes?.trim() ||
                    `Added from SMS (${entry.sender}): ${entry.body}`
                  ).slice(0, 1000),
                  createdAt: nowIso,
                };
                batch.set(
                  getUserItemDocRef(uid, 'incomes', linkedRecordId),
                  stripUndefined(newIncome)
                );
                if (accountName) {
                  applyAccountDeltasToBatch(batch, uid, [
                    { accountName, delta: amount },
                  ]);
                }
              }

              batch.update(
                getUserItemDocRef(uid, 'smsEntries', entryId),
                stripUndefined({
                  status: 'added',
                  linkedRecordId,
                  matchedAccount: accountName || undefined,
                  amount,
                  date,
                  paymentMode,
                })
              );

              await batch.commit();
            });
          },
          [uid, smsEntries, accounts, applyAccountDeltasToBatch, runDbAction]
        );

        const ignoreSmsEntry = useCallback(
          async (entryId: string) => {
            if (!uid) return;
            await runDbAction(() =>
              patchUserItem(uid, 'smsEntries', entryId, { status: 'ignored' })
            );
          },
          [uid, runDbAction]
        );

        const deleteSmsEntry = useCallback(
          async (entryId: string) => {
            if (!uid) return;
            await runDbAction(() => removeUserItem(uid, 'smsEntries', entryId));
          },
          [uid, runDbAction]
        );

        const clearIgnoredSmsEntries = useCallback(async () => {
          if (!uid || !db) return;
          const ignored = smsEntries.filter((e) => e.status === 'ignored');
          if (ignored.length === 0) return;
          const firestore = db;
          await runDbAction(async () => {
            const CHUNK_SIZE = 400;
            for (let i = 0; i < ignored.length; i += CHUNK_SIZE) {
              const batch = writeBatch(firestore);
              ignored.slice(i, i + CHUNK_SIZE).forEach((entry) => {
                batch.delete(getUserItemDocRef(uid, 'smsEntries', entry.id));
              });
              await batch.commit();
            }
          });
        }, [uid, smsEntries, runDbAction]);

        const drainQueuedPaymentNotifications = useCallback(async () => {
          if (!isAndroidSmsSupported() || !smsRuntimeRef.current.smsSettings.enabled) return;
          try {
            const { messages } = await SmsInbox.drainQueuedNotifications();
            if (!messages || messages.length === 0) return;
            const parsedList: ParsedSmsResult[] = [];
            for (const msg of messages) {
              const parsed = parseBankSms({
                sender: msg.sender,
                body: msg.body,
                receivedAtMs: msg.timestamp,
                accounts: smsRuntimeRef.current.accounts,
                categories: smsRuntimeRef.current.categories,
                defaultExpenseAccount: smsRuntimeRef.current.smsSettings.defaultExpenseAccount,
                defaultIncomeAccount: smsRuntimeRef.current.smsSettings.defaultIncomeAccount,
              });
              if (parsed) parsedList.push(parsed);
            }
            if (parsedList.length > 0) {
              await persistParsedSmsBatch(
                parsedList,
                smsRuntimeRef.current.smsSettings.autoAdd,
                false
              );
            }
          } catch (err) {
            console.warn('Failed to drain queued notifications:', err);
          }
        }, [persistParsedSmsBatch]);

        // Android SMS & Notification listener + automatic inbox/queue sync on launch/resume
        useEffect(() => {
          if (!uid || !isAndroidSmsSupported()) return;

          let mounted = true;
          let listenerHandle: { remove: () => Promise<void> } | null = null;

          const setupNativeSms = async () => {
            const [smsGranted, notifGranted] = await Promise.all([
              checkAndroidSmsPermission(),
              checkAndroidNotificationPermission(),
            ]);
            if (!mounted || !smsSettings.enabled) return;

            if (smsGranted) {
              try {
                await syncAndroidSmsInbox();
              } catch (err) {
                console.warn('Auto SMS inbox sync skipped:', err);
              }
            }

            if (notifGranted) {
              await drainQueuedPaymentNotifications();
            }

            if (smsGranted || notifGranted) {
              try {
                listenerHandle = await SmsInbox.addListener('smsReceived', (sms) => {
                  if (!smsRuntimeRef.current.smsSettings.enabled) return;
                  void processRawSmsMessage(sms.sender, sms.body, sms.timestamp);
                });
              } catch (err) {
                console.warn('Could not attach SMS/Notification listener:', err);
              }
            }
          };

          void setupNativeSms();

          const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
              void refreshAndroidPermissions();
              if (smsRuntimeRef.current.smsSettings.enabled) {
                void syncAndroidSmsInbox().catch(() => {});
                void drainQueuedPaymentNotifications();
              }
            }
          };
          document.addEventListener('visibilitychange', handleVisibility);

          return () => {
            mounted = false;
            document.removeEventListener('visibilitychange', handleVisibility);
            if (listenerHandle) {
              void listenerHandle.remove();
            }
          };
        }, [
          uid,
          smsSettings.enabled,
          checkAndroidSmsPermission,
          checkAndroidNotificationPermission,
          refreshAndroidPermissions,
          syncAndroidSmsInbox,
          drainQueuedPaymentNotifications,
          processRawSmsMessage,
        ]);

        // Dynamic Summaries
        const summary = useMemo(() => {
          const totalIncome = incomes.reduce((acc, curr) => acc + curr.amount, 0);
          const totalExpenses = expenses.reduce((acc, curr) => acc + curr.amount, 0);

          const availableBalance = accounts.reduce((acc, curr) => acc + curr.balance, 0);

          const totalMoneyGiven = lendings.reduce((acc, curr) => acc + curr.amountGiven, 0);
          const totalMoneyReceivedBack = lendings.reduce(
            (acc, curr) => acc + curr.recoveries.reduce((sum, r) => sum + r.amountReceived, 0),
            0
          );
          const pendingReceivables = totalMoneyGiven - totalMoneyReceivedBack;

          const totalMoneyBorrowed = borrowings.reduce((acc, curr) => acc + curr.amountBorrowed, 0);
          const totalMoneyRepaid = borrowings.reduce(
            (acc, curr) => acc + curr.repayments.reduce((sum, r) => sum + r.amountPaid, 0),
            0
          );
          const pendingPayables = totalMoneyBorrowed - totalMoneyRepaid;

          const upcomingPaymentsTotal = recurring
            .filter((r) => r.status === 'Active')
            .reduce((acc, curr) => acc + curr.amount, 0);

          const netCashFlow = totalIncome - totalExpenses;
          const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;

          return {
            totalIncome,
            totalExpenses,
            availableBalance,
            totalMoneyGiven,
            totalMoneyReceivedBack,
            totalMoneyBorrowed,
            totalMoneyRepaid,
            pendingReceivables,
            pendingPayables,
            upcomingPaymentsTotal,
            netCashFlow,
            savingsRate,
          };
        }, [incomes, expenses, accounts, lendings, borrowings, recurring]);

        // Notifications calculation
        const notifications = useMemo(() => {
          const notifs: AppNotification[] = [];

          lendings.forEach((len) => {
            const received = len.recoveries.reduce((s, r) => s + r.amountReceived, 0);
            const remaining = len.amountGiven - received;
            if (remaining > 0 && len.status !== 'Cancelled') {
              const { days, isOverdue } = getDaysDiff(len.expectedReturnDate);
              if (isOverdue) {
                notifs.push({
                  id: `notif-len-overdue-${len.id}`,
                  title: `Overdue Loan: ${len.personName}`,
                  message: `Payment of ₹${remaining.toLocaleString('en-IN')} was due on ${len.expectedReturnDate} (${days} days overdue).`,
                  type: 'danger',
                  date: len.expectedReturnDate,
                  linkTab: 'lending',
                  read: readNotifications.includes(`notif-len-overdue-${len.id}`),
                });
              } else if (days <= 7) {
                notifs.push({
                  id: `notif-len-upcoming-${len.id}`,
                  title: `Upcoming Recovery: ${len.personName}`,
                  message: `₹${remaining.toLocaleString('en-IN')} expected return in ${days === 0 ? 'today' : `${days} days`}.`,
                  type: 'warning',
                  date: len.expectedReturnDate,
                  linkTab: 'lending',
                  read: readNotifications.includes(`notif-len-upcoming-${len.id}`),
                });
              }
            }
          });

          recurring.forEach((rec) => {
            if (rec.status === 'Active') {
              const { days, isOverdue } = getDaysDiff(rec.nextDueDate);
              if (isOverdue) {
                notifs.push({
                  id: `notif-rec-overdue-${rec.id}`,
                  title: `Overdue Payment: ${rec.title}`,
                  message: `Amount ₹${rec.amount.toLocaleString('en-IN')} was due on ${rec.nextDueDate}.`,
                  type: 'danger',
                  date: rec.nextDueDate,
                  linkTab: 'recurring',
                  read: readNotifications.includes(`notif-rec-overdue-${rec.id}`),
                });
              } else if (days <= 5) {
                notifs.push({
                  id: `notif-rec-upcoming-${rec.id}`,
                  title: `Due Soon: ${rec.title}`,
                  message: `Amount ₹${rec.amount.toLocaleString('en-IN')} due in ${days === 0 ? 'today' : `${days} days`}.`,
                  type: 'warning',
                  date: rec.nextDueDate,
                  linkTab: 'recurring',
                  read: readNotifications.includes(`notif-rec-upcoming-${rec.id}`),
                });
              }
            }
          });

          const pendingSms = smsEntries.filter((e) => e.status === 'pending');
          if (pendingSms.length > 0) {
            const latestDate = pendingSms[0].date;
            const notifId = `notif-sms-pending-${pendingSms.length}`;
            notifs.push({
              id: notifId,
              title: `${pendingSms.length} SMS Transaction${pendingSms.length > 1 ? 's' : ''} Pending`,
              message: 'New bank/UPI credit or debit SMS detected. Review & add to Expenses or Income.',
              type: 'info',
              date: latestDate,
              linkTab: 'sms',
              read: readNotifications.includes(notifId),
            });
          }

          return notifs;
        }, [lendings, recurring, smsEntries, readNotifications]);

        return (
          <FinancialContext.Provider
            value={{
              accounts,
              categories,
              expenses,
              incomes,
              lendings,
              borrowings,
              recurring,
              smsEntries,
              smsSettings,
              smsPermissionGranted,
              notificationPermissionGranted,
              isSmsSyncing,
              notifications,
              isDataLoading,
              syncStatus,
              syncError,
              addExpense,
              updateExpense,
              deleteExpense,
              addIncome,
              updateIncome,
              deleteIncome,
              addLending,
              updateLending,
              deleteLending,
              addRecovery,
              deleteRecovery,
              addBorrowing,
              updateBorrowing,
              deleteBorrowing,
              addRepayment,
              deleteRepayment,
              addRecurring,
              updateRecurring,
              deleteRecurring,
              markRecurringPaid,
              addCategory,
              updateCategory,
              deleteCategory,
              addAccount,
              updateAccount,
              deleteAccount,
              resetAllData,
              clearAllData,
              importUserData,
              markNotificationRead,
              clearNotifications,
              updateSmsSettings,
              requestAndroidSmsPermission,
              openAndroidNotificationSettings,
              refreshAndroidPermissions,
              syncAndroidSmsInbox,
              processRawSmsMessage,
              approveSmsEntry,
              ignoreSmsEntry,
              deleteSmsEntry,
              clearIgnoredSmsEntries,
              summary,
            }}
          >
            {children}
          </FinancialContext.Provider>
        );
      };

      export const useFinancial = () => {
        const context = useContext(FinancialContext);
        if (!context) {
          throw new Error('useFinancial must be used within a FinancialProvider');
        }
        return context;
      };
