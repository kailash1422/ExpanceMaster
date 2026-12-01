import React, { useState, useEffect } from 'react';
import { X, Calendar, Upload, FileText, Check } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { Income, IncomeSource, PaymentMode } from '../../types';
import { parseDateToISO } from '../../utils/formatters';

interface IncomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  incomeToEdit?: Income | null;
}

const INCOME_SOURCES: IncomeSource[] = [
  'Monthly Salary',
  'Freelancing',
  'Business Income',
  'Interest Income',
  'Investment Returns',
  'Gift Received',
  'Refund',
  'Other Income',
];

const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'Cash',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cheque',
];

export const IncomeModal: React.FC<IncomeModalProps> = ({
  isOpen,
  onClose,
  incomeToEdit,
}) => {
  const { accounts, addIncome, updateIncome } = useFinancial();

  const [date, setDate] = useState(parseDateToISO());
  const [source, setSource] = useState<IncomeSource>('Monthly Salary');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<string>('');
  const [receivedInAccount, setReceivedInAccount] = useState(accounts[0]?.name || '');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Net Banking');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<string | undefined>(undefined);
  const [fileName, setFileName] = useState<string>('');

  useEffect(() => {
    if (incomeToEdit) {
      setDate(incomeToEdit.date);
      setSource(incomeToEdit.source);
      setTitle(incomeToEdit.title);
      setAmount(incomeToEdit.amount.toString());
      setReceivedInAccount(incomeToEdit.receivedInAccount);
      setPaymentMode(incomeToEdit.paymentMode);
      setDescription(incomeToEdit.description || '');
      setAttachment(incomeToEdit.attachment);
      setFileName(incomeToEdit.attachment ? 'salary_slip.pdf' : '');
    } else {
      setDate(parseDateToISO());
      setSource('Monthly Salary');
      setTitle('');
      setAmount('');
      setReceivedInAccount(accounts[0]?.name || '');
      setPaymentMode('Net Banking');
      setDescription('');
      setAttachment(undefined);
      setFileName('');
    }
  }, [incomeToEdit, isOpen, accounts]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAttachment(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid title and amount greater than 0');
      return;
    }

    if (incomeToEdit) {
      updateIncome(incomeToEdit.id, {
        date,
        source,
        title: title.trim(),
        amount: numAmount,
        receivedInAccount,
        paymentMode,
        description: description.trim() || undefined,
        attachment,
      });
    } else {
      addIncome({
        date,
        source,
        title: title.trim(),
        amount: numAmount,
        receivedInAccount,
        paymentMode,
        description: description.trim() || undefined,
        attachment,
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-xl w-full my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-4 px-6 border-b border-slate-100 bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {incomeToEdit ? 'Edit Income Record' : 'Record New Income'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {incomeToEdit ? `Income ID: ${incomeToEdit.id}` : 'Auto-generated ID on save'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Row 1: Title & Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Income Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. November Monthly Salary"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount (₹ INR) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg font-bold text-emerald-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Date & Income Source */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Income Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Income Source *
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as IncomeSource)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {INCOME_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 3: Received in Account & Payment Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Received In Account *
              </label>
              <select
                value={receivedInAccount}
                onChange={(e) => setReceivedInAccount(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.name}>
                    {acc.name} ({acc.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Mode *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" /> Description / Notes
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Salary credited with bonus, client payment, etc."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {/* Attachment */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-slate-400" /> Attachment / Payslip
            </label>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-medium text-slate-600 transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Payslip / Receipt</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              {fileName && (
                <span className="text-xs text-emerald-600 font-medium truncate max-w-xs">
                  ✓ {fileName}
                </span>
              )}
            </div>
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
              className="flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{incomeToEdit ? 'Save Changes' : 'Record Income'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
