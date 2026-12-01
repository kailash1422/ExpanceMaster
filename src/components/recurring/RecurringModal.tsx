import React, { useState, useEffect } from 'react';
import { X, Calendar, Check } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { RecurringPayment, RecurringFrequency } from '../../types';
import { parseDateToISO } from '../../utils/formatters';

interface RecurringModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit?: RecurringPayment | null;
}

export const RecurringModal: React.FC<RecurringModalProps> = ({
  isOpen,
  onClose,
  itemToEdit,
}) => {
  const { categories, accounts, addRecurring, updateRecurring } = useFinancial();

  const [title, setTitle] = useState('');
  const [type, setType] = useState<RecurringPayment['type']>('EMI');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('Monthly');
  const [startDate, setStartDate] = useState(parseDateToISO());
  const [dueDay, setDueDay] = useState(5);
  const [nextDueDate, setNextDueDate] = useState('');
  const [linkedAccount, setLinkedAccount] = useState(accounts[0]?.name || '');
  const [category, setCategory] = useState('EMI');
  const [totalInstallments, setTotalInstallments] = useState('');
  const [paidInstallments, setPaidInstallments] = useState('0');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (itemToEdit) {
      setTitle(itemToEdit.title);
      setType(itemToEdit.type);
      setAmount(itemToEdit.amount.toString());
      setFrequency(itemToEdit.frequency);
      setStartDate(itemToEdit.startDate);
      setDueDay(itemToEdit.dueDay);
      setNextDueDate(itemToEdit.nextDueDate);
      setLinkedAccount(itemToEdit.linkedAccount);
      setCategory(itemToEdit.category);
      setTotalInstallments(itemToEdit.totalInstallments ? itemToEdit.totalInstallments.toString() : '');
      setPaidInstallments(itemToEdit.paidInstallments.toString());
      setNotes(itemToEdit.notes || '');
    } else {
      setTitle('');
      setType('EMI');
      setAmount('');
      setFrequency('Monthly');
      setStartDate(parseDateToISO());
      setDueDay(5);
      // Next due date: 5th of next month
      const d = new Date();
      d.setDate(5);
      if (d < new Date()) {
        d.setMonth(d.getMonth() + 1);
      }
      setNextDueDate(parseDateToISO(d));
      setLinkedAccount(accounts[0]?.name || '');
      setCategory('EMI');
      setTotalInstallments('');
      setPaidInstallments('0');
      setNotes('');
    }
  }, [itemToEdit, isOpen, accounts]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numAmount) || numAmount <= 0 || !nextDueDate) {
      alert('Please fill all required fields with a valid title, amount, and due date.');
      return;
    }

    const recData = {
      title: title.trim(),
      type,
      amount: numAmount,
      frequency,
      startDate,
      dueDay,
      nextDueDate,
      linkedAccount,
      category,
      totalInstallments: totalInstallments ? parseInt(totalInstallments) : undefined,
      paidInstallments: parseInt(paidInstallments) || 0,
      status: 'Active' as const,
      notes: notes.trim() || undefined,
    };

    if (itemToEdit) {
      updateRecurring(itemToEdit.id, recData);
    } else {
      addRecurring(recData);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-xl w-full my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-4 px-6 border-b border-slate-100 bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {itemToEdit ? 'Edit Recurring Commitment' : 'Add Recurring Payment / EMI'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Set up auto tracking for EMIs, rent, subscriptions, and periodic utility bills
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Title & Type */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Car Loan EMI (HDFC), Netflix, Home Rent"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Type *
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
              >
                <option value="EMI">EMI / Loan</option>
                <option value="Rent">Rent</option>
                <option value="Subscription">Subscription</option>
                <option value="Bill">Utility Bill</option>
                <option value="Insurance">Insurance</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Amount & Frequency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  placeholder="14,500"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg font-bold text-slate-800 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Frequency *
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
              >
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Half-Yearly">Half-Yearly</option>
                <option value="Yearly">Yearly</option>
              </select>
            </div>
          </div>

          {/* Dates: Next Due Date & Due Day */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" /> Next Due Date *
              </label>
              <input
                type="date"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Due Day of Month
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(parseInt(e.target.value) || 1)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>
          </div>

          {/* Linked Account & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Linked Payment Account *
              </label>
              <select
                value={linkedAccount}
                onChange={(e) => setLinkedAccount(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.name}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expense Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* EMI Installment Details (If EMI) */}
          {type === 'EMI' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-blue-50/50 rounded-lg border border-blue-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Installments (Tenure)
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 48"
                  value={totalInstallments}
                  onChange={(e) => setTotalInstallments(e.target.value)}
                  className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Paid Installments So Far
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 24"
                  value={paidInstallments}
                  onChange={(e) => setPaidInstallments(e.target.value)}
                  className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notes / Instructions
            </label>
            <input
              type="text"
              placeholder="e.g. Auto debit on 5th of each month from HDFC Bank"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{itemToEdit ? 'Save Changes' : 'Create Recurring'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
