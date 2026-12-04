import React, { useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  HandCoins,
  ArrowDownLeft,
  Landmark,
  CheckCircle2,
  Clock,
  AlertCircle,
  CalendarDays,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { DashboardDateFilter } from '../../types';
import {
  formatINR,
  getCurrentMonthISO,
  getDashboardPeriodLabel,
  isDateInDashboardPeriod,
} from '../../utils/formatters';

interface FinancialSummaryCardsProps {
  onNavigateTab?: (tab: string) => void;
  dateFilter?: DashboardDateFilter;
}

const DEFAULT_ALL_TIME_FILTER: DashboardDateFilter = {
  mode: 'all',
  selectedMonth: getCurrentMonthISO(),
  startDate: '',
  endDate: '',
};

export const FinancialSummaryCards: React.FC<FinancialSummaryCardsProps> = ({
  onNavigateTab,
  dateFilter = DEFAULT_ALL_TIME_FILTER,
}) => {
  const { summary, incomes, expenses } = useFinancial();

  const periodStats = useMemo(() => {
    const filteredIncomes = incomes.filter((inc) => isDateInDashboardPeriod(inc.date, dateFilter));
    const filteredExpenses = expenses.filter((exp) => isDateInDashboardPeriod(exp.date, dateFilter));
    const totalIncome = filteredIncomes.reduce((acc, curr) => acc + curr.amount, 0);
    const totalExpenses = filteredExpenses.reduce((acc, curr) => acc + curr.amount, 0);
    const netBalance = totalIncome - totalExpenses;
    const isFiltered = dateFilter.mode !== 'all';

    return {
      totalIncome,
      incomeCount: filteredIncomes.length,
      totalExpenses,
      expenseCount: filteredExpenses.length,
      availableBalance: isFiltered ? netBalance : summary.availableBalance,
      netBalance,
      isFiltered,
      shortPeriodLabel: getDashboardPeriodLabel(dateFilter, true),
    };
  }, [incomes, expenses, dateFilter, summary.availableBalance]);

  const cards = [
    {
      title: 'Total Income',
      amount: periodStats.totalIncome,
      subText: `${periodStats.incomeCount} ${periodStats.incomeCount === 1 ? 'entry' : 'entries'} • ${periodStats.shortPeriodLabel}`,
      icon: TrendingUp,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-200/60',
      badge: periodStats.isFiltered ? periodStats.shortPeriodLabel : '+ Inflow',
      badgeClass: 'bg-emerald-100 text-emerald-800',
      tab: 'income',
    },
    {
      title: 'Total Expenses',
      amount: periodStats.totalExpenses,
      subText: `${periodStats.expenseCount} ${periodStats.expenseCount === 1 ? 'entry' : 'entries'} • ${periodStats.shortPeriodLabel}`,
      icon: TrendingDown,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
      borderColor: 'border-red-200/60',
      badge: periodStats.isFiltered ? periodStats.shortPeriodLabel : '- Outflow',
      badgeClass: 'bg-red-100 text-red-800',
      tab: 'expenses',
    },
    {
      title: 'Available Balance',
      amount: periodStats.availableBalance,
      subText: periodStats.isFiltered
        ? `All Accounts: ${formatINR(summary.availableBalance)}`
        : `Net Cash Flow: ${formatINR(periodStats.netBalance)}`,
      amountClass:
        periodStats.availableBalance < 0 ? 'text-rose-600' : 'text-slate-900',
      icon: Wallet,
      color: periodStats.availableBalance < 0 ? 'text-rose-600' : 'text-blue-600',
      bgColor: periodStats.availableBalance < 0 ? 'bg-rose-50' : 'bg-blue-50',
      borderColor:
        periodStats.availableBalance < 0 ? 'border-rose-200/60' : 'border-blue-200/60',
      badge: periodStats.isFiltered
        ? periodStats.availableBalance < 0
          ? 'Deficit'
          : periodStats.shortPeriodLabel
        : 'Net Liquidity',
      badgeClass:
        periodStats.availableBalance < 0
          ? 'bg-rose-100 text-rose-800'
          : 'bg-blue-100 text-blue-800',
      tab: 'accounts',
    },
    {
      title: 'Money Given (Lent)',
      amount: summary.totalMoneyGiven,
      icon: HandCoins,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
      borderColor: 'border-indigo-200/60',
      badge: 'Disbursed',
      badgeClass: 'bg-indigo-100 text-indigo-800',
      tab: 'lending',
    },
    {
      title: 'Money Received Back',
      amount: summary.totalMoneyReceivedBack,
      icon: ArrowDownLeft,
      color: 'text-teal-600',
      bgColor: 'bg-teal-50',
      borderColor: 'border-teal-200/60',
      badge: 'Recovered',
      badgeClass: 'bg-teal-100 text-teal-800',
      tab: 'lending',
    },
    {
      title: 'Pending Receivables',
      amount: summary.pendingReceivables,
      icon: AlertCircle,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50',
      borderColor: 'border-amber-200/60',
      badge: 'To Collect',
      badgeClass: 'bg-amber-100 text-amber-800',
      tab: 'lending',
    },
    {
      title: 'Money Borrowed',
      amount: summary.totalMoneyBorrowed,
      icon: Landmark,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
      borderColor: 'border-purple-200/60',
      badge: 'Taken',
      badgeClass: 'bg-purple-100 text-purple-800',
      tab: 'borrowing',
    },
    {
      title: 'Money Repaid',
      amount: summary.totalMoneyRepaid,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-200/60',
      badge: 'Cleared',
      badgeClass: 'bg-emerald-100 text-emerald-800',
      tab: 'borrowing',
    },
    {
      title: 'Pending Payables',
      amount: summary.pendingPayables,
      icon: Clock,
      color: 'text-rose-600',
      bgColor: 'bg-rose-50',
      borderColor: 'border-rose-200/60',
      badge: 'To Repay',
      badgeClass: 'bg-rose-100 text-rose-800',
      tab: 'borrowing',
    },
    {
      title: 'Upcoming Payments',
      amount: summary.upcomingPaymentsTotal,
      icon: CalendarDays,
      color: 'text-sky-600',
      bgColor: 'bg-sky-50',
      borderColor: 'border-sky-200/60',
      badge: 'EMI & Bills',
      badgeClass: 'bg-sky-100 text-sky-800',
      tab: 'recurring',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            onClick={() => onNavigateTab && card.tab && onNavigateTab(card.tab)}
            className={`bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-150 cursor-pointer group flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 truncate max-w-[140px]">
                {card.title}
              </span>
              <div
                className={`w-9 h-9 rounded-lg ${card.bgColor} ${card.color} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
              >
                <Icon className="w-4 h-4" />
              </div>
            </div>

            <div>
              <div
                className={`text-xl font-bold tracking-tight ${
                  card.amountClass || 'text-slate-900'
                }`}
              >
                {formatINR(card.amount)}
              </div>
              {card.subText && (
                <p className="text-[11px] text-slate-400 mt-0.5 truncate" title={card.subText}>
                  {card.subText}
                </p>
              )}
              <div className="mt-2 flex items-center justify-between gap-2">
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full truncate ${card.badgeClass}`}
                >
                  {card.badge}
                </span>
                <span className="text-[11px] text-slate-400 group-hover:text-blue-600 transition-colors shrink-0">
                  View &rarr;
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
