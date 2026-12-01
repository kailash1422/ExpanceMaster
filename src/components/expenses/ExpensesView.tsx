import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  SlidersHorizontal,
  FileSpreadsheet,
  FileText,
  Trash2,
  Edit2,
  Calendar,
  Layers,
  Paperclip,
  Tag,
  ArrowUpDown,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { Expense } from '../../types';
import { formatINR, formatDate, parseDateToISO } from '../../utils/formatters';
import { exportExpensesToExcel, exportExpensesToPDF } from '../../utils/exportUtils';
import { ExpenseModal } from './ExpenseModal';
import { CategoryModal } from './CategoryModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { CategoryIcon } from '../common/CategoryIcon';

export const ExpensesView: React.FC = () => {
  const { expenses, categories, accounts, deleteExpense } = useFinancial();

  // Search & Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSubcategory, setSelectedSubcategory] = useState('All');
  const [selectedPaymentMode, setSelectedPaymentMode] = useState('All');
  const [selectedAccount, setSelectedAccount] = useState('All');
  const [dateFilter, setDateFilter] = useState<'All' | 'Today' | 'ThisMonth' | 'Custom'>('ThisMonth');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Modal States
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState<Expense | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Delete Confirm State
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Selected Category's subcategories for filter
  const currentCategoryObj = categories.find((c) => c.name === selectedCategory);
  const availableSubcategories = currentCategoryObj?.subcategories || [];

  // Filtered Expenses
  const filteredExpenses = useMemo(() => {
    const todayStr = parseDateToISO();
    const currentMonthPrefix = todayStr.substring(0, 7); // e.g. 2026-11

    return expenses
      .filter((exp) => {
        // Search term
        if (searchTerm) {
          const term = searchTerm.toLowerCase();
          const matchTitle = exp.title.toLowerCase().includes(term);
          const matchMerchant = exp.merchant?.toLowerCase().includes(term);
          const matchNotes = exp.description?.toLowerCase().includes(term);
          const matchTags = exp.tags.some((t) => t.toLowerCase().includes(term));
          const matchId = exp.id.toLowerCase().includes(term);
          if (!matchTitle && !matchMerchant && !matchNotes && !matchTags && !matchId) {
            return false;
          }
        }

        // Category
        if (selectedCategory !== 'All' && exp.category !== selectedCategory) {
          return false;
        }

        // Subcategory
        if (selectedSubcategory !== 'All' && exp.subcategory !== selectedSubcategory) {
          return false;
        }

        // Payment Mode
        if (selectedPaymentMode !== 'All' && exp.paymentMode !== selectedPaymentMode) {
          return false;
        }

        // Account
        if (selectedAccount !== 'All' && exp.paidFromAccount !== selectedAccount) {
          return false;
        }

        // Date Filter
        if (dateFilter === 'Today') {
          if (exp.date !== todayStr) return false;
        } else if (dateFilter === 'ThisMonth') {
          if (!exp.date.startsWith(currentMonthPrefix)) return false;
        } else if (dateFilter === 'Custom') {
          if (customStartDate && exp.date < customStartDate) return false;
          if (customEndDate && exp.date > customEndDate) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
      });
  }, [
    expenses,
    searchTerm,
    selectedCategory,
    selectedSubcategory,
    selectedPaymentMode,
    selectedAccount,
    dateFilter,
    customStartDate,
    customEndDate,
    sortOrder,
  ]);

  // Statistics for Current Filtered Set
  const stats = useMemo(() => {
    const totalAmount = filteredExpenses.reduce((sum, item) => sum + item.amount, 0);
    const count = filteredExpenses.length;
    const highest = count > 0 ? Math.max(...filteredExpenses.map((e) => e.amount)) : 0;
    const average = count > 0 ? Math.round(totalAmount / count) : 0;

    return { totalAmount, count, highest, average };
  }, [filteredExpenses]);

  // Handlers
  const handleOpenAddModal = () => {
    setExpenseToEdit(null);
    setIsExpenseModalOpen(true);
  };

  const handleOpenEditModal = (expense: Expense) => {
    setExpenseToEdit(expense);
    setIsExpenseModalOpen(true);
  };

  const handleDelete = () => {
    if (deleteConfirmId) {
      deleteExpense(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Banner & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Daily Expense Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Log, categorize, filter, track receipts, and manage all everyday expenditures
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>Categories</span>
          </button>

          <button
            onClick={() => exportExpensesToExcel(filteredExpenses)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Excel</span>
          </button>

          <button
            onClick={() => exportExpensesToPDF(filteredExpenses)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-red-600" />
            <span>PDF</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs shadow-blue-500/20 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Filtered Summary Banner Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Filtered Total Spent</p>
          <p className="text-lg sm:text-xl font-bold text-red-600 mt-1">
            {formatINR(stats.totalAmount)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{stats.count} transactions</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Average / Transaction</p>
          <p className="text-lg sm:text-xl font-bold text-slate-800 mt-1">
            {formatINR(stats.average)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Per record avg</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Highest Expense</p>
          <p className="text-lg sm:text-xl font-bold text-slate-800 mt-1">
            {formatINR(stats.highest)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Single largest bill</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Active Filter Scope</p>
          <p className="text-lg sm:text-xl font-bold text-blue-600 mt-1">
            {dateFilter === 'ThisMonth' ? 'This Month' : dateFilter}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {selectedCategory === 'All' ? 'All Categories' : selectedCategory}
          </p>
        </div>
      </div>

      {/* Search and Filters Section */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Search box */}
          <div className="sm:col-span-4 relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by title, shop, tags, ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          {/* Date Filter selector */}
          <div className="sm:col-span-3 flex gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {(['ThisMonth', 'Today', 'All', 'Custom'] as const).map((mode) => (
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

          {/* Category Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setSelectedSubcategory('All');
              }}
              className="w-full text-xs sm:text-sm px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort order toggle */}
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

        {/* Secondary filters row (Subcategory, Payment Mode, Account, Custom Dates) */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
          {/* Subcategory */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Subcategory</label>
            <select
              value={selectedSubcategory}
              onChange={(e) => setSelectedSubcategory(e.target.value)}
              disabled={selectedCategory === 'All'}
              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="All">All Subcategories</option>
              {availableSubcategories.map((sub, i) => (
                <option key={i} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {/* Payment Mode */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Payment Mode</label>
            <select
              value={selectedPaymentMode}
              onChange={(e) => setSelectedPaymentMode(e.target.value)}
              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none"
            >
              <option value="All">All Modes</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Credit Card">Credit Card</option>
              <option value="Debit Card">Debit Card</option>
              <option value="Net Banking">Net Banking</option>
            </select>
          </div>

          {/* Account */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Paid From</label>
            <select
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none"
            >
              <option value="All">All Accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {/* Custom Date Range if active */}
          {dateFilter === 'Custom' ? (
            <div className="flex items-center gap-1">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">From</label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full px-1.5 py-1 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">To</label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full px-1.5 py-1 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          ) : (
            <div className="flex items-end">
              <button
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory('All');
                  setSelectedSubcategory('All');
                  setSelectedPaymentMode('All');
                  setSelectedAccount('All');
                  setDateFilter('ThisMonth');
                }}
                className="text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer pb-1.5"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expenses List & Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            Recorded Expenses ({filteredExpenses.length})
          </h3>
          <span className="text-xs text-slate-400">Currency: INR (₹)</span>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            No expenses found matching the current search &amp; filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Date &amp; ID</th>
                  <th className="py-3 px-4">Expense Details</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Account &amp; Mode</th>
                  <th className="py-3 px-4 text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Date & ID */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-semibold text-slate-800">{formatDate(exp.date)}</p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">{exp.id}</p>
                    </td>

                    {/* Details */}
                    <td className="py-3.5 px-4 min-w-[200px]">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-800 text-xs">{exp.title}</p>
                        {exp.attachment && (
                          <span
                            title="Receipt attached"
                            className="text-blue-500 hover:text-blue-700 cursor-pointer"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      {exp.merchant && (
                        <p className="text-[11px] text-slate-500 mt-0.5">Shop: {exp.merchant}</p>
                      )}
                      {exp.description && (
                        <p className="text-[10px] text-slate-400 italic line-clamp-1">
                          {exp.description}
                        </p>
                      )}
                      {exp.tags && exp.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {exp.tags.map((t, idx) => (
                            <span
                              key={idx}
                              className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>

                    {/* Category */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center text-slate-600">
                          <CategoryIcon name={exp.category} className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{exp.category}</p>
                          {exp.subcategory && (
                            <p className="text-[10px] text-slate-400">{exp.subcategory}</p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Account & Mode */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-800">{exp.paidFromAccount}</p>
                      <span className="inline-block mt-0.5 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-600">
                        {exp.paymentMode}
                      </span>
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <p className="text-sm font-bold text-red-600">{formatINR(exp.amount)}</p>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditModal(exp)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(exp.id)}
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

      {/* Expense Modal (Add / Edit) */}
      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        expenseToEdit={expenseToEdit}
      />

      {/* Category Manager Modal */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Expense Record"
        message="Are you sure you want to delete this expense record? The amount will be refunded to your selected account balance."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};
