import React, { useState } from 'react';
import { FinancialSummaryCards } from './FinancialSummaryCards';
import { DashboardCharts } from './DashboardCharts';
import { DashboardSections } from './DashboardSections';
import { Plus, FileSpreadsheet, Building2 } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import { exportFinancialSummaryExcel } from '../../utils/exportUtils';
import { BankAccountModal } from '../accounts/BankAccountModal';

interface DashboardViewProps {
  onNavigateTab: (tab: string) => void;
  onOpenQuickAdd: () => void;
  onOpenRecoveryModal: (lendingId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigateTab,
  onOpenQuickAdd,
  onOpenRecoveryModal,
}) => {
  const { incomes, expenses, lendings, borrowings, recurring } = useFinancial();
  const [isAddBankOpen, setIsAddBankOpen] = useState(false);

  const handleExportAll = () => {
    exportFinancialSummaryExcel(incomes, expenses, lendings, borrowings, recurring);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Financial Dashboard</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time cash flow, pending dues, lending recoveries and net worth overview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsAddBankOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors shadow-2xs cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-blue-600" />
            <span>Add Bank</span>
          </button>
          <button
            onClick={handleExportAll}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export Statement</span>
          </button>
          <button
            onClick={onOpenQuickAdd}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs shadow-blue-500/20 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Transaction</span>
          </button>
        </div>
      </div>

      {/* 10 Financial Summary Cards */}
      <FinancialSummaryCards onNavigateTab={onNavigateTab} />

      {/* Charts Section */}
      <DashboardCharts />

      {/* Dynamic Sections: Insights, Recent Transactions, Upcoming dues & pending recoveries */}
      <DashboardSections
        onNavigateTab={onNavigateTab}
        onOpenRecoveryModal={onOpenRecoveryModal}
        onOpenQuickAdd={onOpenQuickAdd}
      />

      <BankAccountModal
        isOpen={isAddBankOpen}
        onClose={() => setIsAddBankOpen(false)}
        defaultType="Bank"
      />
    </div>
  );
};
