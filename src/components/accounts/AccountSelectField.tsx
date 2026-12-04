import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import { BankAccountModal } from './BankAccountModal';

interface AccountSelectFieldProps {
  label: string;
  value: string;
  onChange: (accountName: string) => void;
  showType?: boolean;
}

/** Account dropdown with an inline "+ Add Bank" trigger that auto-selects newly created banks. */
export const AccountSelectField: React.FC<AccountSelectFieldProps> = ({
  label,
  value,
  onChange,
  showType = true,
}) => {
  const { accounts } = useFinancial();
  const [isAddBankOpen, setIsAddBankOpen] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-xs font-semibold text-slate-700">{label}</label>
        <button
          type="button"
          onClick={() => setIsAddBankOpen(true)}
          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>Add Bank</span>
        </button>
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
      >
        {accounts.length === 0 && <option value="">No accounts available</option>}
        {accounts.map((acc) => (
          <option key={acc.id} value={acc.name}>
            {showType ? `${acc.name} (${acc.type})` : acc.name}
          </option>
        ))}
      </select>

      <BankAccountModal
        isOpen={isAddBankOpen}
        onClose={() => setIsAddBankOpen(false)}
        defaultType="Bank"
        onSaved={(created) => onChange(created.name)}
      />
    </div>
  );
};
