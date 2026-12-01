import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  FileSpreadsheet,
  Trash2,
  Edit2,
  Calendar,
  Briefcase,
  TrendingUp,
  CreditCard,
  Paperclip,
  ArrowUpDown,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { Income, IncomeSource } from '../../types';
import { formatINR, formatDate, parseDateToISO } from '../../utils/formatters';
import { IncomeModal } from './IncomeModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import * as XLSX from 'xlsx';

export const IncomeView: React.FC = () => {
  const { incomes, accounts, deleteIncome } = useFinancial();

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSource, setSelectedSource] = useState('All');
  const [selectedAccount, setSelectedAccount] = useState('All');
  const [dateFilter, setDateFilter] = useState<'All' | 'Today' | 'ThisMonth'>('ThisMonth');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [incomeToEdit, setIncomeToEdit] = useState<Income | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Filtered data
  const filteredIncomes = useMemo(() => {
    const todayStr = parseDateToISO();
    const currentMonth = todayStr.substring(0, 7);

    return incomes
      .filter((inc) => {
        if (searchTerm) {
          const term = searchTerm.toLowerCase();
          const matchTitle = inc.title.toLowerCase().includes(term);
          const matchDesc = inc.description?.toLowerCase().includes(term);
          const matchId = inc.id.toLowerCase().includes(term);
          if (!matchTitle && !matchDesc && !matchId) return false;
        }

        if (selectedSource !== 'All' && inc.source !== selectedSource) {
          return false;
        }

        if (selectedAccount !== 'All' && inc.receivedInAccount !== selectedAccount) {
          return false;
        }

        if (dateFilter === 'Today' && inc.date !== todayStr) {
          return false;
        }
        if (dateFilter === 'ThisMonth' && !inc.date.startsWith(currentMonth)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
      });
  }, [incomes, searchTerm, selectedSource, selectedAccount, dateFilter, sortOrder]);

  // Statistics
  const stats = useMemo(() => {
    const total = filteredIncomes.reduce((s, i) => s + i.amount, 0);
    const count = filteredIncomes.length;
    // Source analysis
    const sourceMap: { [key: string]: number } = {};
    filteredIncomes.forEach((i) => {
      sourceMap[i.source] = (sourceMap[i.source] || 0) + i.amount;
    });
    let topSource = 'None';
    let topSourceAmount = 0;
    Object.entries(sourceMap).forEach(([src, amt]) => {
      if (amt > topSourceAmount) {
        topSourceAmount = amt;
        topSource = src;
      }
    });

    return { total, count, topSource, topSourceAmount };
  }, [filteredIncomes]);

  const handleExportExcel = () => {
    const data = filteredIncomes.map((inc, index) => ({
      'Sl. No': index + 1,
      'Income ID': inc.id,
      'Date': formatDate(inc.date),
      'Source': inc.source,
      'Title': inc.title,
      'Amount (INR)': inc.amount,
      'Received In Account': inc.receivedInAccount,
      'Payment Mode': inc.paymentMode,
      'Notes': inc.description || '-',
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Income');
    XLSX.writeFile(wb, 'Income_Report.xlsx');
  };

  const handleDelete = () => {
    if (deleteConfirmId) {
      deleteIncome(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Income Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track salaries, client freelancing, business returns, investments and gifts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export Excel</span>
          </button>

          <button
            onClick={() => {
              setIncomeToEdit(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors shadow-xs shadow-emerald-500/20 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Income</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Income (Inflow)</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatINR(stats.total)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">{stats.count} credit transactions</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Primary Inflow Stream</p>
          <p className="text-xl font-bold text-slate-800 mt-1 truncate">{stats.topSource}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">{formatINR(stats.topSourceAmount)} total</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Active View Range</p>
          <p className="text-xl font-bold text-blue-600 mt-1 capitalize">{dateFilter}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {selectedSource === 'All' ? 'All Sources' : selectedSource}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by title, description or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
          </div>

          <div className="sm:col-span-3 flex gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {(['ThisMonth', 'Today', 'All'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setDateFilter(mode)}
                className={`flex-1 py-1 rounded-md font-medium transition-colors cursor-pointer text-center ${
                  dateFilter === mode
                    ? 'bg-white text-slate-800 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {mode === 'ThisMonth' ? 'Month' : mode}
              </button>
            ))}
          </div>

          <div className="sm:col-span-2">
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="w-full text-xs sm:text-sm px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none"
            >
              <option value="All">All Sources</option>
              <option value="Monthly Salary">Monthly Salary</option>
              <option value="Freelancing">Freelancing</option>
              <option value="Business Income">Business Income</option>
              <option value="Interest Income">Interest Income</option>
              <option value="Investment Returns">Investment Returns</option>
              <option value="Gift Received">Gift Received</option>
              <option value="Refund">Refund</option>
              <option value="Other Income">Other Income</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 border border-slate-300 rounded-lg bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{sortOrder === 'desc' ? 'Newest' : 'Oldest'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Income Records Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            Recorded Incomes ({filteredIncomes.length})
          </h3>
          <span className="text-xs text-slate-400">Currency: INR (₹)</span>
        </div>

        {filteredIncomes.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            No income entries found matching the filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Date &amp; ID</th>
                  <th className="py-3 px-4">Income Title</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Credited Account</th>
                  <th className="py-3 px-4 text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIncomes.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-semibold text-slate-800">{formatDate(inc.date)}</p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">{inc.id}</p>
                    </td>

                    <td className="py-3.5 px-4 min-w-[200px]">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-800 text-xs">{inc.title}</p>
                        {inc.attachment && (
                          <span title="Payslip/Attachment" className="text-emerald-600">
                            <Paperclip className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      {inc.description && (
                        <p className="text-[11px] text-slate-500 mt-0.5 italic">
                          {inc.description}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                        <Briefcase className="w-3 h-3" />
                        {inc.source}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-800">{inc.receivedInAccount}</p>
                      <span className="text-[10px] text-slate-400">{inc.paymentMode}</span>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <p className="text-sm font-bold text-emerald-600">+{formatINR(inc.amount)}</p>
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => {
                            setIncomeToEdit(inc);
                            setIsModalOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(inc.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <IncomeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        incomeToEdit={incomeToEdit}
      />

      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Income Record"
        message="Are you sure you want to delete this income entry? The amount will be deducted from your account balance."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};
