import React, { useState } from 'react';
import {
  Wallet,
  Plus,
  Trash2,
  Edit2,
  Download,
  Upload,
  RotateCcw,
  Layers,
  Check,
  ShieldAlert,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { Account, AccountType } from '../../types';
import { formatINR } from '../../utils/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { CategoryModal } from '../expenses/CategoryModal';

export const SettingsView: React.FC = () => {
  const {
    accounts,
    categories,
    expenses,
    incomes,
    lendings,
    borrowings,
    recurring,
    addAccount,
    updateAccount,
    deleteAccount,
    resetAllData,
  } = useFinancial();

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
  const [deleteAccId, setDeleteAccId] = useState<string | null>(null);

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
      app: 'Personal Expense & Financial Management System',
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Finance_Backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // JSON Restore
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.accounts && json.expenses) {
          localStorage.setItem('FINANCE_APP_ACCOUNTS', JSON.stringify(json.accounts));
          localStorage.setItem('FINANCE_APP_CATEGORIES', JSON.stringify(json.categories));
          localStorage.setItem('FINANCE_APP_EXPENSES', JSON.stringify(json.expenses));
          localStorage.setItem('FINANCE_APP_INCOMES', JSON.stringify(json.incomes));
          localStorage.setItem('FINANCE_APP_LENDINGS', JSON.stringify(json.lendings));
          localStorage.setItem('FINANCE_APP_BORROWINGS', JSON.stringify(json.borrowings));
          localStorage.setItem('FINANCE_APP_RECURRING', JSON.stringify(json.recurring));
          window.location.reload();
        } else {
          alert('Invalid backup JSON file.');
        }
      } catch (err) {
        alert('Failed to parse backup JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Accounts &amp; System Settings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure financial accounts, categories, data backups, and default currency rules
        </p>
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

      {/* Data Management: Backup, Restore, Reset */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-800">Data Management &amp; Persistence</h3>
          <p className="text-xs text-slate-400">
            All data is saved locally on your browser. Export JSON backups or restore anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {/* Backup */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
            <h4 className="text-xs font-bold text-slate-800">Export Backup (JSON)</h4>
            <p className="text-[11px] text-slate-500">
              Download your complete financial database as a JSON file.
            </p>
            <button
              onClick={handleExportJSON}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Download JSON Backup</span>
            </button>
          </div>

          {/* Restore */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
            <h4 className="text-xs font-bold text-slate-800">Import / Restore</h4>
            <p className="text-[11px] text-slate-500">
              Restore previously saved transactions from a JSON file.
            </p>
            <label className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer shadow-2xs">
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              <span>Restore from JSON</span>
              <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
            </label>
          </div>

          {/* Reset */}
          <div className="p-4 rounded-xl border border-red-200 bg-red-50/50 space-y-2">
            <h4 className="text-xs font-bold text-red-800">Reset to Sample Data</h4>
            <p className="text-[11px] text-red-700/80">
              Reload default realistic seed transactions, loans &amp; recurring commitments.
            </p>
            <button
              onClick={() => setIsResetConfirmOpen(true)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All Data</span>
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

      {/* Confirm Reset Data */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset All Data to Defaults"
        message="This will reset all your expenses, incomes, loans, borrowings, and recurring obligations back to the initial sample seed data. This cannot be undone."
        confirmText="Reset Everything"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={() => {
          resetAllData();
          setIsResetConfirmOpen(false);
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
};
