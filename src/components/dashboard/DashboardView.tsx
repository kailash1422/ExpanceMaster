import React, { useState } from 'react';
import { FinancialSummaryCards } from './FinancialSummaryCards';
import { DashboardCharts } from './DashboardCharts';
import { DashboardSections } from './DashboardSections';
import {
  Plus,
  FileSpreadsheet,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import { exportFinancialSummaryExcel } from '../../utils/exportUtils';
import { BankAccountModal } from '../accounts/BankAccountModal';
import type { DashboardDateFilter, DashboardPeriodMode } from '../../types';
import {
  getCurrentMonthISO,
  getDashboardPeriodLabel,
  parseDateToISO,
  shiftMonth,
} from '../../utils/formatters';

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

  const currentMonth = getCurrentMonthISO();
  const todayISO = parseDateToISO();

  const [dateFilter, setDateFilter] = useState<DashboardDateFilter>({
    mode: 'month',
    selectedMonth: currentMonth,
    startDate: `${currentMonth}-01`,
    endDate: todayISO,
  });

  const handleModeChange = (mode: DashboardPeriodMode) => {
    setDateFilter((prev) => ({ ...prev, mode }));
  };

  const handleMonthChange = (selectedMonth: string) => {
    if (!selectedMonth) return;
    setDateFilter((prev) => ({
      ...prev,
      mode: 'month',
      selectedMonth,
    }));
  };

  const handleResetToCurrentMonth = () => {
    const latestMonth = getCurrentMonthISO();
    setDateFilter({
      mode: 'month',
      selectedMonth: latestMonth,
      startDate: `${latestMonth}-01`,
      endDate: parseDateToISO(),
    });
  };

  const periodLabel = getDashboardPeriodLabel(dateFilter);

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

      {/* Month & Date Picker Filter Bar */}
      <div className="bg-white rounded-xl p-3.5 border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Calendar className="w-3.5 h-3.5" />
            </div>
            <span>Filter Period</span>
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {(
              [
                { id: 'month', label: 'Month Wise' },
                { id: 'custom', label: 'Date Range' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleModeChange(tab.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  dateFilter.mode === tab.id
                    ? 'bg-white text-slate-800 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Month Picker Controls */}
          {dateFilter.mode === 'month' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleMonthChange(shiftMonth(dateFilter.selectedMonth, -1))}
                title="Previous Month"
                aria-label="Previous Month"
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <input
                type="month"
                aria-label="Select Month"
                value={dateFilter.selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
              />

              <button
                type="button"
                onClick={() => handleMonthChange(shiftMonth(dateFilter.selectedMonth, 1))}
                title="Next Month"
                aria-label="Next Month"
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {dateFilter.selectedMonth !== currentMonth && (
                <button
                  type="button"
                  onClick={handleResetToCurrentMonth}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>This Month</span>
                </button>
              )}
            </div>
          )}

          {/* Custom Date Range Controls */}
          {dateFilter.mode === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500">From</span>
                <input
                  type="date"
                  aria-label="Start Date"
                  value={dateFilter.startDate}
                  max={dateFilter.endDate || undefined}
                  onChange={(e) =>
                    setDateFilter((prev) => ({ ...prev, startDate: e.target.value }))
                  }
                  className="px-2 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500">To</span>
                <input
                  type="date"
                  aria-label="End Date"
                  value={dateFilter.endDate}
                  min={dateFilter.startDate || undefined}
                  onChange={(e) =>
                    setDateFilter((prev) => ({ ...prev, endDate: e.target.value }))
                  }
                  className="px-2 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <button
                type="button"
                onClick={handleResetToCurrentMonth}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          )}
        </div>

        {/* Active Period Badge */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400 font-medium">Showing:</span>
          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-100">
            {periodLabel}
          </span>
        </div>
      </div>

      {/* 10 Financial Summary Cards */}
      <FinancialSummaryCards onNavigateTab={onNavigateTab} dateFilter={dateFilter} />

      {/* Charts Section */}
      <DashboardCharts dateFilter={dateFilter} />

      {/* Dynamic Sections: Insights, Recent Transactions, Upcoming dues & pending recoveries */}
      <DashboardSections
        onNavigateTab={onNavigateTab}
        onOpenRecoveryModal={onOpenRecoveryModal}
        onOpenQuickAdd={onOpenQuickAdd}
        dateFilter={dateFilter}
      />

      <BankAccountModal
        isOpen={isAddBankOpen}
        onClose={() => setIsAddBankOpen(false)}
        defaultType="Bank"
      />
    </div>
  );
};
