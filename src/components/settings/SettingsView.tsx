import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  Download,
  Upload,
  RotateCcw,
  Layers,
  Cloud,
  UserCheck,
  Database,
  Eraser,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinancial } from '../../context/FinancialContext';
import type { Account, AccountType } from '../../types';
import { formatINR } from '../../utils/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { CategoryModal } from '../expenses/CategoryModal';

export const SettingsView: React.FC = () => {
  const { user, userProfile, updateDisplayName } = useAuth();
  const {
    accounts,
    categories,
    expenses,
    incomes,
    lendings,
    borrowings,
    recurring,
    syncStatus,
    addAccount,
    updateAccount,
    deleteAccount,
    resetAllData,
    clearAllData,
    importUserData,
  } = useFinancial();

  // Profile State
  const [draftProfileName, setDraftProfileName] = useState<string | null>(null);
  const profileName =
    draftProfileName ?? userProfile?.displayName ?? user?.displayName ?? '';
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Status feedback banner for DB / Profile operations
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Account Form
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('Bank');
  const [accNumber, setAccNumber] = useState('');
  const [accBalance, setAccBalance] = useState('');
  const [accColor, setAccColor] = useState('#2563EB');

  // Confirmation
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [isDbActionRunning, setIsDbActionRunning] = useState(false);
  const [deleteAccId, setDeleteAccId] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) return;
    setIsSavingProfile(true);
    setStatusBanner(null);
    try {
      await updateDisplayName(profileName);
      setDraftProfileName(null);
      setStatusBanner({ type: 'success', message: 'Profile name updated in Firebase.' });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update profile.',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleOpenAccountModal = (acc?: Account) => {
    if (acc) {
      setEditingAccount(acc);
      setAccName(acc.name);
      setAccType(acc.type);
      setAccNumber(acc.accountNumber || '');
      setAccBalance(acc.balance.toString());
      setAccColor(acc.color || '#2563EB');
    } else {
      setEditingAccount(null);
      setAccName('');
      setAccType('Bank');
      setAccNumber('');
      setAccBalance('');
      setAccColor('#2563EB');
    }
    setIsAccountModalOpen(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const balanceNum = parseFloat(accBalance) || 0;

    if (editingAccount) {
      updateAccount(editingAccount.id, {
        name: accName.trim(),
        type: accType,
        accountNumber: accNumber.trim() || undefined,
        balance: balanceNum,
        color: accColor,
      });
    } else {
      addAccount({
        name: accName.trim(),
        type: accType,
        accountNumber: accNumber.trim() || undefined,
        balance: balanceNum,
        color: accColor,
      });
    }

    setIsAccountModalOpen(false);
  };

  // JSON Backup Export
  const handleExportJSON = () => {
    const backupData = {
      accounts,
      categories,
      expenses,
      incomes,
      lendings,
      borrowings,
      recurring,
      exportDate: new Date().toISOString(),
      userEmail: user?.email || undefined,
      app: 'Personal Expense & Financial Management System',
    };

    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `Finance_Backup_${new Date().toISOString().split('T')[0]}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // JSON Restore directly into Firebase Firestore
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (Array.isArray(json.accounts) && Array.isArray(json.expenses)) {
          setIsDbActionRunning(true);
          setStatusBanner(null);
          await importUserData({
            accounts: json.accounts || [],
            categories: json.categories || categories,
            expenses: json.expenses || [],
            incomes: json.incomes || [],
            lendings: json.lendings || [],
            borrowings: json.borrowings || [],
            recurring: json.recurring || [],
          });
          setStatusBanner({
            type: 'success',
            message: 'Backup imported and synced to your Firebase cloud database.',
          });
        } else {
          setStatusBanner({ type: 'error', message: 'Invalid backup JSON file format.' });
        }
      } catch (err) {
        setStatusBanner({
          type: 'error',
          message: err instanceof Error ? err.message : 'Failed to import JSON backup.',
        });
      } finally {
        setIsDbActionRunning(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleResetToSample = async () => {
    setIsDbActionRunning(true);
    setStatusBanner(null);
    try {
      await resetAllData();
      setStatusBanner({
        type: 'success',
        message: 'Sample demo data loaded into your Firebase database.',
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to reset database.',
      });
    } finally {
      setIsDbActionRunning(false);
      setIsResetConfirmOpen(false);
    }
  };

  const handleClearData = async () => {
    setIsDbActionRunning(true);
    setStatusBanner(null);
    try {
      await clearAllData();
      setStatusBanner({
        type: 'success',
        message: 'All transactions cleared. Starter accounts and categories preserved.',
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to clear database.',
      });
    } finally {
      setIsDbActionRunning(false);
      setIsClearConfirmOpen(false);
    }
  };

  const totalRecords =
    accounts.length +
    categories.length +
    expenses.length +
    incomes.length +
    lendings.length +
    borrowings.length +
    recurring.length;

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div>
        <h2 className="text-xl font-bold text-slate-800">
          Account, Firebase Database &amp; Settings
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage your user profile, bank accounts, categories, and Firebase Cloud Firestore
          database
        </p>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium ${statusBanner.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-red-50 border-red-200 text-red-800'
            }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{statusBanner.message}</span>
        </div>
      )}

      {/* User Profile & Firebase Status */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">User Profile &amp; Cloud Session</h3>
              <p className="text-xs text-slate-400">
                Data is isolated under your private Firebase User ID
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${syncStatus === 'error'
              ? 'bg-red-100 text-red-700'
              : syncStatus === 'syncing'
                ? 'bg-blue-100 text-blue-700'
                : 'bg-emerald-100 text-emerald-700'
              }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            {syncStatus === 'syncing'
              ? 'Syncing with Firestore...'
              : syncStatus === 'error'
                ? 'Sync Error'
                : 'Connected to Firebase Firestore'}
          </span>
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setDraftProfileName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Registered Email
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-500"
            />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Firebase UID
              </label>
              <input
                type="text"
                disabled
                value={user?.uid || ''}
                className="w-full px-3 py-2 text-[11px] font-mono border border-slate-200 rounded-lg bg-slate-50 text-slate-500"
              />
            </div>
            <button
              type="submit"
              disabled={isSavingProfile}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60 shrink-0"
            >
              {isSavingProfile ? 'Saving...' : 'Update Name'}
            </button>
          </div>
        </form>
      </div>

      {/* Accounts & Wallets Management */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Bank Accounts &amp; Wallets</h3>
            <p className="text-xs text-slate-400">
              Manage accounts used to disburse expenses, collect incomes, and hold liquid assets
            </p>
          </div>
          <button
            onClick={() => handleOpenAccountModal()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Account</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between hover:bg-slate-50 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: acc.color || '#2563EB' }}
                    />
                    <span className="text-xs font-bold text-slate-800">{acc.name}</span>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                    {acc.type}
                  </span>
                </div>
                {acc.accountNumber && (
                  <p className="text-[11px] text-slate-400 font-mono">{acc.accountNumber}</p>
                )}
                <p className="text-base font-bold text-slate-900 mt-2">
                  {formatINR(acc.balance)}
                </p>
              </div>

              <div className="mt-4 pt-2 border-t border-slate-200/60 flex items-center justify-end gap-1.5">
                <button
                  onClick={() => handleOpenAccountModal(acc)}
                  className="p-1.5 text-slate-400 hover:text-blue-600 rounded cursor-pointer"
                  title="Edit Account"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setDeleteAccId(acc.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                  title="Delete Account"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Categories shortcut */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-800">Categories &amp; Subcategories</h3>
          <p className="text-xs text-slate-400">
            {categories.length} active spending and income categories configured
          </p>
        </div>
        <button
          onClick={() => setIsCategoryModalOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <Layers className="w-4 h-4 text-blue-600" />
          <span>Manage Categories</span>
        </button>
      </div>

      {/* Firebase Database Management: Stats, Backup, Restore, Clear, Reset */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Firebase Cloud Database Management
              </h3>
              <p className="text-xs text-slate-400">
                Real-time per-user collections stored at{' '}
                <code className="px-1 py-0.5 bg-slate-100 rounded text-[11px]">
                  users/{user?.uid?.slice(0, 8)}…/
                </code>{' '}
                ({totalRecords} total documents)
              </p>
            </div>
          </div>

          {isDbActionRunning && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Updating Firestore...
            </span>
          )}
        </div>

        {/* Collection Record Counts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            { label: 'Accounts', count: accounts.length },
            { label: 'Categories', count: categories.length },
            { label: 'Expenses', count: expenses.length },
            { label: 'Incomes', count: incomes.length },
            { label: 'Lendings', count: lendings.length },
            { label: 'Borrowings', count: borrowings.length },
            { label: 'Recurring', count: recurring.length },
          ].map((col) => (
            <div
              key={col.label}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-center"
            >
              <p className="text-base font-bold text-slate-900">{col.count}</p>
              <p className="text-[11px] text-slate-500 font-medium">{col.label}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          {/* Backup */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-800">Export Backup (JSON)</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                Download your Firebase financial database as a portable JSON file.
              </p>
            </div>
            <button
              onClick={handleExportJSON}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Download JSON</span>
            </button>
          </div>

          {/* Restore */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-800">Import to Firebase</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                Restore a JSON backup directly into your cloud Firestore collections.
              </p>
            </div>
            <label className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer shadow-2xs">
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              <span>Restore from JSON</span>
              <input
                type="file"
                accept=".json"
                disabled={isDbActionRunning}
                onChange={handleImportJSON}
                className="hidden"
              />
            </label>
          </div>

          {/* Load Sample Data */}
          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2 flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-bold text-amber-900">Load Sample Demo Data</h4>
              <p className="text-[11px] text-amber-800/80 mt-1">
                Replace your cloud database with realistic sample transactions &amp; loans.
              </p>
            </div>
            <button
              onClick={() => setIsResetConfirmOpen(true)}
              disabled={isDbActionRunning}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer shadow-xs disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Load Sample Data</span>
            </button>
          </div>

          {/* Clear All Transactions */}
          <div className="p-4 rounded-xl border border-red-200 bg-red-50/50 space-y-2 flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-bold text-red-800">Clear Cloud Data</h4>
              <p className="text-[11px] text-red-700/80 mt-1">
                Delete all transactions and reset to clean ₹0 starter accounts.
              </p>
            </div>
            <button
              onClick={() => setIsClearConfirmOpen(true)}
              disabled={isDbActionRunning}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer shadow-xs disabled:opacity-60"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Clear All Data</span>
            </button>
          </div>
        </div>
      </div>

      {/* Account Modal */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-sm font-bold text-slate-800 mb-3">
              {editingAccount ? 'Edit Account' : 'Add New Account'}
            </h3>
            <form onSubmit={handleSaveAccount} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HDFC Salary, ICICI Savings, Cash"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Type *</label>
                  <select
                    value={accType}
                    onChange={(e) => setAccType(e.target.value as AccountType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
                  >
                    <option value="Bank">Bank Account</option>
                    <option value="Wallet">Digital Wallet</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="Cash">Cash in Hand</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Number</label>
                  <input
                    type="text"
                    placeholder="e.g. •••• 4892"
                    value={accNumber}
                    onChange={(e) => setAccNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Starting Balance (₹ INR) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  placeholder="0.00"
                  value={accBalance}
                  onChange={(e) => setAccBalance(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-slate-800 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-3.5 py-1.5 font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
      />

      {/* Confirm Delete Account */}
      <ConfirmDialog
        isOpen={!!deleteAccId}
        title="Delete Bank Account"
        message="Are you sure you want to delete this account? Make sure to adjust any linked recurring payments."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={() => {
          if (deleteAccId) {
            deleteAccount(deleteAccId);
            setDeleteAccId(null);
          }
        }}
        onCancel={() => setDeleteAccId(null)}
      />

      {/* Confirm Reset Data to Sample */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Load Sample Demo Data"
        message="This will replace your Firebase database records with the initial sample seed data (accounts, expenses, incomes, loans, borrowings, and recurring commitments). This cannot be undone."
        confirmText="Load Sample Data"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={() => {
          void handleResetToSample();
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />

      {/* Confirm Clear All Data */}
      <ConfirmDialog
        isOpen={isClearConfirmOpen}
        title="Clear All Cloud Transactions"
        message="This will permanently delete all your expenses, incomes, lendings, borrowings, and recurring payments from Firebase and reset to clean ₹0 starter accounts."
        confirmText="Yes, Clear Everything"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={() => {
          void handleClearData();
        }}
        onCancel={() => setIsClearConfirmOpen(false)}
      />
    </div>
  );
};
