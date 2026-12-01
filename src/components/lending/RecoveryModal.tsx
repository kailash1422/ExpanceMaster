import React, { useState, useEffect } from 'react';
import { X, Calendar, Check, ArrowDownLeft } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { PaymentMode } from '../../types';
import { formatINR, parseDateToISO } from '../../utils/formatters';

interface RecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  lendingId: string | null;
}

const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'Cash',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cheque',
];

export const RecoveryModal: React.FC<RecoveryModalProps> = ({
  isOpen,
  onClose,
  lendingId,
}) => {
  const { lendings, accounts, addRecovery } = useFinancial();

  const currentLending = lendings.find((l) => l.id === lendingId);

  const [recoveryDate, setRecoveryDate] = useState(parseDateToISO());
  const [amountReceived, setAmountReceived] = useState('');
  const [receivedInAccount, setReceivedInAccount] = useState(accounts[0]?.name || '');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');

  const totalReceivedSoFar = currentLending
    ? currentLending.recoveries.reduce((sum, r) => sum + r.amountReceived, 0)
    : 0;
  const currentRemaining = currentLending ? currentLending.amountGiven - totalReceivedSoFar : 0;

  useEffect(() => {
    if (isOpen) {
      setRecoveryDate(parseDateToISO());
      setAmountReceived('');
      setReceivedInAccount(accounts[0]?.name || '');
      setPaymentMode('UPI');
      setTransactionReference('');
      setNotes('');
    }
  }, [isOpen, accounts]);

  if (!isOpen || !currentLending) return null;

  const numEntered = parseFloat(amountReceived) || 0;
  const projectedRemaining = Math.max(0, currentRemaining - numEntered);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numEntered <= 0) {
      alert('Please enter a valid amount greater than 0');
      return;
    }

    addRecovery(currentLending.id, {
      recoveryDate,
      amountReceived: numEntered,
      receivedInAccount,
      paymentMode,
      transactionReference: transactionReference.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-4 px-6 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">Record Loan Recovery</h3>
              <p className="text-xs text-slate-500">
                Borrower: <strong className="text-slate-800">{currentLending.personName}</strong> (ID: {currentLending.id})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Balance Preview Card */}
        <div className="bg-slate-50 p-4 border-b border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
          <div>
            <p className="text-slate-400">Total Loan</p>
            <p className="font-bold text-slate-800 mt-0.5">{formatINR(currentLending.amountGiven)}</p>
          </div>
          <div>
            <p className="text-slate-400">Received So Far</p>
            <p className="font-bold text-emerald-600 mt-0.5">{formatINR(totalReceivedSoFar)}</p>
          </div>
          <div>
            <p className="text-slate-400">Current Remaining</p>
            <p className="font-bold text-amber-600 mt-0.5">{formatINR(currentRemaining)}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Recovery Amount */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Amount Received (₹) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
              <input
                type="number"
                step="any"
                min="1"
                max={currentRemaining}
                required
                placeholder={`e.g. ${currentRemaining}`}
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
                className="w-full pl-7 pr-3 py-2 text-sm border border-slate-300 rounded-lg font-bold text-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            {numEntered > 0 && (
              <p className="text-[11px] text-slate-500 mt-1">
                New remaining balance will be:{' '}
                <strong className="text-slate-800">{formatINR(projectedRemaining)}</strong>
              </p>
            )}
          </div>

          {/* Date & Account */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Recovery Date *
              </label>
              <input
                type="date"
                required
                value={recoveryDate}
                onChange={(e) => setRecoveryDate(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Received In Account *
              </label>
              <select
                value={receivedInAccount}
                onChange={(e) => setReceivedInAccount(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.name}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment Mode & Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Mode *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
              >
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Txn Ref / UTR (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. UPI-REC-9012"
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notes (e.g. Installment 1 of 3 via Google Pay)
            </label>
            <input
              type="text"
              placeholder="e.g. Returned ₹5,000 cash at office"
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
              className="flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Record Installment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
