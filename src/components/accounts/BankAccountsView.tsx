import React, { useMemo, useState } from 'react';
import {
  Plus,
  Building2,
  CreditCard,
  Wallet,
  Banknote,
  Edit2,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  Landmark,
} from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import type { Account, AccountType } from '../../types';
import { formatINR } from '../../utils/formatters';
import { BankAccountModal } from './BankAccountModal';
import { ConfirmDialog } from '../common/ConfirmDialog';

type FilterTab = 'All' | AccountType;

function getAccountIcon(type: AccountType) {
  switch (type) {
    case 'Bank':
      return Building2;
    case 'Credit Card':
      return CreditCard;
    case 'Wallet':
      return Wallet;
    case 'Cash':
      return Banknote;
  }
}

export const BankAccountsView: React.FC = () => {
  const { accounts, expenses, incomes, lendings, borrowings, deleteAccount } = useFinancial();

  const [filter, setFilter] = useState<FilterTab>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<Account | null>(null);
  const [modalDefaultType, setModalDefaultType] = useState<AccountType>('Bank');
  const [deleteAccId, setDeleteAccId] = useState<string | null>(null);

  const filteredAccounts = useMemo(() => {
    if (filter === 'All') return accounts;
    return accounts.filter((acc) => acc.type === filter);
  }, [accounts, filter]);

  // Summary metrics
  const stats = useMemo(() => {
    const bankAccounts = accounts.filter((a) => a.type === 'Bank');
    const totalBankBalance = bankAccounts.reduce((sum, a) => sum + a.balance, 0);
    const totalAllBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
    const creditCardBalance = accounts
      .filter((a) => a.type === 'Credit Card')
      .reduce((sum, a) => sum + a.balance, 0);
    const cashWalletBalance = accounts
      .filter((a) => a.type === 'Cash' || a.type === 'Wallet')
      .reduce((sum, a) => sum + a.balance, 0);

    return {
      bankCount: bankAccounts.length,
      totalBankBalance,
      totalAllBalance,
      creditCardBalance,
      cashWalletBalance,
    };
  }, [accounts]);

  // Per-account inflow/outflow & activity count
  const accountStatsMap = useMemo(() => {
    const map = new Map<string, { inflow: number; outflow: number; count: number }>();
    const ensure = (name: string) => {
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { inflow: 0, outflow: 0, count: 0 });
      }
      return map.get(key)!;
    };

    expenses.forEach((e) => {
      const entry = ensure(e.paidFromAccount);
      entry.outflow += e.amount;
      entry.count += 1;
    });

    incomes.forEach((i) => {
      const entry = ensure(i.receivedInAccount);
      entry.inflow += i.amount;
      entry.count += 1;
    });

    lendings.forEach((l) => {
      const given = ensure(l.givenFromAccount);
      given.outflow += l.amountGiven;
      given.count += 1;
      l.recoveries.forEach((r) => {
        const rec = ensure(r.receivedInAccount);
        rec.inflow += r.amountReceived;
        rec.count += 1;
      });
    });

    borrowings.forEach((b) => {
      const borrowed = ensure(b.receivedInAccount);
      borrowed.inflow += b.amountBorrowed;
      borrowed.count += 1;
      b.repayments.forEach((r) => {
        const rep = ensure(r.paidFromAccount);
        rep.outflow += r.amountPaid;
        rep.count += 1;
      });
    });

    return map;
  }, [expenses, incomes, lendings, borrowings]);

  const handleOpenAdd = (type: AccountType = 'Bank') => {
    setAccountToEdit(null);
    setModalDefaultType(type);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (acc: Account) => {
    setAccountToEdit(acc);
    setModalDefaultType(acc.type);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Banks &amp; Accounts</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Add and manage your bank accounts, credit cards, wallets, and cash balances
          </p>
        </div>

        <button
          onClick={() => handleOpenAdd('Bank')}
          className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs shadow-blue-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Bank</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Total Bank Balance</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold text-slate-900">{formatINR(stats.totalBankBalance)}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            Across {stats.bankCount} {stats.bankCount === 1 ? 'bank account' : 'bank accounts'}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Net Liquid Balance</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Landmark className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold text-slate-900">{formatINR(stats.totalAllBalance)}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            Combined across all {accounts.length} accounts
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Cash &amp; Wallets</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold text-slate-900">{formatINR(stats.cashWalletBalance)}</p>
          <p className="text-[11px] text-slate-400 mt-1">Physical cash &amp; digital wallets</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Credit Card Balance</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold text-slate-900">{formatINR(stats.creditCardBalance)}</p>
          <p className="text-[11px] text-slate-400 mt-1">Net outstanding card balance</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg text-xs overflow-x-auto">
          {(['All', 'Bank', 'Credit Card', 'Wallet', 'Cash'] as FilterTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {tab === 'All' ? `All (${accounts.length})` : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Account Cards Grid */}
      {filteredAccounts.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-dashed border-slate-300 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              No {filter === 'All' ? 'accounts' : `${filter} accounts`} added yet
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Add a bank account to track balances automatically across expenses and income.
            </p>
          </div>
          <button
            onClick={() => handleOpenAdd(filter === 'All' ? 'Bank' : filter)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add {filter === 'All' ? 'Bank' : filter}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAccounts.map((acc) => {
            const Icon = getAccountIcon(acc.type);
            const activity = accountStatsMap.get(acc.name.toLowerCase()) || {
              inflow: 0,
              outflow: 0,
              count: 0,
            };
            const accent = acc.color || '#2563EB';

            return (
              <div
                key={acc.id}
                className="bg-white rounded-xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                          style={{ backgroundColor: accent }}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-800 truncate">{acc.name}</h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {acc.type}
                            </span>
                            {acc.accountNumber && (
                              <span className="text-[11px] text-slate-400 font-mono truncate">
                                {acc.accountNumber}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleOpenEdit(acc)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit Account"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteAccId(acc.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete Account"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4">
                      <p className="text-[11px] font-medium text-slate-400">Available Balance</p>
                      <p
                        className={`text-2xl font-bold tracking-tight mt-0.5 ${
                          acc.balance < 0 ? 'text-red-600' : 'text-slate-900'
                        }`}
                      >
                        {formatINR(acc.balance)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 flex items-center gap-0.5">
                        <ArrowDownLeft className="w-3 h-3 text-emerald-500" /> Inflow
                      </span>
                      <p className="font-semibold text-emerald-600 mt-0.5 truncate">
                        {formatINR(activity.inflow)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400 flex items-center gap-0.5">
                        <ArrowUpRight className="w-3 h-3 text-red-500" /> Outflow
                      </span>
                      <p className="font-semibold text-red-600 mt-0.5 truncate">
                        {formatINR(activity.outflow)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400">Txns</span>
                      <p className="font-semibold text-slate-700 mt-0.5">{activity.count}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Quick Add Bank Card */}
          <button
            type="button"
            onClick={() => handleOpenAdd(filter === 'All' ? 'Bank' : filter)}
            className="min-h-[190px] rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 flex flex-col items-center justify-center gap-2 p-6 text-slate-500 hover:text-blue-600 transition-all cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-full bg-slate-100 group-hover:bg-blue-100 flex items-center justify-center transition-colors">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-sm font-bold">
              Add New {filter === 'All' || filter === 'Bank' ? 'Bank Account' : filter}
            </span>
            <span className="text-xs text-slate-400">
              HDFC, SBI, ICICI, Axis, or custom account
            </span>
          </button>
        </div>
      )}

      {/* Bank Account Modal */}
      <BankAccountModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        accountToEdit={accountToEdit}
        defaultType={modalDefaultType}
      />

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={!!deleteAccId}
        title="Delete Bank / Account"
        message="Are you sure you want to delete this account? Existing transactions will keep their history, and linked recurring payments should be updated."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={() => {
          if (deleteAccId) {
            deleteAccount(deleteAccId);
            setDeleteAccId(null);
          }
        }}
        onCancel={() => setDeleteAccId(null)}
      />
    </div>
  );
};
