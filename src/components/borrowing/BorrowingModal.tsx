import React, { useState, useEffect } from 'react';
import { X, Calendar, Phone, Check, FileText } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { BorrowingRecord, PaymentMode } from '../../types';
import { parseDateToISO } from '../../utils/formatters';

interface BorrowingModalProps {
  isOpen: boolean;
  onClose: () => void;
  borrowingToEdit?: BorrowingRecord | null;
}

const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'Cash',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cheque',
];

export const BorrowingModal: React.FC<BorrowingModalProps> = ({
  isOpen,
  onClose,
  borrowingToEdit,
}) => {
  const { accounts, addBorrowing, updateBorrowing } = useFinancial();

  const [lenderName, setLenderName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [amountBorrowed, setAmountBorrowed] = useState('');
  const [borrowingDate, setBorrowingDate] = useState(parseDateToISO());
  const [expectedRepaymentDate, setExpectedRepaymentDate] = useState('');
  const [purpose, setPurpose] = useState('');
  const [interestType, setInterestType] = useState<'No Interest' | 'Fixed Interest' | 'Percentage'>('No Interest');
  const [interestRate, setInterestRate] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Net Banking');
  const [receivedInAccount, setReceivedInAccount] = useState(accounts[0]?.name || '');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (borrowingToEdit) {
      setLenderName(borrowingToEdit.lenderName);
      setMobileNumber(borrowingToEdit.mobileNumber);
      setAmountBorrowed(borrowingToEdit.amountBorrowed.toString());
      setBorrowingDate(borrowingToEdit.borrowingDate);
      setExpectedRepaymentDate(borrowingToEdit.expectedRepaymentDate);
      setPurpose(borrowingToEdit.purpose);
      setInterestType(borrowingToEdit.interestType);
      setInterestRate(borrowingToEdit.interestRate ? borrowingToEdit.interestRate.toString() : '');
      setPaymentMode(borrowingToEdit.paymentMode);
      setReceivedInAccount(borrowingToEdit.receivedInAccount);
      setReferenceNumber(borrowingToEdit.referenceNumber || '');
      setNotes(borrowingToEdit.notes || '');
    } else {
      setLenderName('');
      setMobileNumber('');
      setAmountBorrowed('');
      setBorrowingDate(parseDateToISO());
      const d = new Date();
      d.setDate(d.getDate() + 45);
      setExpectedRepaymentDate(parseDateToISO(d));
      setPurpose('');
      setInterestType('No Interest');
      setInterestRate('');
      setPaymentMode('Net Banking');
      setReceivedInAccount(accounts[0]?.name || '');
      setReferenceNumber('');
      setNotes('');
    }
  }, [borrowingToEdit, isOpen, accounts]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amountBorrowed);
    if (!lenderName.trim() || isNaN(numAmount) || numAmount <= 0 || !expectedRepaymentDate) {
      alert('Please fill all required fields with a valid amount and repayment date.');
      return;
    }

    if (borrowingToEdit) {
      updateBorrowing(borrowingToEdit.id, {
        lenderName: lenderName.trim(),
        mobileNumber: mobileNumber.trim(),
        amountBorrowed: numAmount,
        borrowingDate,
        expectedRepaymentDate,
        purpose: purpose.trim(),
        interestType,
        interestRate: interestRate ? parseFloat(interestRate) : undefined,
        paymentMode,
        receivedInAccount,
        referenceNumber: referenceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      addBorrowing({
        lenderName: lenderName.trim(),
        mobileNumber: mobileNumber.trim(),
        amountBorrowed: numAmount,
        borrowingDate,
        expectedRepaymentDate,
        purpose: purpose.trim(),
        interestType,
        interestRate: interestRate ? parseFloat(interestRate) : undefined,
        paymentMode,
        receivedInAccount,
        referenceNumber: referenceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
        status: 'Pending',
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-4 px-6 border-b border-slate-100 bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {borrowingToEdit ? 'Edit Borrowing Record' : 'Record Money Taken (Borrowing / Payables)'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Keep complete track of funds borrowed, lender contact details, and repayment targets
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
          {/* Lender & Mobile */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lender / Person Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Amit Saxena (Uncle)"
                value={lenderName}
                onChange={(e) => setLenderName(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" /> Mobile Number
              </label>
              <input
                type="text"
                placeholder="+91 94567 12340"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>
          </div>

          {/* Amount & Purpose */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Borrowed (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  placeholder="50,000"
                  value={amountBorrowed}
                  onChange={(e) => setAmountBorrowed(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg font-bold text-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            </div>

            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purpose of Borrowing *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Home renovation, wedding gift, vehicle insurance"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>
          </div>

          {/* Dates: Borrowing Date & Repayment Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Date Borrowed *
              </label>
              <input
                type="date"
                required
                value={borrowingDate}
                onChange={(e) => setBorrowingDate(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-rose-500" /> Expected Repayment Date *
              </label>
              <input
                type="date"
                required
                value={expectedRepaymentDate}
                onChange={(e) => setExpectedRepaymentDate(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>
          </div>

          {/* Credited in Account & Payment Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Credited To Account *
              </label>
              <select
                value={receivedInAccount}
                onChange={(e) => setReceivedInAccount(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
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
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
              >
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reference & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reference Number / Bank UTR
              </label>
              <input
                type="text"
                placeholder="e.g. NEFT-2910-AMIT"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-400" /> Notes &amp; Terms
              </label>
              <input
                type="text"
                placeholder="e.g. Repaying in convenient monthly parts"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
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
              className="flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{borrowingToEdit ? 'Save Changes' : 'Record Borrowing'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
