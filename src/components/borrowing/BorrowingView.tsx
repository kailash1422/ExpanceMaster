import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Landmark,
  ArrowUpRight,
  Phone,
  Trash2,
  Edit2,
  FileSpreadsheet,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { BorrowingRecord } from '../../types';
import { formatINR, formatDate, getDaysDiff } from '../../utils/formatters';
import { BorrowingModal } from './BorrowingModal';
import { RepaymentModal } from './RepaymentModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import * as XLSX from 'xlsx';

export const BorrowingView: React.FC = () => {
  const { borrowings, deleteBorrowing, deleteRepayment } = useFinancial();

  const [activeTab, setActiveTab] = useState<'records' | 'lenderWise'>('records');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modals
  const [isBorrowingModalOpen, setIsBorrowingModalOpen] = useState(false);
  const [borrowingToEdit, setBorrowingToEdit] = useState<BorrowingRecord | null>(null);
  const [activeRepaymentBorrowingId, setActiveRepaymentBorrowingId] = useState<string | null>(null);
  const [expandedLoanId, setExpandedLoanId] = useState<string | null>(null);

  // Delete Confirm
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Filtered borrowings
  const filteredBorrowings = useMemo(() => {
    return borrowings.filter((b) => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchName = b.lenderName.toLowerCase().includes(term);
        const matchMobile = b.mobileNumber.toLowerCase().includes(term);
        const matchPurpose = b.purpose.toLowerCase().includes(term);
        const matchId = b.id.toLowerCase().includes(term);
        if (!matchName && !matchMobile && !matchPurpose && !matchId) return false;
      }

      if (statusFilter !== 'All') {
        if (statusFilter === 'Overdue') {
          const { isOverdue } = getDaysDiff(b.expectedRepaymentDate);
          const remaining = b.amountBorrowed - b.repayments.reduce((s, r) => s + r.amountPaid, 0);
          return isOverdue && remaining > 0;
        }
        if (b.status !== statusFilter) return false;
      }

      return true;
    });
  }, [borrowings, searchTerm, statusFilter]);

  // High-level metrics
  const metrics = useMemo(() => {
    const totalBorrowed = borrowings.reduce((sum, b) => sum + b.amountBorrowed, 0);
    const totalRepaid = borrowings.reduce(
      (sum, b) => sum + b.repayments.reduce((rSum, r) => rSum + r.amountPaid, 0),
      0
    );
    const outstanding = totalBorrowed - totalRepaid;
    const overdueCount = borrowings.filter((b) => {
      const remaining = b.amountBorrowed - b.repayments.reduce((s, r) => s + r.amountPaid, 0);
      return remaining > 0 && getDaysDiff(b.expectedRepaymentDate).isOverdue;
    }).length;

    return { totalBorrowed, totalRepaid, outstanding, overdueCount };
  }, [borrowings]);

  // Grouped by Lender
  const lenderWiseData = useMemo(() => {
    const map: {
      [key: string]: {
        lenderName: string;
        mobileNumber: string;
        totalBorrowed: number;
        totalRepaid: number;
        remainingAmount: number;
        transactionsCount: number;
        lastTransactionDate: string;
        nextExpectedRepaymentDate: string;
        records: BorrowingRecord[];
      };
    } = {};

    borrowings.forEach((b) => {
      const key = b.lenderName.trim().toLowerCase();
      const repSum = b.repayments.reduce((sum, r) => sum + r.amountPaid, 0);

      if (!map[key]) {
        map[key] = {
          lenderName: b.lenderName,
          mobileNumber: b.mobileNumber,
          totalBorrowed: 0,
          totalRepaid: 0,
          remainingAmount: 0,
          transactionsCount: 0,
          lastTransactionDate: b.borrowingDate,
          nextExpectedRepaymentDate: b.expectedRepaymentDate,
          records: [],
        };
      }

      map[key].totalBorrowed += b.amountBorrowed;
      map[key].totalRepaid += repSum;
      map[key].remainingAmount += b.amountBorrowed - repSum;
      map[key].transactionsCount += 1;
      map[key].records.push(b);

      if (b.borrowingDate > map[key].lastTransactionDate) {
        map[key].lastTransactionDate = b.borrowingDate;
      }
      if (b.expectedRepaymentDate < map[key].nextExpectedRepaymentDate) {
        map[key].nextExpectedRepaymentDate = b.expectedRepaymentDate;
      }
    });

    return Object.values(map);
  }, [borrowings]);

  const handleExportExcel = () => {
    const data = borrowings.map((b, index) => {
      const repaid = b.repayments.reduce((s, r) => s + r.amountPaid, 0);
      return {
        'Sl No': index + 1,
        'Borrowing ID': b.id,
        'Lender Name': b.lenderName,
        'Mobile': b.mobileNumber,
        'Amount Borrowed': b.amountBorrowed,
        'Total Repaid': repaid,
        'Remaining Balance': b.amountBorrowed - repaid,
        'Borrowing Date': formatDate(b.borrowingDate),
        'Expected Repayment': formatDate(b.expectedRepaymentDate),
        'Status': b.status,
        'Credited Account': b.receivedInAccount,
        'Purpose': b.purpose,
      };
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Borrowing & Payables');
    XLSX.writeFile(wb, 'Borrowing_and_Payables.xlsx');
  };

  const handleDelete = () => {
    if (deleteConfirmId) {
      deleteBorrowing(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            Money Taken (Borrowing &amp; Payables)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track loans taken from lenders, relatives or friends and schedule installment repayments
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-2xs cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export Excel</span>
          </button>

          <button
            onClick={() => {
              setBorrowingToEdit(null);
              setIsBorrowingModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-700 shadow-xs shadow-purple-500/20 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Money Taken</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Money Borrowed</p>
          <p className="text-xl font-bold text-purple-700 mt-1">
            {formatINR(metrics.totalBorrowed)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{borrowings.length} total loans</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Money Repaid</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatINR(metrics.totalRepaid)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Installments cleared</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Pending Payables</p>
          <p className="text-xl font-bold text-rose-600 mt-1">
            {formatINR(metrics.outstanding)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Remaining debt</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Overdue Repayments</p>
          <p
            className={`text-xl font-bold mt-1 ${
              metrics.overdueCount > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {metrics.overdueCount} Overdue
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Requires urgent payment</p>
        </div>
      </div>

      {/* View Switcher & Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            <button
              onClick={() => setActiveTab('records')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                activeTab === 'records'
                  ? 'bg-white text-slate-800 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Borrowing Records &amp; Repayments
            </button>
            <button
              onClick={() => setActiveTab('lenderWise')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                activeTab === 'lenderWise'
                  ? 'bg-white text-slate-800 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Lender-Wise Details
            </button>
          </div>

          <div className="relative sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search lender, mobile, purpose..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>
        </div>

        {activeTab === 'records' && (
          <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 overflow-x-auto text-xs">
            <span className="text-slate-400 font-medium pr-1">Status:</span>
            {['All', 'Pending', 'Partially Repaid', 'Fully Repaid', 'Overdue'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-purple-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* VIEW 1: All Records with Repayment Installments Drawer */}
      {activeTab === 'records' && (
        <div className="space-y-4">
          {filteredBorrowings.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center text-xs text-slate-400 border border-slate-200">
              <Landmark className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              No borrowing records found. Click "+ Record Money Taken" to add a new borrowing entry.
            </div>
          ) : (
            filteredBorrowings.map((borrow) => {
              const totalRep = borrow.repayments.reduce((s, r) => s + r.amountPaid, 0);
              const remaining = borrow.amountBorrowed - totalRep;
              const { days, isOverdue } = getDaysDiff(borrow.expectedRepaymentDate);
              const isExpanded = expandedLoanId === borrow.id;

              return (
                <div
                  key={borrow.id}
                  className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden transition-all"
                >
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-sm shrink-0">
                        {borrow.lenderName.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-800">{borrow.lenderName}</h3>
                          <span className="text-[10px] text-slate-400 font-mono">
                            ({borrow.id})
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              remaining <= 0
                                ? 'bg-emerald-100 text-emerald-700'
                                : isOverdue
                                ? 'bg-red-100 text-red-700'
                                : totalRep > 0
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {remaining <= 0
                              ? 'Fully Repaid'
                              : isOverdue
                              ? `Overdue (${days}d)`
                              : totalRep > 0
                              ? 'Partially Repaid'
                              : 'Pending'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-500 mt-0.5">{borrow.purpose}</p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-2">
                          {borrow.mobileNumber && (
                            <span className="flex items-center gap-1 text-slate-600">
                              <Phone className="w-3 h-3 text-slate-400" /> {borrow.mobileNumber}
                            </span>
                          )}
                          <span>&bull;</span>
                          <span>Borrowed: {formatDate(borrow.borrowingDate)}</span>
                          <span>&bull;</span>
                          <span
                            className={
                              isOverdue && remaining > 0 ? 'text-red-600 font-semibold' : ''
                            }
                          >
                            Repay by: {formatDate(borrow.expectedRepaymentDate)}
                          </span>
                          <span>&bull;</span>
                          <span>Account: {borrow.receivedInAccount}</span>
                        </div>
                      </div>
                    </div>

                    {/* Financial Figures & Actions */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                      <div className="text-left sm:text-right">
                        <div className="flex items-center sm:justify-end gap-3 text-xs">
                          <div>
                            <span className="text-slate-400 text-[10px] block">Borrowed</span>
                            <span className="font-bold text-slate-800">
                              {formatINR(borrow.amountBorrowed)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">Repaid</span>
                            <span className="font-bold text-emerald-600">
                              {formatINR(totalRep)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">Balance</span>
                            <span className="font-bold text-rose-600">
                              {formatINR(remaining)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {remaining > 0 && (
                          <button
                            onClick={() => setActiveRepaymentBorrowingId(borrow.id)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer shadow-2xs"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>Repay</span>
                          </button>
                        )}

                        <button
                          onClick={() => setExpandedLoanId(isExpanded ? null : borrow.id)}
                          className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 font-medium"
                        >
                          <span>{borrow.repayments.length} Payments</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          onClick={() => {
                            setBorrowingToEdit(borrow);
                            setIsBorrowingModalOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => setDeleteConfirmId(borrow.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                          title="Delete Loan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expandable Repayment History */}
                  {isExpanded && (
                    <div className="bg-slate-50/80 p-4 border-t border-slate-200/80 animate-in fade-in duration-100">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Installment Repayment History ({borrow.repayments.length})
                        </h4>
                        {remaining > 0 && (
                          <button
                            onClick={() => setActiveRepaymentBorrowingId(borrow.id)}
                            className="text-xs text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                          >
                            + Record New Repayment
                          </button>
                        )}
                      </div>

                      {borrow.repayments.length === 0 ? (
                        <p className="text-xs text-slate-400 py-3 italic">
                          No repayment installments made yet for this loan.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-200/60 bg-white rounded-lg border border-slate-200">
                          {borrow.repayments.map((rep, rIdx) => (
                            <div
                              key={rep.id}
                              className="p-3 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-3">
                                <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-700 font-bold flex items-center justify-center text-[10px]">
                                  {rIdx + 1}
                                </span>
                                <div>
                                  <p className="font-semibold text-slate-800">
                                    {formatINR(rep.amountPaid)} paid on{' '}
                                    {formatDate(rep.repaymentDate)}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    Debited from {rep.paidFromAccount} via {rep.paymentMode}
                                    {rep.notes ? ` &bull; ${rep.notes}` : ''}
                                  </p>
                                </div>
                              </div>

                              <button
                                onClick={() => {
                                  if (confirm('Delete this repayment entry?')) {
                                    deleteRepayment(borrow.id, rep.id);
                                  }
                                }}
                                className="text-slate-400 hover:text-red-600 p-1 rounded"
                                title="Delete Repayment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VIEW 2: Lender-Wise Grouping */}
      {activeTab === 'lenderWise' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {lenderWiseData.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl p-12 text-center text-xs text-slate-400 border border-slate-200">
              No lender records available.
            </div>
          ) : (
            lenderWiseData.map((lender, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                        {lender.lenderName.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-800">{lender.lenderName}</h3>
                        {lender.mobileNumber && (
                          <p className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {lender.mobileNumber}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">
                      {lender.transactionsCount}{' '}
                      {lender.transactionsCount === 1 ? 'Loan' : 'Loans'}
                    </span>
                  </div>

                  {/* Figures */}
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-100 text-center my-4">
                    <div>
                      <p className="text-[10px] text-slate-400">Total Taken</p>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">
                        {formatINR(lender.totalBorrowed)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Repaid</p>
                      <p className="text-xs font-bold text-emerald-600 mt-0.5">
                        {formatINR(lender.totalRepaid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Pending</p>
                      <p className="text-xs font-bold text-rose-600 mt-0.5">
                        {formatINR(lender.remainingAmount)}
                      </p>
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="space-y-1 text-[11px] text-slate-500">
                    <p className="flex items-center justify-between">
                      <span className="text-slate-400">Last Borrowed:</span>
                      <span className="font-medium text-slate-700">
                        {formatDate(lender.lastTransactionDate)}
                      </span>
                    </p>
                    <p className="flex items-center justify-between">
                      <span className="text-slate-400">Next Repayment Due:</span>
                      <span className="font-semibold text-rose-600">
                        {formatDate(lender.nextExpectedRepaymentDate)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    {lender.remainingAmount === 0 ? '✓ All Cleared' : '⏳ Debt Pending'}
                  </span>
                  {lender.remainingAmount > 0 && (
                    <button
                      onClick={() => setActiveRepaymentBorrowingId(lender.records[0]?.id)}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                    >
                      Record Repayment &rarr;
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Borrowing Modal */}
      <BorrowingModal
        isOpen={isBorrowingModalOpen}
        onClose={() => setIsBorrowingModalOpen(false)}
        borrowingToEdit={borrowingToEdit}
      />

      {/* Repayment Modal */}
      <RepaymentModal
        isOpen={!!activeRepaymentBorrowingId}
        onClose={() => setActiveRepaymentBorrowingId(null)}
        borrowingId={activeRepaymentBorrowingId}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Borrowing Record"
        message="Are you sure you want to delete this borrowing entry? The borrowed amount will be deducted from your account balance."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};
