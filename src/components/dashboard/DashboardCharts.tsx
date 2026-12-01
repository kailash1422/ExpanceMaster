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
import { formatINR } from '../../utils/formatters';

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

export const DashboardCharts: React.FC = () => {
  const { expenses, incomes, lendings, borrowings, recurring } = useFinancial();

  // 1. Monthly Income vs Expense Data (Last 6 Months)
  const monthlyComparisonData = useMemo(() => {
    // Generate months map
    const monthsMap: { [key: string]: { month: string; income: number; expense: number } } = {};
    const monthsOrder = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];

    // Provide baseline data plus real totals
    monthsOrder.forEach((m) => {
      monthsMap[m] = { month: m, income: 0, expense: 0 };
    });

    // Seed mock baseline for previous months to show rich trends
    monthsMap['Jun'] = { month: 'Jun', income: 115000, expense: 48000 };
    monthsMap['Jul'] = { month: 'Jul', income: 120000, expense: 52000 };
    monthsMap['Aug'] = { month: 'Aug', income: 125000, expense: 54000 };
    monthsMap['Sep'] = { month: 'Sep', income: 130000, expense: 61000 };
    monthsMap['Oct'] = { month: 'Oct', income: 140000, expense: 58000 };

    // Nov dynamically computed
    const novIncome = incomes.reduce((sum, inc) => sum + inc.amount, 0);
    const novExpense = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    monthsMap['Nov'] = {
      month: 'Nov (Current)',
      income: novIncome,
      expense: novExpense,
    };

    return Object.values(monthsMap);
  }, [incomes, expenses]);

  // 2. Expense Category Breakdown (Top categories)
  const categoryBreakdownData = useMemo(() => {
    const map: { [cat: string]: number } = {};
    expenses.forEach((e) => {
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
  }, [expenses]);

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
            Proportion
          </span>
        </div>
        <div className="h-64">
          {categoryBreakdownData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No expense records yet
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
