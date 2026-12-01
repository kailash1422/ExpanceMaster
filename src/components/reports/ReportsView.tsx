import React, { useState, useMemo } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Printer,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  Percent,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import { formatINR, formatDate } from '../../utils/formatters';
import { exportFinancialSummaryExcel } from '../../utils/exportUtils';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

export const ReportsView: React.FC = () => {
  const { incomes, expenses, lendings, borrowings, recurring, summary } = useFinancial();

  const [period, setPeriod] = useState<'month' | 'quarter' | 'year'>('month');

  // Excel export
  const handleExportAll = () => {
    exportFinancialSummaryExcel(incomes, expenses, lendings, borrowings, recurring);
  };

  const handlePrint = () => {
    window.print();
  };

  // Category breakdown table
  const categoryReport = useMemo(() => {
    const map: { [cat: string]: { total: number; count: number } } = {};
    expenses.forEach((e) => {
      if (!map[e.category]) {
        map[e.category] = { total: 0, count: 0 };
      }
      map[e.category].total += e.amount;
      map[e.category].count += 1;
    });

    const totalExp = expenses.reduce((s, e) => s + e.amount, 0);

    return Object.entries(map)
      .map(([name, data]) => ({
        name,
        total: data.total,
        count: data.count,
        percent: totalExp > 0 ? ((data.total / totalExp) * 100).toFixed(1) : '0',
      }))
      .sort((a, b) => b.total - a.total);
  }, [expenses]);

  // Financial Health Metrics
  const healthScore = useMemo(() => {
    let score = 100;
    // Factor 1: Savings rate
    if (summary.savingsRate < 20) score -= 25;
    else if (summary.savingsRate < 35) score -= 10;

    // Factor 2: Debt-to-income
    const totalDebt = summary.pendingPayables;
    if (summary.totalIncome > 0 && totalDebt / summary.totalIncome > 0.5) {
      score -= 20;
    }

    // Factor 3: Liquidity buffer
    if (summary.availableBalance < summary.totalExpenses) {
      score -= 20;
    }

    return Math.max(30, Math.min(98, score));
  }, [summary]);

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            Financial Reports &amp; Health Monitoring
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit cash inflows, expenditures, lending recoveries, debt status and financial sustainability
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Period selector */}
          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1 text-xs">
            <button
              onClick={() => setPeriod('month')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                period === 'month'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setPeriod('quarter')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                period === 'quarter'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quarterly
            </button>
            <button
              onClick={() => setPeriod('year')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                period === 'year'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Yearly
            </button>
          </div>

          <button
            onClick={handleExportAll}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-2xs cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Excel Export</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-2xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-blue-600" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Financial Health Scorecard */}
      <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
                Financial Health Scorecard
              </h3>
            </div>
            <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
              Based on your monthly savings rate of {summary.savingsRate.toFixed(1)}%, liquidity
              reserve of {formatINR(summary.availableBalance)}, and net receivables versus debt
              obligations.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100 shrink-0">
            <div className="text-center">
              <span className="text-3xl font-extrabold text-blue-600">{healthScore}</span>
              <span className="text-xs text-slate-400 block font-semibold">out of 100</span>
            </div>
            <div className="border-l border-slate-200 pl-4 text-xs">
              <p className="font-bold text-slate-800">
                {healthScore >= 80 ? 'Excellent Health' : healthScore >= 60 ? 'Stable' : 'Needs Care'}
              </p>
              <p className="text-[11px] text-slate-500">
                Savings: {summary.savingsRate.toFixed(0)}% &bull; Net Balance: {formatINR(summary.availableBalance)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Cash Flow Statement Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            Net Cash Flow Statement ({period.toUpperCase()})
          </h3>
          <span className="text-xs text-slate-400">All amounts in INR (₹)</span>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-100">
              <p className="text-xs font-semibold text-emerald-700">Total Inflows (Income)</p>
              <p className="text-xl font-bold text-emerald-700 mt-1">
                +{formatINR(summary.totalIncome)}
              </p>
              <p className="text-[11px] text-emerald-600/80 mt-0.5">Salary &amp; receipts</p>
            </div>

            <div className="p-4 rounded-lg bg-red-50/70 border border-red-100">
              <p className="text-xs font-semibold text-red-700">Total Outflows (Expenses)</p>
              <p className="text-xl font-bold text-red-700 mt-1">
                -{formatINR(summary.totalExpenses)}
              </p>
              <p className="text-[11px] text-red-600/80 mt-0.5">Everyday expenditures</p>
            </div>

            <div className="p-4 rounded-lg bg-blue-50/70 border border-blue-100">
              <p className="text-xs font-semibold text-blue-700">Net Retained Cash Flow</p>
              <p className="text-xl font-bold text-blue-700 mt-1">
                {formatINR(summary.netCashFlow)}
              </p>
              <p className="text-[11px] text-blue-600/80 mt-0.5">
                Savings Rate: {summary.savingsRate.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Capital Lendings & Borrowings Net Position */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Money Lending (Receivables)
                </span>
                <span className="text-xs font-bold text-indigo-700">
                  {formatINR(summary.pendingReceivables)} Due
                </span>
              </div>
              <div className="space-y-1 text-xs text-slate-600">
                <p className="flex justify-between">
                  <span>Total Capital Given Out:</span>
                  <strong className="text-slate-800">{formatINR(summary.totalMoneyGiven)}</strong>
                </p>
                <p className="flex justify-between">
                  <span>Recoveries Received Back:</span>
                  <strong className="text-emerald-600">
                    {formatINR(summary.totalMoneyReceivedBack)}
                  </strong>
                </p>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Money Borrowed (Payables)
                </span>
                <span className="text-xs font-bold text-rose-700">
                  {formatINR(summary.pendingPayables)} Debt
                </span>
              </div>
              <div className="space-y-1 text-xs text-slate-600">
                <p className="flex justify-between">
                  <span>Total Borrowed:</span>
                  <strong className="text-slate-800">{formatINR(summary.totalMoneyBorrowed)}</strong>
                </p>
                <p className="flex justify-between">
                  <span>Repayments Cleared:</span>
                  <strong className="text-emerald-600">
                    {formatINR(summary.totalMoneyRepaid)}
                  </strong>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Category Breakdown Audit Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            Category-wise Spending Breakdown
          </h3>
          <span className="text-xs text-slate-400">Ranked by highest expenditure</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Category Name</th>
                <th className="py-3 px-4">Transactions</th>
                <th className="py-3 px-4 text-right">% of Total Budget</th>
                <th className="py-3 px-4 text-right">Total Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categoryReport.map((cat, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{cat.name}</td>
                  <td className="py-3 px-4">{cat.count} records</td>
                  <td className="py-3 px-4 text-right">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 font-semibold text-slate-700">
                      {cat.percent}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-slate-900">
                    {formatINR(cat.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
