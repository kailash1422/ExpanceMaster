import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { db } from './config';
import type {
  Account,
  Category,
  Expense,
  Income,
  LendingRecord,
  BorrowingRecord,
  RecurringPayment,
  SmsEntry,
  UserProfile,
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

export type UserCollectionName =
  | 'accounts'
  | 'categories'
  | 'expenses'
  | 'incomes'
  | 'lendings'
  | 'borrowings'
  | 'recurring'
  | 'smsEntries';

export const USER_COLLECTIONS: UserCollectionName[] = [
  'accounts',
  'categories',
  'expenses',
  'incomes',
  'lendings',
  'borrowings',
  'recurring',
  'smsEntries',
];

export interface FinancialDataSnapshot {
  accounts: Account[];
  categories: Category[];
  expenses: Expense[];
  incomes: Income[];
  lendings: LendingRecord[];
  borrowings: BorrowingRecord[];
  recurring: RecurringPayment[];
  smsEntries?: SmsEntry[];
}

export const starterAccounts: Account[] = [
  { id: 'acc-starter-bank', name: 'Primary Bank Account', type: 'Bank', balance: 0, color: '#2563EB' },
  { id: 'acc-starter-cash', name: 'Cash In Hand', type: 'Cash', balance: 0, color: '#10B981' },
];

/** Recursively removes keys with `undefined` values so Firestore never rejects optional fields. */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        cleaned[key] = stripUndefined(val);
      }
    }
    return cleaned as T;
  }
  return value;
}

function requireDb() {
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

export function getUserDocRef(uid: string) {
  return doc(requireDb(), 'users', uid);
}

export function getUserCollectionRef(uid: string, colName: UserCollectionName) {
  return collection(requireDb(), 'users', uid, colName);
}

export function getUserItemDocRef(uid: string, colName: UserCollectionName, itemId: string) {
  return doc(requireDb(), 'users', uid, colName, itemId);
}

async function commitOperationsInChunks(
  operations: Array<(batch: WriteBatch) => void>
): Promise<void> {
  const firestore = requireDb();
  const CHUNK_SIZE = 400;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(firestore);
    chunk.forEach((op) => op(batch));
    await batch.commit();
  }
}

export async function ensureUserInitialized(
  uid: string,
  profile: {
    displayName: string;
    email: string;
    phoneNumber?: string;
    seedSampleData?: boolean;
  }
): Promise<UserProfile> {
  const userRef = getUserDocRef(uid);
  const snap = await getDoc(userRef);

  if (snap.exists() && snap.data()?.initialized) {
    return snap.data() as UserProfile;
  }

  const now = new Date().toISOString();
  const userProfile: UserProfile = {
    uid,
    displayName: profile.displayName || profile.email.split('@')[0] || 'User',
    email: profile.email,
    ...(profile.phoneNumber ? { phoneNumber: profile.phoneNumber } : {}),
    currency: 'INR',
    createdAt: now,
    updatedAt: now,
    initialized: true,
    readNotifications: [],
    smsSettings: {
      enabled: false,
      autoAdd: false,
    },
  };

  const operations: Array<(batch: WriteBatch) => void> = [
    (batch) => batch.set(userRef, stripUndefined(userProfile), { merge: true }),
  ];

  const seed = Boolean(profile.seedSampleData);
  const dataToSeed: FinancialDataSnapshot = seed
    ? {
        accounts: initialAccounts,
        categories: initialCategories,
        expenses: initialExpenses,
        incomes: initialIncomes,
        lendings: initialLendings,
        borrowings: initialBorrowings,
        recurring: initialRecurring,
        smsEntries: [],
      }
    : {
        accounts: starterAccounts,
        categories: initialCategories,
        expenses: [],
        incomes: [],
        lendings: [],
        borrowings: [],
        recurring: [],
        smsEntries: [],
      };

  for (const colName of USER_COLLECTIONS) {
    for (const item of dataToSeed[colName] || []) {
      const ref = getUserItemDocRef(uid, colName, item.id);
      operations.push((batch) => batch.set(ref, stripUndefined(item)));
    }
  }

  await commitOperationsInChunks(operations);
  return userProfile;
}

export async function updateUserProfileDoc(
  uid: string,
  updates: Partial<UserProfile>
): Promise<void> {
  const userRef = getUserDocRef(uid);
  await setDoc(
    userRef,
    stripUndefined({
      ...updates,
      updatedAt: new Date().toISOString(),
    }),
    { merge: true }
  );
}

export async function upsertUserItem<T extends { id: string }>(
  uid: string,
  colName: UserCollectionName,
  item: T
): Promise<void> {
  await setDoc(getUserItemDocRef(uid, colName, item.id), stripUndefined(item));
}

export async function patchUserItem(
  uid: string,
  colName: UserCollectionName,
  itemId: string,
  updates: Record<string, unknown>
): Promise<void> {
  await updateDoc(getUserItemDocRef(uid, colName, itemId), stripUndefined(updates));
}

export async function removeUserItem(
  uid: string,
  colName: UserCollectionName,
  itemId: string
): Promise<void> {
  await deleteDoc(getUserItemDocRef(uid, colName, itemId));
}

export async function replaceUserDatabase(
  uid: string,
  snapshot: FinancialDataSnapshot
): Promise<void> {
  const operations: Array<(batch: WriteBatch) => void> = [];

  for (const colName of USER_COLLECTIONS) {
    const existingSnap = await getDocs(getUserCollectionRef(uid, colName));
    existingSnap.forEach((docSnap) => {
      operations.push((batch) => batch.delete(docSnap.ref));
    });
  }

  for (const colName of USER_COLLECTIONS) {
    const items = snapshot[colName] || [];
    for (const item of items) {
      if (item && item.id) {
        const ref = getUserItemDocRef(uid, colName, item.id);
        operations.push((batch) => batch.set(ref, stripUndefined(item)));
      }
    }
  }

  const userRef = getUserDocRef(uid);
  operations.push((batch) =>
    batch.set(
      userRef,
      {
        initialized: true,
        readNotifications: [],
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    )
  );

  await commitOperationsInChunks(operations);
}
