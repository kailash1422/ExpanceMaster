import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import type {
  Account,
  Category,
  Expense,
  Income,
  LendingRecord,
  BorrowingRecord,
  RecurringPayment,
  RecoveryTransaction,
  RepaymentTransaction,
  AppNotification,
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

interface FinancialContextType {
  // Data
  accounts: Account[];
  categories: Category[];
  expenses: Expense[];
  incomes: Income[];
  lendings: LendingRecord[];
  borrowings: BorrowingRecord[];
  recurring: RecurringPayment[];
  notifications: AppNotification[];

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
  addAccount: (account: Omit<Account, 'id'>) => void;
  updateAccount: (id: string, account: Partial<Account>) => void;
  deleteAccount: (id: string) => void;

  // System
  resetAllData: () => void;
  markNotificationRead: (id: string) => void;
  clearNotifications: () => void;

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

const LOCAL_STORAGE_PREFIX = 'FINANCE_APP_';

export const FinancialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load from LocalStorage with Fallback
  const [accounts, setAccounts] = useState<Account[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}ACCOUNTS`);
    return saved ? JSON.parse(saved) : initialAccounts;
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}CATEGORIES`);
    return saved ? JSON.parse(saved) : initialCategories;
  });

  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}EXPENSES`);
    return saved ? JSON.parse(saved) : initialExpenses;
  });

  const [incomes, setIncomes] = useState<Income[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}INCOMES`);
    return saved ? JSON.parse(saved) : initialIncomes;
  });

  const [lendings, setLendings] = useState<LendingRecord[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}LENDINGS`);
    return saved ? JSON.parse(saved) : initialLendings;
  });

  const [borrowings, setBorrowings] = useState<BorrowingRecord[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}BORROWINGS`);
    return saved ? JSON.parse(saved) : initialBorrowings;
  });

  const [recurring, setRecurring] = useState<RecurringPayment[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}RECURRING`);
    return saved ? JSON.parse(saved) : initialRecurring;
  });

  const [readNotifications, setReadNotifications] = useState<string[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}READ_NOTIFICATIONS`);
    return saved ? JSON.parse(saved) : [];
  });

  // Sync with LocalStorage
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}ACCOUNTS`, JSON.stringify(accounts));
  }, [accounts]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}CATEGORIES`, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}EXPENSES`, JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}INCOMES`, JSON.stringify(incomes));
  }, [incomes]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}LENDINGS`, JSON.stringify(lendings));
  }, [lendings]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}BORROWINGS`, JSON.stringify(borrowings));
  }, [borrowings]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}RECURRING`, JSON.stringify(recurring));
  }, [recurring]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}READ_NOTIFICATIONS`, JSON.stringify(readNotifications));
  }, [readNotifications]);

  // Adjust account balances
  const adjustAccountBalance = (accountName: string, delta: number) => {
    setAccounts((prev) =>
      prev.map((acc) => {
        if (acc.name.toLowerCase() === accountName.toLowerCase()) {
          return { ...acc, balance: acc.balance + delta };
        }
        return acc;
      })
    );
  };

  // Expense Handlers
  const addExpense = (expenseData: Omit<Expense, 'id' | 'createdAt'>) => {
    const newExpense: Expense = {
      ...expenseData,
      id: generateId('EXP'),
      createdAt: new Date().toISOString(),
    };
    setExpenses((prev) => [newExpense, ...prev]);
    adjustAccountBalance(expenseData.paidFromAccount, -expenseData.amount);
  };

  const updateExpense = (id: string, updated: Partial<Expense>) => {
    setExpenses((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          // Adjust balance if amount or account changed
          const oldAmount = item.amount;
          const newAmount = updated.amount !== undefined ? updated.amount : oldAmount;
          const oldAcc = item.paidFromAccount;
          const newAcc = updated.paidFromAccount || oldAcc;

          if (oldAcc === newAcc) {
            adjustAccountBalance(oldAcc, oldAmount - newAmount);
          } else {
            adjustAccountBalance(oldAcc, oldAmount);
            adjustAccountBalance(newAcc, -newAmount);
          }
          return { ...item, ...updated };
        }
        return item;
      })
    );
  };

  const deleteExpense = (id: string) => {
    const toDelete = expenses.find((e) => e.id === id);
    if (toDelete) {
      adjustAccountBalance(toDelete.paidFromAccount, toDelete.amount);
    }
    setExpenses((prev) => prev.filter((item) => item.id !== id));
  };

  // Income Handlers
  const addIncome = (incomeData: Omit<Income, 'id' | 'createdAt'>) => {
    const newIncome: Income = {
      ...incomeData,
      id: generateId('INC'),
      createdAt: new Date().toISOString(),
    };
    setIncomes((prev) => [newIncome, ...prev]);
    adjustAccountBalance(incomeData.receivedInAccount, incomeData.amount);
  };

  const updateIncome = (id: string, updated: Partial<Income>) => {
    setIncomes((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const oldAmount = item.amount;
          const newAmount = updated.amount !== undefined ? updated.amount : oldAmount;
          const oldAcc = item.receivedInAccount;
          const newAcc = updated.receivedInAccount || oldAcc;

          if (oldAcc === newAcc) {
            adjustAccountBalance(oldAcc, newAmount - oldAmount);
          } else {
            adjustAccountBalance(oldAcc, -oldAmount);
            adjustAccountBalance(newAcc, newAmount);
          }
          return { ...item, ...updated };
        }
        return item;
      })
    );
  };

  const deleteIncome = (id: string) => {
    const toDelete = incomes.find((i) => i.id === id);
    if (toDelete) {
      adjustAccountBalance(toDelete.receivedInAccount, -toDelete.amount);
    }
    setIncomes((prev) => prev.filter((item) => item.id !== id));
  };

  // Lending Handlers
  const addLending = (lendingData: Omit<LendingRecord, 'id' | 'createdAt' | 'recoveries'>) => {
    const newLending: LendingRecord = {
      ...lendingData,
      id: generateId('LEN'),
      recoveries: [],
      createdAt: new Date().toISOString(),
    };
    setLendings((prev) => [newLending, ...prev]);
    adjustAccountBalance(lendingData.givenFromAccount, -lendingData.amountGiven);
  };

  const updateLending = (id: string, updated: Partial<LendingRecord>) => {
    setLendings((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return { ...item, ...updated };
        }
        return item;
      })
    );
  };

  const deleteLending = (id: string) => {
    const toDelete = lendings.find((l) => l.id === id);
    if (toDelete) {
      // Revert initial loan disbursement
      adjustAccountBalance(toDelete.givenFromAccount, toDelete.amountGiven);
      // Revert recoveries received
      toDelete.recoveries.forEach((rec) => {
        adjustAccountBalance(rec.receivedInAccount, -rec.amountReceived);
      });
    }
    setLendings((prev) => prev.filter((item) => item.id !== id));
  };

  const addRecovery = (lendingId: string, recoveryData: Omit<RecoveryTransaction, 'id' | 'createdAt'>) => {
    const newRecovery: RecoveryTransaction = {
      ...recoveryData,
      id: generateId('REC'),
      createdAt: new Date().toISOString(),
    };

    setLendings((prev) =>
      prev.map((item) => {
        if (item.id === lendingId) {
          const updatedRecoveries = [...item.recoveries, newRecovery];
          const totalReceived = updatedRecoveries.reduce((sum, r) => sum + r.amountReceived, 0);
          let newStatus = item.status;
          if (totalReceived >= item.amountGiven) {
            newStatus = 'Fully Received';
          } else if (totalReceived > 0) {
            newStatus = 'Partially Received';
          }
          return {
            ...item,
            recoveries: updatedRecoveries,
            status: newStatus,
          };
        }
        return item;
      })
    );

    adjustAccountBalance(recoveryData.receivedInAccount, recoveryData.amountReceived);
  };

  const deleteRecovery = (lendingId: string, recoveryId: string) => {
    setLendings((prev) =>
      prev.map((item) => {
        if (item.id === lendingId) {
          const recToDelete = item.recoveries.find((r) => r.id === recoveryId);
          if (recToDelete) {
            adjustAccountBalance(recToDelete.receivedInAccount, -recToDelete.amountReceived);
          }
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
          return {
            ...item,
            recoveries: updatedRecoveries,
            status: newStatus,
          };
        }
        return item;
      })
    );
  };

  // Borrowing Handlers
  const addBorrowing = (borrowingData: Omit<BorrowingRecord, 'id' | 'createdAt' | 'repayments'>) => {
    const newBorrowing: BorrowingRecord = {
      ...borrowingData,
      id: generateId('BOR'),
      repayments: [],
      createdAt: new Date().toISOString(),
    };
    setBorrowings((prev) => [newBorrowing, ...prev]);
    adjustAccountBalance(borrowingData.receivedInAccount, borrowingData.amountBorrowed);
  };

  const updateBorrowing = (id: string, updated: Partial<BorrowingRecord>) => {
    setBorrowings((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return { ...item, ...updated };
        }
        return item;
      })
    );
  };

  const deleteBorrowing = (id: string) => {
    const toDelete = borrowings.find((b) => b.id === id);
    if (toDelete) {
      adjustAccountBalance(toDelete.receivedInAccount, -toDelete.amountBorrowed);
      toDelete.repayments.forEach((rep) => {
        adjustAccountBalance(rep.paidFromAccount, rep.amountPaid);
      });
    }
    setBorrowings((prev) => prev.filter((item) => item.id !== id));
  };

  const addRepayment = (borrowingId: string, repaymentData: Omit<RepaymentTransaction, 'id' | 'createdAt'>) => {
    const newRepayment: RepaymentTransaction = {
      ...repaymentData,
      id: generateId('REP'),
      createdAt: new Date().toISOString(),
    };

    setBorrowings((prev) =>
      prev.map((item) => {
        if (item.id === borrowingId) {
          const updatedRepayments = [...item.repayments, newRepayment];
          const totalRepaid = updatedRepayments.reduce((sum, r) => sum + r.amountPaid, 0);
          let newStatus = item.status;
          if (totalRepaid >= item.amountBorrowed) {
            newStatus = 'Fully Repaid';
          } else if (totalRepaid > 0) {
            newStatus = 'Partially Repaid';
          }
          return {
            ...item,
            repayments: updatedRepayments,
            status: newStatus,
          };
        }
        return item;
      })
    );

    adjustAccountBalance(repaymentData.paidFromAccount, -repaymentData.amountPaid);
  };

  const deleteRepayment = (borrowingId: string, repaymentId: string) => {
    setBorrowings((prev) =>
      prev.map((item) => {
        if (item.id === borrowingId) {
          const repToDelete = item.repayments.find((r) => r.id === repaymentId);
          if (repToDelete) {
            adjustAccountBalance(repToDelete.paidFromAccount, repToDelete.amountPaid);
          }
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
          return {
            ...item,
            repayments: updatedRepayments,
            status: newStatus,
          };
        }
        return item;
      })
    );
  };

  // Recurring Handlers
  const addRecurring = (recurringData: Omit<RecurringPayment, 'id'>) => {
    const newRec: RecurringPayment = {
      ...recurringData,
      id: generateId('REC-PAY'),
    };
    setRecurring((prev) => [newRec, ...prev]);
  };

  const updateRecurring = (id: string, updated: Partial<RecurringPayment>) => {
    setRecurring((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updated } : item))
    );
  };

  const deleteRecurring = (id: string) => {
    setRecurring((prev) => prev.filter((item) => item.id !== id));
  };

  const markRecurringPaid = (id: string, paymentDate?: string) => {
    const item = recurring.find((r) => r.id === id);
    if (!item) return;

    const actualDate = paymentDate || parseDateToISO();

    // 1. Log an expense automatically
    addExpense({
      title: `${item.title} (Auto Payment)`,
      date: actualDate,
      category: item.category,
      amount: item.amount,
      paymentMode: 'Net Banking',
      paidFromAccount: item.linkedAccount,
      description: `Recurring payment for ${item.title}`,
      tags: ['recurring', item.type.toLowerCase()],
    });

    // 2. Advance nextDueDate based on frequency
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

    updateRecurring(id, {
      nextDueDate: newNextDue,
      paidInstallments: newPaidCount,
      status: isCompleted ? 'Completed' : 'Active',
    });
  };

  // Categories & Accounts
  const addCategory = (cat: Omit<Category, 'id'>) => {
    setCategories((prev) => [...prev, { ...cat, id: generateId('CAT') }]);
  };

  const updateCategory = (id: string, cat: Partial<Category>) => {
    setCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...cat } : c))
    );
  };

  const deleteCategory = (id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
  };

  const addAccount = (acc: Omit<Account, 'id'>) => {
    setAccounts((prev) => [...prev, { ...acc, id: generateId('ACC') }]);
  };

  const updateAccount = (id: string, acc: Partial<Account>) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...acc } : a))
    );
  };

  const deleteAccount = (id: string) => {
    setAccounts((prev) => prev.filter((a) => a.id !== id));
  };

  const resetAllData = () => {
    localStorage.clear();
    setAccounts(initialAccounts);
    setCategories(initialCategories);
    setExpenses(initialExpenses);
    setIncomes(initialIncomes);
    setLendings(initialLendings);
    setBorrowings(initialBorrowings);
    setRecurring(initialRecurring);
    setReadNotifications([]);
  };

  const markNotificationRead = (id: string) => {
    setReadNotifications((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const clearNotifications = () => {
    const allIds = notifications.map((n) => n.id);
    setReadNotifications(allIds);
  };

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

    // Upcoming payments total for next 30 days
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

    // Check overdue and upcoming lending recoveries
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

    // Check upcoming recurring payments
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

    // Sort by type priority
    return notifs;
  }, [lendings, recurring, readNotifications]);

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
        notifications,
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
        markNotificationRead,
        clearNotifications,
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
