import React, { useState } from 'react';
import { X, Receipt, TrendingUp, HandCoins, Landmark, Building2 } from 'lucide-react';
import { ExpenseModal } from '../expenses/ExpenseModal';
import { IncomeModal } from '../income/IncomeModal';
import { LendingModal } from '../lending/LendingModal';
import { BorrowingModal } from '../borrowing/BorrowingModal';
import { BankAccountModal } from '../accounts/BankAccountModal';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({ isOpen, onClose }) => {
  const [selectedType, setSelectedType] = useState<
    'picker' | 'expense' | 'income' | 'lending' | 'borrowing' | 'bank'
  >('picker');

  if (!isOpen) return null;

  const handleSelectType = (type: 'expense' | 'income' | 'lending' | 'borrowing' | 'bank') => {
    setSelectedType(type);
  };

  const handleCloseAll = () => {
    setSelectedType('picker');
    onClose();
  };

  if (selectedType === 'expense') {
    return <ExpenseModal isOpen={true} onClose={handleCloseAll} />;
  }
  if (selectedType === 'income') {
    return <IncomeModal isOpen={true} onClose={handleCloseAll} />;
  }
  if (selectedType === 'lending') {
    return <LendingModal isOpen={true} onClose={handleCloseAll} />;
  }
  if (selectedType === 'borrowing') {
    return <BorrowingModal isOpen={true} onClose={handleCloseAll} />;
  }
  if (selectedType === 'bank') {
    return <BankAccountModal isOpen={true} onClose={handleCloseAll} defaultType="Bank" />;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-4 px-6 border-b border-slate-100 bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-800">Add New Transaction</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Select the type of financial activity you want to record
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-2 gap-3.5">
          {/* Expense */}
          <button
            onClick={() => handleSelectType('expense')}
            className="p-4 rounded-xl border border-slate-200 hover:border-red-400 hover:bg-red-50/50 text-left transition-all cursor-pointer group flex flex-col justify-between h-32"
          >
            <div className="w-10 h-10 rounded-lg bg-red-100 text-red-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">Daily Expense</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Food, bills, fuel, rent</p>
            </div>
          </button>

          {/* Income */}
          <button
            onClick={() => handleSelectType('income')}
            className="p-4 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 text-left transition-all cursor-pointer group flex flex-col justify-between h-32"
          >
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">Income / Credit</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Salary, client, returns</p>
            </div>
          </button>

          {/* Lending */}
          <button
            onClick={() => handleSelectType('lending')}
            className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 text-left transition-all cursor-pointer group flex flex-col justify-between h-32"
          >
            <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <HandCoins className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">Money Given (Lent)</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Loan to friends / family</p>
            </div>
          </button>

          {/* Borrowing */}
          <button
            onClick={() => handleSelectType('borrowing')}
            className="p-4 rounded-xl border border-slate-200 hover:border-purple-400 hover:bg-purple-50/50 text-left transition-all cursor-pointer group flex flex-col justify-between h-32"
          >
            <div className="w-10 h-10 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">Money Taken</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Loan borrowed from someone</p>
            </div>
          </button>

          {/* Add Bank */}
          <button
            onClick={() => handleSelectType('bank')}
            className="col-span-2 p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 text-left transition-all cursor-pointer group flex items-center gap-4"
          >
            <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">Add Bank / Account</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Link a new bank account, credit card, wallet, or cash
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
