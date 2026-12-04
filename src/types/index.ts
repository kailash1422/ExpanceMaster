export type PaymentMode = 'UPI' | 'Cash' | 'Credit Card' | 'Debit Card' | 'Net Banking' | 'Cheque';

export type AccountType = 'Bank' | 'Wallet' | 'Credit Card' | 'Cash';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  accountNumber?: string;
  balance: number;
  color?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  subcategories: string[];
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  subcategory?: string;
  amount: number;
  paymentMode: PaymentMode;
  paidFromAccount: string;
  merchant?: string;
  description?: string;
  attachment?: string;
  tags: string[];
  createdAt: string;
}

export type IncomeSource =
  | 'Monthly Salary'
  | 'Freelancing'
  | 'Business Income'
  | 'Interest Income'
  | 'Investment Returns'
  | 'Gift Received'
  | 'Refund'
  | 'Other Income';

export interface Income {
  id: string;
  date: string; // YYYY-MM-DD
  source: IncomeSource;
  title: string;
  amount: number;
  receivedInAccount: string;
  paymentMode: PaymentMode;
  description?: string;
  attachment?: string;
  createdAt: string;
}

export type LendingStatus = 'Pending' | 'Partially Received' | 'Fully Received' | 'Overdue' | 'Cancelled';

export interface RecoveryTransaction {
  id: string;
  recoveryDate: string; // YYYY-MM-DD
  amountReceived: number;
  receivedInAccount: string;
  paymentMode: PaymentMode;
  transactionReference?: string;
  notes?: string;
  createdAt: string;
}

export interface LendingRecord {
  id: string;
  personName: string;
  mobileNumber: string;
  amountGiven: number;
  dateGiven: string; // YYYY-MM-DD
  expectedReturnDate: string; // YYYY-MM-DD
  purpose: string;
  interestType: 'No Interest' | 'Fixed Interest' | 'Percentage';
  interestRate?: number;
  paymentMode: PaymentMode;
  givenFromAccount: string;
  referenceId?: string;
  notes?: string;
  attachment?: string;
  status: LendingStatus;
  recoveries: RecoveryTransaction[];
  createdAt: string;
}

export type BorrowingStatus = 'Pending' | 'Partially Repaid' | 'Fully Repaid' | 'Overdue';

export interface RepaymentTransaction {
  id: string;
  repaymentDate: string; // YYYY-MM-DD
  amountPaid: number;
  paidFromAccount: string;
  paymentMode: PaymentMode;
  referenceNumber?: string;
  notes?: string;
  createdAt: string;
}

export interface BorrowingRecord {
  id: string;
  lenderName: string;
  mobileNumber: string;
  amountBorrowed: number;
  borrowingDate: string; // YYYY-MM-DD
  expectedRepaymentDate: string; // YYYY-MM-DD
  purpose: string;
  interestType: 'No Interest' | 'Fixed Interest' | 'Percentage';
  interestRate?: number;
  paymentMode: PaymentMode;
  receivedInAccount: string;
  referenceNumber?: string;
  referenceId?: string;
  notes?: string;
  attachment?: string;
  status: BorrowingStatus;
  repayments: RepaymentTransaction[];
  createdAt: string;
}

export type RecurringFrequency = 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly';

export interface RecurringPayment {
  id: string;
  title: string;
  type: 'EMI' | 'Subscription' | 'Bill' | 'Rent' | 'Insurance' | 'Other';
  amount: number;
  frequency: RecurringFrequency;
  startDate: string;
  endDate?: string;
  dueDay: number;
  nextDueDate: string;
  linkedAccount: string;
  category: string;
  totalInstallments?: number;
  paidInstallments: number;
  status: 'Active' | 'Completed' | 'Paused';
  notes?: string;
  paymentHistory?: {
    date: string;
    amount: number;
    paymentMode: PaymentMode;
    account: string;
  }[];
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'warning' | 'danger' | 'info' | 'success';
  date: string;
  linkTab?: string;
  read: boolean;
}

export interface SmsSyncSettings {
  enabled: boolean;
  autoAdd: boolean;
  defaultExpenseAccount?: string;
  defaultIncomeAccount?: string;
  lastSyncedAt?: string;
}

export type SmsEntryType = 'debit' | 'credit';
export type SmsEntryStatus = 'pending' | 'added' | 'ignored';

export interface SmsEntry {
  id: string;
  smsHash: string;
  sender: string;
  body: string;
  receivedAt: string; // ISO timestamp
  date: string; // YYYY-MM-DD
  type: SmsEntryType;
  amount: number;
  accountHint?: string;
  matchedAccount?: string;
  merchantOrParty?: string;
  paymentMode: PaymentMode;
  suggestedCategory?: string;
  suggestedIncomeSource?: IncomeSource;
  referenceId?: string;
  status: SmsEntryStatus;
  linkedRecordId?: string;
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phoneNumber?: string;
  currency: string;
  createdAt: string;
  updatedAt?: string;
  initialized?: boolean;
  readNotifications?: string[];
  smsSettings?: SmsSyncSettings;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export type DashboardPeriodMode = 'month' | 'custom' | 'all';

export interface DashboardDateFilter {
  mode: DashboardPeriodMode;
  selectedMonth: string; // YYYY-MM
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}
