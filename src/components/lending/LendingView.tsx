import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  HandCoins,
  ArrowDownLeft,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  User,
  Phone,
  FileSpreadsheet,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { LendingRecord } from '../../types';
import { formatINR, formatDate, getDaysDiff } from '../../utils/formatters';
import { LendingModal } from './LendingModal';
import { RecoveryModal } from './RecoveryModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import * as XLSX from 'xlsx';

export const LendingView: React.FC = () => {
  const { lendings, deleteLending, deleteRecovery } = useFinancial();

  const [activeTab, setActiveTab] = useState<'records' | 'personWise'>('records');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Modals
  const [isLendingModalOpen, setIsLendingModalOpen] = useState(false);
  const [lendingToEdit, setLendingToEdit] = useState<LendingRecord | null>(null);
  const [activeRecoveryLendingId, setActiveRecoveryLendingId] = useState<string | null>(null);
  const [expandedLoanId, setExpandedLoanId] = useState<string | null>(null);

  // Delete Confirm
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Filtered lendings
  const filteredLendings = useMemo(() => {
    return lendings.filter((l) => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchName = l.personName.toLowerCase().includes(term);
        const matchMobile = l.mobileNumber.toLowerCase().includes(term);
        const matchPurpose = l.purpose.toLowerCase().includes(term);
        const matchId = l.id.toLowerCase().includes(term);
        if (!matchName && !matchMobile && !matchPurpose && !matchId) return false;
      }

      if (statusFilter !== 'All') {
        if (statusFilter === 'Overdue') {
          const { isOverdue } = getDaysDiff(l.expectedReturnDate);
          const remaining = l.amountGiven - l.recoveries.reduce((s, r) => s + r.amountReceived, 0);
          return isOverdue && remaining > 0;
        }
        if (l.status !== statusFilter) return false;
      }

      return true;
    });
  }, [lendings, searchTerm, statusFilter]);

  // Overall Lending Metrics
  const metrics = useMemo(() => {
    const totalGiven = lendings.reduce((sum, l) => sum + l.amountGiven, 0);
    const totalRecovered = lendings.reduce(
      (sum, l) => sum + l.recoveries.reduce((rSum, r) => rSum + r.amountReceived, 0),
      0
    );
    const outstanding = totalGiven - totalRecovered;

    const overdueCount = lendings.filter((l) => {
      const remaining = l.amountGiven - l.recoveries.reduce((s, r) => s + r.amountReceived, 0);
      return remaining > 0 && getDaysDiff(l.expectedReturnDate).isOverdue;
    }).length;

    return { totalGiven, totalRecovered, outstanding, overdueCount };
  }, [lendings]);

  // Person-Wise Grouping
  const personWiseData = useMemo(() => {
    const map: {
      [key: string]: {
        personName: string;
        mobileNumber: string;
        totalGiven: number;
        totalReceived: number;
        remainingAmount: number;
        transactionsCount: number;
        lastTransactionDate: string;
        nextExpectedReturnDate: string;
        records: LendingRecord[];
      };
    } = {};

    lendings.forEach((l) => {
      const key = l.personName.trim().toLowerCase();
      const recSum = l.recoveries.reduce((sum, r) => sum + r.amountReceived, 0);

      if (!map[key]) {
        map[key] = {
          personName: l.personName,
          mobileNumber: l.mobileNumber,
          totalGiven: 0,
          totalReceived: 0,
          remainingAmount: 0,
          transactionsCount: 0,
          lastTransactionDate: l.dateGiven,
          nextExpectedReturnDate: l.expectedReturnDate,
          records: [],
        };
      }

      map[key].totalGiven += l.amountGiven;
      map[key].totalReceived += recSum;
      map[key].remainingAmount += l.amountGiven - recSum;
      map[key].transactionsCount += 1;
      map[key].records.push(l);

      if (l.dateGiven > map[key].lastTransactionDate) {
        map[key].lastTransactionDate = l.dateGiven;
      }
      if (l.expectedReturnDate < map[key].nextExpectedReturnDate) {
        map[key].nextExpectedReturnDate = l.expectedReturnDate;
      }
    });

    return Object.values(map);
  }, [lendings]);

  const handleExportExcel = () => {
    const data = lendings.map((l, index) => {
      const recTotal = l.recoveries.reduce((s, r) => s + r.amountReceived, 0);
      return {
        'Sl No': index + 1,
        'Lending ID': l.id,
        'Person Name': l.personName,
        'Mobile': l.mobileNumber,
        'Amount Given': l.amountGiven,
        'Total Recovered': recTotal,
        'Remaining Balance': l.amountGiven - recTotal,
        'Date Given': formatDate(l.dateGiven),
        'Expected Return Date': formatDate(l.expectedReturnDate),
        'Status': l.status,
        'Given From': l.givenFromAccount,
        'Purpose': l.purpose,
      };
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Lending Records');
    XLSX.writeFile(wb, 'Lending_and_Receivables.xlsx');
  };

  const handleDelete = () => {
    if (deleteConfirmId) {
      deleteLending(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            Money Given (Lending &amp; Receivables)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage loans to friends &amp; family, track multi-installment recoveries, and person-wise balances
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
              setLendingToEdit(null);
              setIsLendingModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-xs shadow-indigo-500/20 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Loan Given</span>
          </button>
        </div>
      </div>

      {/* High Level Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Money Given</p>
          <p className="text-xl font-bold text-indigo-700 mt-1">{formatINR(metrics.totalGiven)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">{lendings.length} loan records</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Recovered</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">
            {formatINR(metrics.totalRecovered)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Money received back</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Pending Receivables</p>
          <p className="text-xl font-bold text-amber-600 mt-1">
            {formatINR(metrics.outstanding)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Yet to be collected</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Overdue Recoveries</p>
          <p
            className={`text-xl font-bold mt-1 ${
              metrics.overdueCount > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {metrics.overdueCount} Overdue
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Past return date</p>
        </div>
      </div>

      {/* View Mode Tabs & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Main Tab Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            <button
              onClick={() => setActiveTab('records')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                activeTab === 'records'
                  ? 'bg-white text-slate-800 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Loan Records &amp; Installments
            </button>
            <button
              onClick={() => setActiveTab('personWise')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                activeTab === 'personWise'
                  ? 'bg-white text-slate-800 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Person-Wise Details
            </button>
          </div>

          {/* Search Box */}
          <div className="relative sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search borrower name, mobile, id..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {activeTab === 'records' && (
          <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 overflow-x-auto text-xs">
            <span className="text-slate-400 font-medium pr-1">Status:</span>
            {['All', 'Pending', 'Partially Received', 'Fully Received', 'Overdue'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* VIEW 1: All Loan Records with Expandable Multi-Installments */}
      {activeTab === 'records' && (
        <div className="space-y-4">
          {filteredLendings.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center text-xs text-slate-400 border border-slate-200">
              <HandCoins className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              No lending records found. Click "+ Record Loan Given" to add your first lending record.
            </div>
          ) : (
            filteredLendings.map((loan) => {
              const totalRec = loan.recoveries.reduce((s, r) => s + r.amountReceived, 0);
              const remaining = loan.amountGiven - totalRec;
              const { days, isOverdue } = getDaysDiff(loan.expectedReturnDate);
              const isExpanded = expandedLoanId === loan.id;

              return (
                <div
                  key={loan.id}
                  className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden transition-all"
                >
                  {/* Loan Summary Card Row */}
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0">
                        {loan.personName.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-800">{loan.personName}</h3>
                          <span className="text-[10px] text-slate-400 font-mono">({loan.id})</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              remaining <= 0
                                ? 'bg-emerald-100 text-emerald-700'
                                : isOverdue
                                ? 'bg-red-100 text-red-700'
                                : totalRec > 0
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {remaining <= 0
                              ? 'Fully Received'
                              : isOverdue
                              ? `Overdue (${days}d)`
                              : totalRec > 0
                              ? 'Partially Received'
                              : 'Pending'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-500 mt-0.5">{loan.purpose}</p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-2">
                          {loan.mobileNumber && (
                            <span className="flex items-center gap-1 text-slate-600">
                              <Phone className="w-3 h-3 text-slate-400" /> {loan.mobileNumber}
                            </span>
                          )}
                          <span>&bull;</span>
                          <span>Given: {formatDate(loan.dateGiven)}</span>
                          <span>&bull;</span>
                          <span
                            className={
                              isOverdue && remaining > 0 ? 'text-red-600 font-semibold' : ''
                            }
                          >
                            Return: {formatDate(loan.expectedReturnDate)}
                          </span>
                          <span>&bull;</span>
                          <span>From: {loan.givenFromAccount}</span>
                        </div>
                      </div>
                    </div>

                    {/* Financial Figures & Actions */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                      <div className="text-left sm:text-right">
                        <div className="flex items-center sm:justify-end gap-3 text-xs">
                          <div>
                            <span className="text-slate-400 text-[10px] block">Total Given</span>
                            <span className="font-bold text-slate-800">
                              {formatINR(loan.amountGiven)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">Recovered</span>
                            <span className="font-bold text-emerald-600">
                              {formatINR(totalRec)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">Remaining</span>
                            <span className="font-bold text-amber-600">
                              {formatINR(remaining)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {remaining > 0 && (
                          <button
                            onClick={() => setActiveRecoveryLendingId(loan.id)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer shadow-2xs"
                          >
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            <span>Return</span>
                          </button>
                        )}

                        <button
                          onClick={() => setExpandedLoanId(isExpanded ? null : loan.id)}
                          className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 font-medium"
                        >
                          <span>{loan.recoveries.length} Returns</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          onClick={() => {
                            setLendingToEdit(loan);
                            setIsLendingModalOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => setDeleteConfirmId(loan.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                          title="Delete Loan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expandable Recovery Installments Drawer */}
                  {isExpanded && (
                    <div className="bg-slate-50/80 p-4 border-t border-slate-200/80 animate-in fade-in duration-100">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Installment Recovery History ({loan.recoveries.length})
                        </h4>
                        {remaining > 0 && (
                          <button
                            onClick={() => setActiveRecoveryLendingId(loan.id)}
                            className="text-xs text-teal-700 hover:text-teal-900 font-semibold cursor-pointer"
                          >
                            + Record New Installment
                          </button>
                        )}
                      </div>

                      {loan.recoveries.length === 0 ? (
                        <p className="text-xs text-slate-400 py-3 italic">
                          No recovery installments recorded yet for this loan.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-200/60 bg-white rounded-lg border border-slate-200">
                          {loan.recoveries.map((rec, rIdx) => (
                            <div
                              key={rec.id}
                              className="p-3 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-3">
                                <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-700 font-bold flex items-center justify-center text-[10px]">
                                  {rIdx + 1}
                                </span>
                                <div>
                                  <p className="font-semibold text-slate-800">
                                    {formatINR(rec.amountReceived)} received on{' '}
                                    {formatDate(rec.recoveryDate)}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    Credited to {rec.receivedInAccount} via {rec.paymentMode}
                                    {rec.notes ? ` &bull; ${rec.notes}` : ''}
                                  </p>
                                </div>
                              </div>

                              <button
                                onClick={() => {
                                  if (confirm('Delete this installment recovery?')) {
                                    deleteRecovery(loan.id, rec.id);
                                  }
                                }}
                                className="text-slate-400 hover:text-red-600 p-1 rounded"
                                title="Delete Installment"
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

      {/* VIEW 2: Person-Wise Details Grouping */}
      {activeTab === 'personWise' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {personWiseData.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl p-12 text-center text-xs text-slate-400 border border-slate-200">
              No borrower records available.
            </div>
          ) : (
            personWiseData.map((person, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 to-blue-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                        {person.personName.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-800">{person.personName}</h3>
                        {person.mobileNumber && (
                          <p className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {person.mobileNumber}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      {person.transactionsCount} {person.transactionsCount === 1 ? 'Loan' : 'Loans'}
                    </span>
                  </div>

                  {/* Figures */}
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-100 text-center my-4">
                    <div>
                      <p className="text-[10px] text-slate-400">Total Given</p>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">
                        {formatINR(person.totalGiven)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Recovered</p>
                      <p className="text-xs font-bold text-emerald-600 mt-0.5">
                        {formatINR(person.totalReceived)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Remaining</p>
                      <p className="text-xs font-bold text-amber-600 mt-0.5">
                        {formatINR(person.remainingAmount)}
                      </p>
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="space-y-1 text-[11px] text-slate-500">
                    <p className="flex items-center justify-between">
                      <span className="text-slate-400">Last Transaction:</span>
                      <span className="font-medium text-slate-700">
                        {formatDate(person.lastTransactionDate)}
                      </span>
                    </p>
                    <p className="flex items-center justify-between">
                      <span className="text-slate-400">Expected Return:</span>
                      <span className="font-semibold text-indigo-600">
                        {formatDate(person.nextExpectedReturnDate)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    {person.remainingAmount === 0 ? '✓ All Cleared' : '⏳ Recovery in progress'}
                  </span>
                  {person.remainingAmount > 0 && (
                    <button
                      onClick={() => setActiveRecoveryLendingId(person.records[0]?.id)}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                    >
                      Record Return &rarr;
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Lending Modal */}
      <LendingModal
        isOpen={isLendingModalOpen}
        onClose={() => setIsLendingModalOpen(false)}
        lendingToEdit={lendingToEdit}
      />

      {/* Recovery Modal */}
      <RecoveryModal
        isOpen={!!activeRecoveryLendingId}
        onClose={() => setActiveRecoveryLendingId(null)}
        lendingId={activeRecoveryLendingId}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Lending Record"
        message="Are you sure you want to delete this lending record? The amount given will be refunded to your account balance."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};
