import React, { useState, useMemo } from 'react';
import {
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  AlertCircle,
  CreditCard,
  Tv,
  Home,
  ShieldCheck,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { RecurringPayment } from '../../types';
import { formatINR, formatDate, getDaysDiff } from '../../utils/formatters';
import { RecurringModal } from './RecurringModal';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const RecurringView: React.FC = () => {
  const { recurring, markRecurringPaid, deleteRecurring } = useFinancial();

  const [typeFilter, setTypeFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<RecurringPayment | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Filtered recurring
  const filteredList = useMemo(() => {
    return recurring
      .filter((r) => {
        if (typeFilter !== 'All' && r.type !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime());
  }, [recurring, typeFilter]);

  // Metrics
  const metrics = useMemo(() => {
    const monthlyTotal = recurring
      .filter((r) => r.status === 'Active')
      .reduce((sum, r) => {
        if (r.frequency === 'Monthly') return sum + r.amount;
        if (r.frequency === 'Quarterly') return sum + r.amount / 3;
        if (r.frequency === 'Half-Yearly') return sum + r.amount / 6;
        if (r.frequency === 'Yearly') return sum + r.amount / 12;
        return sum + r.amount;
      }, 0);

    const emiCount = recurring.filter((r) => r.type === 'EMI' && r.status === 'Active').length;
    const dueWithin7Days = recurring.filter((r) => {
      const { days } = getDaysDiff(r.nextDueDate);
      return r.status === 'Active' && days <= 7;
    }).length;

    return { monthlyTotal: Math.round(monthlyTotal), emiCount, dueWithin7Days };
  }, [recurring]);

  const handleDelete = () => {
    if (deleteConfirmId) {
      deleteRecurring(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  };

  const getTypeIcon = (type: RecurringPayment['type']) => {
    switch (type) {
      case 'EMI':
        return <CreditCard className="w-4 h-4 text-red-600" />;
      case 'Rent':
        return <Home className="w-4 h-4 text-purple-600" />;
      case 'Subscription':
        return <Tv className="w-4 h-4 text-amber-600" />;
      case 'Bill':
        return <Zap className="w-4 h-4 text-blue-600" />;
      case 'Insurance':
        return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
      default:
        return <Calendar className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            Recurring Payments &amp; EMI Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automate due-date tracking, installment schedules, subscriptions, and periodic bills
          </p>
        </div>

        <button
          onClick={() => {
            setItemToEdit(null);
            setIsModalOpen(true);
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-xs shadow-blue-500/20 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Recurring / EMI</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Monthly Recurring Burden</p>
          <p className="text-xl font-bold text-slate-800 mt-1">
            {formatINR(metrics.monthlyTotal)} / mo
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Normalized monthly commitments</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Active EMIs &amp; Loans</p>
          <p className="text-xl font-bold text-blue-600 mt-1">{metrics.emiCount} Active</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Car, home &amp; personal loans</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Dues in Next 7 Days</p>
          <p
            className={`text-xl font-bold mt-1 ${
              metrics.dueWithin7Days > 0 ? 'text-amber-600' : 'text-emerald-600'
            }`}
          >
            {metrics.dueWithin7Days} Payments Due
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Requires account balance check</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs overflow-x-auto text-xs">
        <span className="text-slate-400 font-medium px-2">Filter Type:</span>
        {['All', 'EMI', 'Rent', 'Subscription', 'Bill', 'Insurance'].map((type) => (
          <button
            key={type}
            onClick={() => setTypeFilter(type)}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              typeFilter === type
                ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {type}
          </button>
        ))}
      </div>

      {/* Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredList.length === 0 ? (
          <div className="col-span-full bg-white rounded-xl p-12 text-center text-xs text-slate-400 border border-slate-200">
            No recurring commitments found under this filter.
          </div>
        ) : (
          filteredList.map((item) => {
            const { days, isOverdue } = getDaysDiff(item.nextDueDate);
            const progress =
              item.totalInstallments && item.totalInstallments > 0
                ? Math.round((item.paidInstallments / item.totalInstallments) * 100)
                : null;

            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between hover:shadow-md transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-slate-100">{getTypeIcon(item.type)}</div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-800">{item.title}</h3>
                        <p className="text-[11px] text-slate-400">
                          {item.type} &bull; {item.frequency} &bull; Linked: {item.linkedAccount}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-base font-bold text-slate-900">{formatINR(item.amount)}</p>
                      <span className="text-[10px] text-slate-400 capitalize">{item.frequency}</span>
                    </div>
                  </div>

                  {/* Due date badge and details */}
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100 my-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-600">
                        Next Due: <strong>{formatDate(item.nextDueDate)}</strong>
                      </span>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isOverdue
                          ? 'bg-red-100 text-red-700'
                          : days <= 3
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {isOverdue ? `Overdue by ${days}d` : days === 0 ? 'Due Today' : `In ${days} days`}
                    </span>
                  </div>

                  {/* Progress for EMIs */}
                  {progress !== null && item.totalInstallments && (
                    <div className="space-y-1 my-3">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Tenure Progress</span>
                        <span>
                          {item.paidInstallments} of {item.totalInstallments} paid ({progress}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {item.notes && (
                    <p className="text-[11px] text-slate-400 italic line-clamp-1">{item.notes}</p>
                  )}
                </div>

                {/* Footer action */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setItemToEdit(item);
                        setIsModalOpen(true);
                      }}
                      className="p-1.5 text-slate-400 hover:text-blue-600 rounded cursor-pointer"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteConfirmId(item.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      if (confirm(`Mark "${item.title}" as paid? This will log an expense of ${formatINR(item.amount)} and advance the next due date.`)) {
                        markRecurringPaid(item.id);
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer shadow-2xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark as Paid</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <RecurringModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        itemToEdit={itemToEdit}
      />

      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Recurring Payment"
        message="Are you sure you want to delete this recurring commitment? Future automatic reminders will be removed."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};
