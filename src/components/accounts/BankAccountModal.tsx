import React, { useState } from 'react';
import { X, Building2, Wallet, CreditCard, Banknote, Check, AlertCircle } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { Account, AccountType } from '../../types';

interface BankAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountToEdit?: Account | null;
  defaultType?: AccountType;
  onSaved?: (account: Account) => void;
}

const POPULAR_BANKS: Array<{ name: string; color: string }> = [
  { name: 'HDFC Bank', color: '#004C8F' },
  { name: 'SBI', color: '#2563EB' },
  { name: 'ICICI Bank', color: '#D97706' },
  { name: 'Axis Bank', color: '#97144D' },
  { name: 'Kotak Mahindra', color: '#DC2626' },
  { name: 'PNB', color: '#7C2D12' },
  { name: 'Bank of Baroda', color: '#EA580C' },
  { name: 'IDFC First', color: '#9F1239' },
  { name: 'Canara Bank', color: '#0284C7' },
  { name: 'Yes Bank', color: '#1D4ED8' },
];

const COLOR_SWATCHES = [
  '#2563EB',
  '#004C8F',
  '#059669',
  '#10B981',
  '#D97706',
  '#EA580C',
  '#DC2626',
  '#97144D',
  '#7C3AED',
  '#0F172A',
];

const ACCOUNT_TYPES: Array<{ value: AccountType; label: string; icon: React.FC<{ className?: string }> }> = [
  { value: 'Bank', label: 'Bank Account', icon: Building2 },
  { value: 'Credit Card', label: 'Credit Card', icon: CreditCard },
  { value: 'Wallet', label: 'Digital Wallet', icon: Wallet },
  { value: 'Cash', label: 'Cash in Hand', icon: Banknote },
];

function getDefaultColor(type: AccountType): string {
  if (type === 'Bank') return '#2563EB';
  if (type === 'Cash') return '#10B981';
  return '#7C3AED';
}

interface BankAccountFormProps {
  onClose: () => void;
  accountToEdit?: Account | null;
  defaultType: AccountType;
  onSaved?: (account: Account) => void;
}

const BankAccountForm: React.FC<BankAccountFormProps> = ({
  onClose,
  accountToEdit,
  defaultType,
  onSaved,
}) => {
  const { accounts, addAccount, updateAccount } = useFinancial();

  const [name, setName] = useState(accountToEdit?.name || '');
  const [type, setType] = useState<AccountType>(accountToEdit?.type || defaultType);
  const [accountNumber, setAccountNumber] = useState(accountToEdit?.accountNumber || '');
  const [balance, setBalance] = useState(
    accountToEdit ? accountToEdit.balance.toString() : '0'
  );
  const [color, setColor] = useState(accountToEdit?.color || getDefaultColor(defaultType));
  const [error, setError] = useState<string | null>(null);

  const handleSelectPreset = (preset: { name: string; color: string }) => {
    setName(preset.name);
    setColor(preset.color);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a bank or account name.');
      return;
    }
    if (trimmedName.length > 100) {
      setError('Account name must be 100 characters or fewer.');
      return;
    }

    const duplicate = accounts.find(
      (acc) =>
        acc.name.toLowerCase() === trimmedName.toLowerCase() &&
        acc.id !== accountToEdit?.id
    );
    if (duplicate) {
      setError(`An account named "${duplicate.name}" already exists. Please use a distinct name.`);
      return;
    }

    const trimmedNumber = accountNumber.trim();
    if (trimmedNumber.length > 50) {
      setError('Account number must be 50 characters or fewer.');
      return;
    }

    const balanceNum = parseFloat(balance);
    if (Number.isNaN(balanceNum) || balanceNum < -1000000000 || balanceNum > 1000000000) {
      setError('Please enter a valid balance between -1,00,00,00,000 and 1,00,00,00,000.');
      return;
    }

    const formattedNumber =
      trimmedNumber && /^\d{4}$/.test(trimmedNumber)
        ? `•••• ${trimmedNumber}`
        : trimmedNumber || undefined;

    if (accountToEdit) {
      const updatedPayload: Partial<Account> = {
        name: trimmedName,
        type,
        accountNumber: formattedNumber,
        balance: balanceNum,
        color,
      };
      updateAccount(accountToEdit.id, updatedPayload);
      onSaved?.({ ...accountToEdit, ...updatedPayload });
    } else {
      const created = addAccount({
        name: trimmedName,
        type,
        accountNumber: formattedNumber,
        balance: balanceNum,
        color,
      });
      if (created) {
        onSaved?.(created);
      }
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between p-4 px-6 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white shadow-xs"
              style={{ backgroundColor: color }}
            >
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {accountToEdit ? 'Edit Bank / Account' : 'Add New Bank / Account'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {accountToEdit
                  ? 'Update bank details, account number, or balance'
                  : 'Link a bank account, card, wallet, or cash to track balances'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Account Type Selector */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">Account Type *</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ACCOUNT_TYPES.map((item) => {
                const Icon = item.icon;
                const active = type === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setType(item.value)}
                    className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Popular Banks (shown when adding a Bank) */}
          {type === 'Bank' && !accountToEdit && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Quick Select Bank (Optional)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_BANKS.map((bank) => {
                  const isSelected = name.toLowerCase().startsWith(bank.name.toLowerCase());
                  return (
                    <button
                      key={bank.name}
                      type="button"
                      onClick={() => handleSelectPreset(bank)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-all cursor-pointer ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: bank.color }}
                      />
                      <span>{bank.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Account / Bank Name */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {type === 'Bank' ? 'Bank & Account Name *' : 'Account Name *'}
            </label>
            <input
              type="text"
              required
              maxLength={100}
              placeholder={
                type === 'Bank'
                  ? 'e.g. HDFC Savings Account, SBI Salary'
                  : type === 'Credit Card'
                    ? 'e.g. HDFC Millennia Credit Card'
                    : type === 'Wallet'
                      ? 'e.g. Paytm Wallet, Amazon Pay'
                      : 'e.g. Cash In Hand'
              }
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          {/* Account Number & Balance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Account Number / Last 4 Digits
              </label>
              <input
                type="text"
                maxLength={50}
                placeholder="e.g. 4892 or •••• 4892"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {accountToEdit ? 'Current Balance (₹ INR) *' : 'Opening Balance (₹ INR) *'}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
                <input
                  type="number"
                  step="any"
                  required
                  placeholder="0.00"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Color Theme Picker */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">Card Accent Color</label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((swatch) => {
                const selected = color.toLowerCase() === swatch.toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                      selected ? 'ring-2 ring-offset-2 ring-slate-800 scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch }}
                    aria-label={`Select color ${swatch}`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{accountToEdit ? 'Save Changes' : type === 'Bank' ? 'Add Bank' : 'Add Account'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const BankAccountModal: React.FC<BankAccountModalProps> = ({
  isOpen,
  onClose,
  accountToEdit,
  defaultType = 'Bank',
  onSaved,
}) => {
  if (!isOpen) return null;

  return (
    <BankAccountForm
      key={`${accountToEdit?.id || 'new'}-${defaultType}`}
      onClose={onClose}
      accountToEdit={accountToEdit}
      defaultType={defaultType}
      onSaved={onSaved}
    />
  );
};
