import React, { useState, useEffect } from 'react';
import { X, Calendar, Phone, Check, FileText } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { LendingRecord, PaymentMode } from '../../types';
import { parseDateToISO } from '../../utils/formatters';

interface LendingModalProps {
  isOpen: boolean;
  onClose: () => void;
  lendingToEdit?: LendingRecord | null;
}

const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'Cash',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cheque',
];

export const LendingModal: React.FC<LendingModalProps> = ({
  isOpen,
  onClose,
  lendingToEdit,
}) => {
  const { accounts, addLending, updateLending } = useFinancial();

  const [personName, setPersonName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [amountGiven, setAmountGiven] = useState('');
  const [dateGiven, setDateGiven] = useState(parseDateToISO());
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [purpose, setPurpose] = useState('');
  const [interestType, setInterestType] = useState<'No Interest' | 'Fixed Interest' | 'Percentage'>('No Interest');
  const [interestRate, setInterestRate] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [givenFromAccount, setGivenFromAccount] = useState(accounts[0]?.name || '');
  const [referenceId, setReferenceId] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (lendingToEdit) {
      setPersonName(lendingToEdit.personName);
      setMobileNumber(lendingToEdit.mobileNumber);
      setAmountGiven(lendingToEdit.amountGiven.toString());
      setDateGiven(lendingToEdit.dateGiven);
      setExpectedReturnDate(lendingToEdit.expectedReturnDate);
      setPurpose(lendingToEdit.purpose);
      setInterestType(lendingToEdit.interestType);
      setInterestRate(lendingToEdit.interestRate ? lendingToEdit.interestRate.toString() : '');
      setPaymentMode(lendingToEdit.paymentMode);
      setGivenFromAccount(lendingToEdit.givenFromAccount);
      setReferenceId(lendingToEdit.referenceId || '');
      setNotes(lendingToEdit.notes || '');
    } else {
      setPersonName('');
      setMobileNumber('');
      setAmountGiven('');
      setDateGiven(parseDateToISO());
      // Default expected return date in 30 days
      const d = new Date();
      d.setDate(d.getDate() + 30);
      setExpectedReturnDate(parseDateToISO(d));
      setPurpose('');
      setInterestType('No Interest');
      setInterestRate('');
      setPaymentMode('UPI');
      setGivenFromAccount(accounts[0]?.name || '');
      setReferenceId('');
      setNotes('');
    }
  }, [lendingToEdit, isOpen, accounts]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amountGiven);
    if (!personName.trim() || isNaN(numAmount) || numAmount <= 0 || !expectedReturnDate) {
      alert('Please fill all required fields with a valid amount and expected return date.');
      return;
    }

    if (lendingToEdit) {
      updateLending(lendingToEdit.id, {
        personName: personName.trim(),
        mobileNumber: mobileNumber.trim(),
        amountGiven: numAmount,
        dateGiven,
        expectedReturnDate,
        purpose: purpose.trim(),
        interestType,
        interestRate: interestRate ? parseFloat(interestRate) : undefined,
        paymentMode,
        givenFromAccount,
        referenceId: referenceId.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      addLending({
        personName: personName.trim(),
        mobileNumber: mobileNumber.trim(),
        amountGiven: numAmount,
        dateGiven,
        expectedReturnDate,
        purpose: purpose.trim(),
        interestType,
        interestRate: interestRate ? parseFloat(interestRate) : undefined,
        paymentMode,
        givenFromAccount,
        referenceId: referenceId.trim() || undefined,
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
              {lendingToEdit ? 'Edit Lending Record' : 'Record Money Given (Lending)'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Maintain detailed borrower information, expected dates and repayment terms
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
          {/* Person & Mobile */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Person Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rahul Verma"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" /> Mobile Number
              </label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {/* Amount & Purpose */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Given (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  placeholder="20,000"
                  value={amountGiven}
                  onChange={(e) => setAmountGiven(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg font-bold text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purpose of Loan *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Medical emergency, urgent travel ticket, rent advance"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {/* Dates: Given Date & Expected Return */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Date Given *
              </label>
              <input
                type="date"
                required
                value={dateGiven}
                onChange={(e) => setDateGiven(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-500" /> Expected Return Date *
              </label>
              <input
                type="date"
                required
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {/* Account & Payment Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Given From Account *
              </label>
              <select
                value={givenFromAccount}
                onChange={(e) => setGivenFromAccount(e.target.value)}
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

          {/* Interest Type & Rate */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Interest Agreement
              </label>
              <select
                value={interestType}
                onChange={(e) => setInterestType(e.target.value as any)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
              >
                <option value="No Interest">No Interest (Friends / Family)</option>
                <option value="Percentage">Percentage (% per month)</option>
                <option value="Fixed Interest">Fixed Lump Sum Interest</option>
              </select>
            </div>

            {interestType !== 'No Interest' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Interest Rate / Amount
                </label>
                <input
                  type="number"
                  placeholder={interestType === 'Percentage' ? 'e.g. 1.5%' : 'e.g. 500'}
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Transaction Ref & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Transaction Ref / UPI UTR
              </label>
              <input
                type="text"
                placeholder="e.g. UPI-9821-4820"
                value={referenceId}
                onChange={(e) => setReferenceId(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-400" /> Notes / Agreement Details
              </label>
              <input
                type="text"
                placeholder="e.g. Promised to return in 2 parts by month end"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>
          </div>

          {/* Action buttons */}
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
              className="flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{lendingToEdit ? 'Save Changes' : 'Record Loan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
