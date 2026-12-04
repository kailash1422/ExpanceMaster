import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
  Legend,
} from 'recharts';
import { useFinancial } from '../../context/FinancialContext';
import type { DashboardDateFilter } from '../../types';
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonthISO,
  getDashboardPeriodLabel,
  isDateInDashboardPeriod,
  shiftMonth,
} from '../../utils/formatters';

const CHART_COLORS = [
  '#2563EB', // Primary Blue
  '#16A34A', // Green
  '#F59E0B', // Amber
  '#DC2626', // Red
  '#8B5CF6', // Purple
  '#06B6D4', // Cyan
  '#EC4899', // Pink
  '#64748B', // Slate
  '#10B981', // Emerald
  '#F97316', // Orange
];

interface DashboardChartsProps {
  dateFilter?: DashboardDateFilter;
}

const DEFAULT_ALL_TIME_FILTER: DashboardDateFilter = {
  mode: 'all',
  selectedMonth: getCurrentMonthISO(),
  startDate: '',
  endDate: '',
};

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  dateFilter = DEFAULT_ALL_TIME_FILTER,
}) => {
  const { expenses, incomes, lendings, borrowings, recurring } = useFinancial();
  const shortPeriodLabel = getDashboardPeriodLabel(dateFilter, true);

  // 1. Monthly Income vs Expense Data (6 Months ending on selected month)
  const monthlyComparisonData = useMemo(() => {
    const anchorMonth =
      dateFilter.mode === 'month' && dateFilter.selectedMonth
        ? dateFilter.selectedMonth
        : dateFilter.mode === 'custom' && dateFilter.endDate
        ? dateFilter.endDate.slice(0, 7)
        : getCurrentMonthISO();

    const monthsList = Array.from({ length: 6 }, (_, i) => shiftMonth(anchorMonth, i - 5));
    const incomeByMonth: Record<string, number> = {};
    const expenseByMonth: Record<string, number> = {};

    incomes.forEach((inc) => {
      const ym = inc.date.slice(0, 7);
      incomeByMonth[ym] = (incomeByMonth[ym] || 0) + inc.amount;
    });

    expenses.forEach((exp) => {
      const ym = exp.date.slice(0, 7);
      expenseByMonth[ym] = (expenseByMonth[ym] || 0) + exp.amount;
    });

    return monthsList.map((ym) => ({
      month: formatMonthLabel(ym, true),
      income: incomeByMonth[ym] || 0,
      expense: expenseByMonth[ym] || 0,
    }));
  }, [incomes, expenses, dateFilter]);

  // 2. Expense Category Breakdown (Filtered by selected period)
  const categoryBreakdownData = useMemo(() => {
    const map: { [cat: string]: number } = {};
    expenses
      .filter((e) => isDateInDashboardPeriod(e.date, dateFilter))
      .forEach((e) => {
        map[e.category] = (map[e.category] || 0) + e.amount;
      });

    const entries = Object.entries(map).map(([name, value]) => ({ name, value }));
    entries.sort((a, b) => b.value - a.value);

    // Group smaller into Other if more than 5
    if (entries.length > 5) {
      const top5 = entries.slice(0, 5);
      const otherValue = entries.slice(5).reduce((sum, item) => sum + item.value, 0);
      top5.push({ name: 'Others', value: otherValue });
      return top5;
    }
    return entries;
  }, [expenses, dateFilter]);

  // 3. Monthly Savings Trend (Savings = Income - Expenses)
  const savingsTrendData = useMemo(() => {
    return monthlyComparisonData.map((item) => ({
      month: item.month,
      savings: Math.max(0, item.income - item.expense),
    }));
  }, [monthlyComparisonData]);

  // 4. Money Lending vs Recovery Comparison (Person-wise)
  const lendingVsRecoveryData = useMemo(() => {
    return lendings.map((l) => {
      const recovered = l.recoveries.reduce((sum, r) => sum + r.amountReceived, 0);
      return {
        name: l.personName.split(' ')[0], // First name
        Given: l.amountGiven,
        Recovered: recovered,
        Remaining: l.amountGiven - recovered,
      };
    });
  }, [lendings]);

  // 5. Recurring Payments Overview (By Type)
  const recurringOverviewData = useMemo(() => {
    const map: { [type: string]: number } = {};
    recurring.forEach((r) => {
      if (r.status === 'Active') {
        map[r.type] = (map[r.type] || 0) + r.amount;
      }
    });
    return Object.entries(map).map(([type, amount]) => ({
      type,
      amount,
    }));
  }, [recurring]);

  // 6. Payment Status Distribution (Combines Recurring, Lending recoveries, Borrowing repayments)
  const paymentStatusData = useMemo(() => {
    let completed = 0;
    let pending = 0;
    let overdue = 0;

    // From lending
    lendings.forEach((l) => {
      if (l.status === 'Fully Received') completed += 1;
      else if (l.status === 'Overdue') overdue += 1;
      else pending += 1;
    });

    // From borrowing
    borrowings.forEach((b) => {
      if (b.status === 'Fully Repaid') completed += 1;
      else if (b.status === 'Overdue') overdue += 1;
      else pending += 1;
    });

    // From recurring
    recurring.forEach((r) => {
      if (r.status === 'Completed') completed += 1;
      else pending += 1;
    });

    return [
      { name: 'Completed / Paid', value: completed, color: '#16A34A' },
      { name: 'Pending / Due Soon', value: pending, color: '#F59E0B' },
      { name: 'Overdue / Attention', value: overdue, color: '#DC2626' },
    ];
  }, [lendings, borrowings, recurring]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
      {/* 1. Monthly Income vs Expense */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Income vs Expense</h3>
            <p className="text-xs text-slate-400">Monthly trend &amp; cash flows</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full">
            6 Months
          </span>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyComparisonData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickFormatter={(val) => `₹${val / 1000}k`}
              />
              <Tooltip
                formatter={(val) => [formatINR(Number(val)), '']}
                contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Bar dataKey="income" name="Income" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" name="Expense" fill="#DC2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Expense Category Breakdown */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Category Breakdown</h3>
            <p className="text-xs text-slate-400">Where money is spent</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full">
            {dateFilter.mode === 'all' ? 'Proportion' : shortPeriodLabel}
          </span>
        </div>
        <div className="h-64">
          {categoryBreakdownData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No expense records for {shortPeriodLabel}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryBreakdownData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {categoryBreakdownData.map((_, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CHART_COLORS[index % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val) => [formatINR(Number(val)), 'Amount']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  layout="horizontal"
                  verticalAlign="bottom"
                  align="center"
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 3. Monthly Savings Trend */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Monthly Savings Trend</h3>
            <p className="text-xs text-slate-400">Net retained wealth</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full">
            Growth
          </span>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={savingsTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="savingsColor" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickFormatter={(val) => `₹${val / 1000}k`}
              />
              <Tooltip
                formatter={(val) => [formatINR(Number(val)), 'Net Savings']}
                contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
              />
              <Area
                type="monotone"
                dataKey="savings"
                stroke="#2563EB"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#savingsColor)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4. Money Lending vs Recovery */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Lending vs Recovery</h3>
            <p className="text-xs text-slate-400">Person-wise loan recovery progress</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full">
            Receivables
          </span>
        </div>
        <div className="h-64">
          {lendingVsRecoveryData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No lending records yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lendingVsRecoveryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(val) => `₹${val / 1000}k`}
                />
                <Tooltip
                  formatter={(val) => [formatINR(Number(val)), '']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="Given" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Recovered" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 5. Recurring Payment Overview */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Recurring Commitments</h3>
            <p className="text-xs text-slate-400">Monthly breakdown by obligation type</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full">
            Commitments
          </span>
        </div>
        <div className="h-64">
          {recurringOverviewData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No active recurring obligations
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recurringOverviewData} layout="vertical" margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F1F5F9" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: '#64748B' }}
                  tickFormatter={(val) => `₹${val / 1000}k`}
                />
                <YAxis dataKey="type" type="category" tick={{ fontSize: 11, fill: '#475569' }} width={80} />
                <Tooltip
                  formatter={(val) => [formatINR(Number(val)), 'Monthly Total']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Bar dataKey="amount" fill="#F59E0B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 6. Payment Status Distribution */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Payment Status</h3>
            <p className="text-xs text-slate-400">Health of commitments &amp; dues</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-purple-50 text-purple-700 rounded-full">
            Overall
          </span>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={paymentStatusData}
                cx="50%"
                cy="50%"
                outerRadius={75}
                paddingAngle={4}
                dataKey="value"
              >
                {paymentStatusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(val) => [`${val} items`, 'Count']}
                contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
              />
              <Legend
                wrapperStyle={{ fontSize: '11px' }}
                layout="horizontal"
                verticalAlign="bottom"
                align="center"
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
