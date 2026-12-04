import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  HandCoins,
  Landmark,
  Calendar,
  Clock,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  ExternalLink,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { DashboardDateFilter } from '../../types';
import {
  formatINR,
  formatDate,
  getCurrentMonthISO,
  getDashboardPeriodLabel,
  getDaysDiff,
  isDateInDashboardPeriod,
} from '../../utils/formatters';

interface DashboardSectionsProps {
  onNavigateTab: (tab: string) => void;
  onOpenRecoveryModal: (lendingId: string) => void;
  onOpenQuickAdd: () => void;
  dateFilter?: DashboardDateFilter;
}

const DEFAULT_ALL_TIME_FILTER: DashboardDateFilter = {
  mode: 'all',
  selectedMonth: getCurrentMonthISO(),
  startDate: '',
  endDate: '',
};

export const DashboardSections: React.FC<DashboardSectionsProps> = ({
  onNavigateTab,
  onOpenRecoveryModal,
  dateFilter = DEFAULT_ALL_TIME_FILTER,
}) => {
  const { expenses, incomes, lendings, borrowings, recurring, markRecurringPaid } = useFinancial();
  const [txFilter, setTxFilter] = useState<'All' | 'Expense' | 'Income' | 'Lending' | 'Borrowing'>('All');
  const shortPeriodLabel = getDashboardPeriodLabel(dateFilter, true);

  // Unified Recent Transactions List
  const recentTransactions = useMemo(() => {
    const list: Array<{
      id: string;
      type: 'Expense' | 'Income' | 'Lending' | 'Borrowing';
      title: string;
      date: string;
      amount: number;
      account: string;
      category?: string;
      mode: string;
    }> = [];

    expenses.forEach((e) => {
      list.push({
        id: e.id,
        type: 'Expense',
        title: e.title,
        date: e.date,
        amount: e.amount,
        account: e.paidFromAccount,
        category: e.category,
        mode: e.paymentMode,
      });
    });

    incomes.forEach((i) => {
      list.push({
        id: i.id,
        type: 'Income',
        title: i.title,
        date: i.date,
        amount: i.amount,
        account: i.receivedInAccount,
        category: i.source,
        mode: i.paymentMode,
      });
    });

    lendings.forEach((l) => {
      list.push({
        id: l.id,
        type: 'Lending',
        title: `Money Given to ${l.personName}`,
        date: l.dateGiven,
        amount: l.amountGiven,
        account: l.givenFromAccount,
        category: 'Lending',
        mode: l.paymentMode,
      });
      // also recoveries as income-like
      l.recoveries.forEach((r) => {
        list.push({
          id: r.id,
          type: 'Income',
          title: `Recovery from ${l.personName}`,
          date: r.recoveryDate,
          amount: r.amountReceived,
          account: r.receivedInAccount,
          category: 'Loan Recovery',
          mode: r.paymentMode,
        });
      });
    });

    borrowings.forEach((b) => {
      list.push({
        id: b.id,
        type: 'Borrowing',
        title: `Borrowed from ${b.lenderName}`,
        date: b.borrowingDate,
        amount: b.amountBorrowed,
        account: b.receivedInAccount,
        category: 'Borrowing',
        mode: b.paymentMode,
      });
    });

    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return list.filter((tx) => isDateInDashboardPeriod(tx.date, dateFilter));
  }, [expenses, incomes, lendings, borrowings, dateFilter]);

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'All') return recentTransactions.slice(0, 7);
    return recentTransactions.filter((t) => t.type === txFilter).slice(0, 7);
  }, [recentTransactions, txFilter]);

  // Upcoming Payments (Active Recurring & EMIs)
  const upcomingPaymentsList = useMemo(() => {
    const list = recurring.filter((r) => r.status === 'Active');
    list.sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime());
    return list.slice(0, 5);
  }, [recurring]);

  // Pending Money Recovery (Lendings where remaining > 0)
  const pendingRecoveriesList = useMemo(() => {
    return lendings
      .map((len) => {
        const received = len.recoveries.reduce((sum, r) => sum + r.amountReceived, 0);
        const remaining = len.amountGiven - received;
        return {
          ...len,
          received,
          remaining,
        };
      })
      .filter((l) => l.remaining > 0 && l.status !== 'Cancelled')
      .sort((a, b) => new Date(a.expectedReturnDate).getTime() - new Date(b.expectedReturnDate).getTime());
  }, [lendings]);

  // Financial Insights Calculations
  const insights = useMemo(() => {
    const periodExpenses = expenses.filter((e) => isDateInDashboardPeriod(e.date, dateFilter));
    const periodIncomes = incomes.filter((i) => isDateInDashboardPeriod(i.date, dateFilter));

    // 1. Highest Expense Category
    const categoryTotals: { [cat: string]: number } = {};
    periodExpenses.forEach((e) => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });
    let topCategory = 'None';
    let topCategoryAmount = 0;
    const totalExp = periodExpenses.reduce((s, e) => s + e.amount, 0);

    Object.entries(categoryTotals).forEach(([cat, amt]) => {
      if (amt > topCategoryAmount) {
        topCategoryAmount = amt;
        topCategory = cat;
      }
    });

    const topCategoryPercent = totalExp > 0 ? Math.round((topCategoryAmount / totalExp) * 100) : 0;

    // 2. Period Savings
    const totalInc = periodIncomes.reduce((s, i) => s + i.amount, 0);
    const savingsAmount = totalInc - totalExp;
    const savingsRate = totalInc > 0 ? Math.round((savingsAmount / totalInc) * 100) : 0;

    // 3. Overdue Payments
    const overdueCount = pendingRecoveriesList.filter((r) => getDaysDiff(r.expectedReturnDate).isOverdue).length;

    return {
      topCategory,
      topCategoryAmount,
      topCategoryPercent,
      savingsAmount,
      savingsRate,
      overdueCount,
    };
  }, [expenses, incomes, pendingRecoveriesList, dateFilter]);

  return (
    <div className="space-y-6">
      {/* Financial Insights Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-xl p-5 text-white shadow-sm border border-slate-800">
        <div className="flex items-center gap-2 mb-3">
          <div className="p-1.5 rounded-md bg-blue-600/30 text-blue-400">
            <Lightbulb className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold tracking-wide uppercase text-blue-300">
            Key Financial Insights &amp; Health Overview
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="bg-slate-800/60 p-3.5 rounded-lg border border-slate-700/60">
            <p className="text-slate-400">Highest Expense Category</p>
            <p className="text-base font-bold text-white mt-1">{insights.topCategory}</p>
            <p className="text-slate-400 mt-0.5">
              {formatINR(insights.topCategoryAmount)} ({insights.topCategoryPercent}% of budget)
            </p>
          </div>

          <div className="bg-slate-800/60 p-3.5 rounded-lg border border-slate-700/60">
            <p className="text-slate-400">
              {dateFilter.mode === 'all' ? 'Overall Net Savings' : `${shortPeriodLabel} Savings`}
            </p>
            <p
              className={`text-base font-bold mt-1 ${
                insights.savingsAmount < 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {formatINR(insights.savingsAmount)}
            </p>
            <p className="text-slate-400 mt-0.5">{insights.savingsRate}% Savings Rate</p>
          </div>

          <div className="bg-slate-800/60 p-3.5 rounded-lg border border-slate-700/60">
            <p className="text-slate-400">Upcoming Dues (Next 30 Days)</p>
            <p className="text-base font-bold text-blue-400 mt-1">
              {upcomingPaymentsList.length} Payments
            </p>
            <p className="text-slate-400 mt-0.5">
              Total {formatINR(upcomingPaymentsList.reduce((s, u) => s + u.amount, 0))}
            </p>
          </div>

          <div className="bg-slate-800/60 p-3.5 rounded-lg border border-slate-700/60">
            <p className="text-slate-400">Overdue Loans to Collect</p>
            <p className={`text-base font-bold mt-1 ${insights.overdueCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {insights.overdueCount} Overdue
            </p>
            <p className="text-slate-400 mt-0.5">
              {insights.overdueCount > 0 ? 'Requires immediate reminder' : 'All loans on track'}
            </p>
          </div>
        </div>
      </div>

      {/* Grid of Sections: Recent Transactions & (Upcoming + Recoveries) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols): Recent Transactions */}
        <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Recent Transactions</h3>
                <p className="text-xs text-slate-400">
                  {dateFilter.mode === 'all'
                    ? 'Combined activity across all cash flows'
                    : `Activity for ${shortPeriodLabel}`}
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs overflow-x-auto">
                {(['All', 'Expense', 'Income', 'Lending', 'Borrowing'] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setTxFilter(filter)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      txFilter === filter
                        ? 'bg-white text-slate-800 shadow-2xs font-semibold'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            {/* Transactions List */}
            <div className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No transactions recorded for {shortPeriodLabel} in this category.
                </div>
              ) : (
                filteredTransactions.map((tx) => {
                  const isPositive = tx.type === 'Income';
                  return (
                    <div
                      key={tx.id}
                      className="py-3 flex items-center justify-between hover:bg-slate-50/80 rounded-lg px-2 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            tx.type === 'Income'
                              ? 'bg-emerald-50 text-emerald-600'
                              : tx.type === 'Expense'
                              ? 'bg-red-50 text-red-600'
                              : tx.type === 'Lending'
                              ? 'bg-indigo-50 text-indigo-600'
                              : 'bg-purple-50 text-purple-600'
                          }`}
                        >
                          {tx.type === 'Income' ? (
                            <TrendingUp className="w-4 h-4" />
                          ) : tx.type === 'Expense' ? (
                            <TrendingDown className="w-4 h-4" />
                          ) : tx.type === 'Lending' ? (
                            <HandCoins className="w-4 h-4" />
                          ) : (
                            <Landmark className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {tx.title}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                            <span>{formatDate(tx.date)}</span>
                            <span>&bull;</span>
                            <span className="truncate">{tx.category || tx.type}</span>
                            <span>&bull;</span>
                            <span className="truncate">{tx.account}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-3">
                        <p
                          className={`text-xs font-bold ${
                            isPositive ? 'text-emerald-600' : 'text-slate-800'
                          }`}
                        >
                          {isPositive ? '+' : '-'}{formatINR(tx.amount)}
                        </p>
                        <span className="text-[10px] text-slate-400 uppercase font-medium">
                          {tx.mode}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Showing recent {filteredTransactions.length} records</span>
            <button
              onClick={() => onNavigateTab('expenses')}
              className="text-blue-600 font-semibold hover:text-blue-800 flex items-center gap-1 cursor-pointer"
            >
              All Expenses &rarr;
            </button>
          </div>
        </div>

        {/* Right Column (5 cols): Upcoming Payments & Pending Recoveries */}
        <div className="lg:col-span-5 space-y-6">
          {/* Upcoming Payments */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-800">Upcoming Payments &amp; EMIs</h3>
              </div>
              <button
                onClick={() => onNavigateTab('recurring')}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="space-y-3">
              {upcomingPaymentsList.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">No active upcoming payments</p>
              ) : (
                upcomingPaymentsList.map((item) => {
                  const { days, isOverdue } = getDaysDiff(item.nextDueDate);
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg border border-slate-100 bg-slate-50/60 flex items-center justify-between hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-semibold text-slate-800 truncate">{item.title}</p>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span>{formatDate(item.nextDueDate)}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                              isOverdue
                                ? 'bg-red-100 text-red-700'
                                : days <= 2
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {isOverdue ? `Overdue by ${days}d` : days === 0 ? 'Due Today' : `In ${days} days`}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex items-center gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">{formatINR(item.amount)}</p>
                          <p className="text-[10px] text-slate-400 capitalize">{item.frequency}</p>
                        </div>
                        <button
                          onClick={() => markRecurringPaid(item.id)}
                          title="Pay now & mark paid"
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Pending Money Recovery */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-800">Pending Money Recovery</h3>
              </div>
              <button
                onClick={() => onNavigateTab('lending')}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
              >
                View Details
              </button>
            </div>

            <div className="space-y-3">
              {pendingRecoveriesList.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">No outstanding money to collect</p>
              ) : (
                pendingRecoveriesList.map((item) => {
                  const { days, isOverdue } = getDaysDiff(item.expectedReturnDate);
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg border border-slate-100 bg-slate-50/60 flex items-center justify-between hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {item.personName}
                          </p>
                          {isOverdue && (
                            <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.2 rounded-full font-bold">
                              Overdue
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Given {formatINR(item.amountGiven)} &bull; Rec: {formatINR(item.received)}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          Due: {formatDate(item.expectedReturnDate)} ({isOverdue ? `${days}d ago` : `in ${days}d`})
                        </p>
                      </div>

                      <div className="text-right shrink-0 flex items-center gap-2">
                        <div>
                          <p className="text-xs font-bold text-amber-600">{formatINR(item.remaining)}</p>
                          <span className="text-[10px] text-slate-400">remaining</span>
                        </div>
                        <button
                          onClick={() => onOpenRecoveryModal(item.id)}
                          className="px-2 py-1 text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                        >
                          Return <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
