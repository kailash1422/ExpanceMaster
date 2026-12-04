import React, { useState } from 'react';
import {
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Trash2,
  Sparkles,
  ArrowDownLeft,
  ArrowUpRight,
  Smartphone,
  SlidersHorizontal,
  Send,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinancial } from '../../context/FinancialContext';
import { isAndroidSmsSupported } from '../../plugins/smsInbox';
import type { IncomeSource, PaymentMode, SmsEntry } from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';
import { formatPhoneDisplay } from '../../utils/phone';
import { buildExpenseTitleFromSms, buildIncomeTitleFromSms } from '../../utils/smsParser';

const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'Debit Card',
  'Credit Card',
  'Net Banking',
  'Cash',
  'Cheque',
];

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

type FilterTab = 'pending' | 'added' | 'ignored';

interface EntryDraft {
  title: string;
  amount: string;
  date: string;
  account: string;
  paymentMode: PaymentMode;
  category: string;
  source: IncomeSource;
}

export const SmsTrackerView: React.FC = () => {
  const { userProfile } = useAuth();
  const {
    accounts,
    categories,
    smsEntries,
    smsSettings,
    smsPermissionGranted,
    notificationPermissionGranted,
    isSmsSyncing,
    updateSmsSettings,
    requestAndroidSmsPermission,
    openAndroidNotificationSettings,
    syncAndroidSmsInbox,
    processRawSmsMessage,
    approveSmsEntry,
    ignoreSmsEntry,
    deleteSmsEntry,
    clearIgnoredSmsEntries,
  } = useFinancial();

  const isAndroid = isAndroidSmsSupported();

  const [activeTab, setActiveTab] = useState<FilterTab>('pending');
  const [pasteSender, setPasteSender] = useState('HDFCBK');
  const [pasteBody, setPasteBody] = useState('');
  const [isProcessingPaste, setIsProcessingPaste] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, EntryDraft>>({});
  const [banner, setBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const pendingEntries = smsEntries.filter((e) => e.status === 'pending');
  const addedEntries = smsEntries.filter((e) => e.status === 'added');
  const ignoredEntries = smsEntries.filter((e) => e.status === 'ignored');

  const displayedEntries =
    activeTab === 'pending'
      ? pendingEntries
      : activeTab === 'added'
        ? addedEntries
        : ignoredEntries;

  const getDraft = (entry: SmsEntry): EntryDraft => {
    const existing = drafts[entry.id];
    if (existing) return existing;
    return {
      title:
        entry.type === 'debit'
          ? buildExpenseTitleFromSms(entry)
          : buildIncomeTitleFromSms(entry),
      amount: String(entry.amount),
      date: entry.date,
      account: entry.matchedAccount || accounts[0]?.name || '',
      paymentMode: entry.paymentMode,
      category: entry.suggestedCategory || categories[0]?.name || 'Other',
      source: entry.suggestedIncomeSource || 'Other Income',
    };
  };

  const updateDraft = (entry: SmsEntry, patch: Partial<EntryDraft>) => {
    const current = getDraft(entry);
    setDrafts((prev) => ({
      ...prev,
      [entry.id]: { ...current, ...patch },
    }));
  };

  const handleToggleEnabled = async () => {
    setBanner(null);
    const nextEnabled = !smsSettings.enabled;
    if (nextEnabled && isAndroid && !smsPermissionGranted) {
      const granted = await requestAndroidSmsPermission();
      if (!granted) {
        setBanner({
          type: 'error',
          message: 'SMS permission was denied. Enable SMS access in Android App Settings to sync automatically.',
        });
        return;
      }
    }
    await updateSmsSettings({ enabled: nextEnabled });
    setBanner({
      type: 'success',
      message: nextEnabled
        ? 'Mobile SMS auto-detection enabled.'
        : 'Mobile SMS auto-detection paused.',
    });
  };

  const handleToggleAutoAdd = async () => {
    setBanner(null);
    const nextAutoAdd = !smsSettings.autoAdd;
    await updateSmsSettings({ autoAdd: nextAutoAdd });
    setBanner({
      type: 'info',
      message: nextAutoAdd
        ? 'Auto-Add ON: New credit/debit SMS will automatically create Income/Expense entries.'
        : 'Review Queue ON: New credit/debit SMS will wait for your 1-tap confirmation.',
    });
  };

  const handleGrantPermission = async () => {
    setBanner(null);
    const granted = await requestAndroidSmsPermission();
    if (granted) {
      setBanner({
        type: 'success',
        message: 'Android SMS permission granted! You can now sync your inbox.',
      });
    } else {
      setBanner({
        type: 'error',
        message: 'SMS permission not granted. Please allow READ_SMS & RECEIVE_SMS.',
      });
    }
  };

  const handleSyncInbox = async () => {
    setBanner(null);
    try {
      const result = await syncAndroidSmsInbox({ lookbackDays: 14 });
      setBanner({
        type: 'success',
        message: `Scanned ${result.scanned} SMS from last 14 days: ${result.detected} bank entries found (${result.added} auto-added, ${result.queued} queued for review).`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to sync Android SMS inbox.',
      });
    }
  };

  const handleProcessPaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteBody.trim()) return;
    setIsProcessingPaste(true);
    setBanner(null);
    try {
      const res = await processRawSmsMessage(pasteSender.trim() || 'BANK-SMS', pasteBody);
      if (!res.detected) {
        setBanner({
          type: 'error',
          message:
            'Could not detect a completed debit or credit amount in this message. OTPs, promos, and reminders are skipped.',
        });
      } else if (res.status === 'duplicate') {
        setBanner({
          type: 'info',
          message: 'This SMS message was already processed earlier.',
        });
      } else if (res.status === 'added') {
        setBanner({
          type: 'success',
          message: `Detected ${res.entry?.type === 'credit' ? 'Credit → Income' : 'Debit → Expense'} of ${formatINR(res.entry?.amount || 0)} and auto-added it!`,
        });
        setPasteBody('');
        setActiveTab('added');
      } else {
        setBanner({
          type: 'success',
          message: `Detected ${res.entry?.type === 'credit' ? 'Credit (Income)' : 'Debit (Expense)'} of ${formatINR(res.entry?.amount || 0)} and added to Pending Review.`,
        });
        setPasteBody('');
        setActiveTab('pending');
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to process SMS message.',
      });
    } finally {
      setIsProcessingPaste(false);
    }
  };

  const handleApprove = async (entry: SmsEntry) => {
    const draft = getDraft(entry);
    const parsedAmount = parseFloat(draft.amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setBanner({ type: 'error', message: 'Please enter a valid positive amount.' });
      return;
    }
    setBusyId(entry.id);
    setBanner(null);
    try {
      await approveSmsEntry(entry.id, {
        title: draft.title,
        amount: parsedAmount,
        date: draft.date,
        account: draft.account,
        paymentMode: draft.paymentMode,
        category: entry.type === 'debit' ? draft.category : undefined,
        source: entry.type === 'credit' ? draft.source : undefined,
      });
      setBanner({
        type: 'success',
        message: `${entry.type === 'debit' ? 'Expense' : 'Income'} of ${formatINR(parsedAmount)} added and synced to Firebase!`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to add transaction.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleIgnore = async (id: string) => {
    setBusyId(id);
    try {
      await ignoreSmsEntry(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteSmsEntry(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <MessageSquareText className="w-5 h-5 text-blue-600" />
            <span>Mobile SMS &amp; Messenger Auto-Tracker</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically detect bank &amp; UPI credit/debit messages to log Income &amp; Expenses
            {userProfile?.phoneNumber
              ? ` for ${formatPhoneDisplay(userProfile.phoneNumber)}`
              : ''}
          </p>
        </div>

        {isAndroid && (
          <div className="flex flex-wrap items-center gap-2">
            {!smsPermissionGranted ? (
              <button
                onClick={() => void handleGrantPermission()}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer shadow-xs"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Grant SMS Permission</span>
              </button>
            ) : (
              <button
                onClick={() => void handleSyncInbox()}
                disabled={isSmsSyncing}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg cursor-pointer shadow-xs"
              >
                {isSmsSyncing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>{isSmsSyncing ? 'Scanning Inbox...' : 'Sync SMS Inbox'}</span>
              </button>
            )}

            <button
              onClick={() => void openAndroidNotificationSettings()}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer shadow-xs ${
                notificationPermissionGranted
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-800 text-white hover:bg-slate-900'
              }`}
            >
              {notificationPermissionGranted ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
              <span>
                {notificationPermissionGranted
                  ? 'GPay/PhonePe Listener Active'
                  : 'Enable GPay/PhonePe Access'}
              </span>
            </button>
          </div>
        )}
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : banner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-blue-50 border-blue-200 text-blue-800'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : banner.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Automation Settings & Platform Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Messenger &amp; SMS Automation Rules
                </h3>
                <p className="text-xs text-slate-400">
                  Debit alerts map to Expenses; Credit alerts map to Income
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                isAndroid
                  ? smsPermissionGranted
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isAndroid ? (
                smsPermissionGranted ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Android SMS Connected</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Android Permission Needed</span>
                  </>
                )
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Web Mode (Paste SMS)</span>
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Toggle 1: Enable SMS Reader */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-800">Enable Auto-Detection</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Listen for incoming Bank SMS &amp; GPay/PhonePe/Paytm alerts on Android
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={smsSettings.enabled}
                onClick={() => void handleToggleEnabled()}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  smsSettings.enabled ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    smsSettings.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Toggle 2: Auto-add vs Pending Review */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-800">Auto-Add Entries</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {smsSettings.autoAdd
                    ? 'Directly adds Expenses & Income'
                    : 'Holds in Pending Queue for review'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={smsSettings.autoAdd}
                onClick={() => void handleToggleAutoAdd()}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  smsSettings.autoAdd ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    smsSettings.autoAdd ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Default Accounts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Default Expense Account (when SMS has no A/C match)
              </label>
              <select
                value={smsSettings.defaultExpenseAccount || accounts[0]?.name || ''}
                onChange={(e) =>
                  void updateSmsSettings({ defaultExpenseAccount: e.target.value })
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.name}>
                    {acc.name} ({acc.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Default Income Account (when SMS has no A/C match)
              </label>
              <select
                value={smsSettings.defaultIncomeAccount || accounts[0]?.name || ''}
                onChange={(e) =>
                  void updateSmsSettings({ defaultIncomeAccount: e.target.value })
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.name}>
                    {acc.name} ({acc.type})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isAndroid && (
            <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200/70 text-[11px] text-blue-800 leading-relaxed">
              <strong>Note:</strong> Live background SMS inbox reading is active in the{' '}
              <strong>RupeeTrack Android APK</strong> (with <code className="px-1 bg-blue-100 rounded">READ_SMS</code> &amp;{' '}
              <code className="px-1 bg-blue-100 rounded">RECEIVE_SMS</code> permissions). In the web browser, you can paste any bank/UPI SMS on the right to parse and sync it immediately.
            </div>
          )}
        </div>

        {/* Paste / Import SMS Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Paste / Import Bank SMS</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPasteSender('HDFCBK');
                  setPasteBody(
                    'HDFC Bank: Rs 450.00 debited from A/C **4892 on 04-12-26 to VPA swiggy@okaxis (UPI Ref No 433912345678). Avl Bal Rs 1,44,550.00.'
                  );
                }}
                className="text-[10px] font-semibold px-2 py-1 rounded bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
              >
                Sample Debit
              </button>
              <button
                type="button"
                onClick={() => {
                  setPasteSender('SBIINB');
                  setPasteBody(
                    'Your A/c XX1039 is credited with INR 15,000.00 on 04-12-2026 by UPI/433987654321 from CLIENT TECH.'
                  );
                }}
                className="text-[10px] font-semibold px-2 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                Sample Credit
              </button>
            </div>
          </div>

          <form onSubmit={handleProcessPaste} className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Sender ID
              </label>
              <input
                type="text"
                value={pasteSender}
                onChange={(e) => setPasteSender(e.target.value)}
                placeholder="e.g. HDFCBK, SBIINB, ICICIB"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                SMS / Message Text
              </label>
              <textarea
                rows={4}
                required
                value={pasteBody}
                onChange={(e) => setPasteBody(e.target.value)}
                placeholder="Paste bank or UPI credit/debit message here..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={isProcessingPaste || !pasteBody.trim()}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {isProcessingPaste ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Detect &amp; Process Message</span>
            </button>
          </form>
        </div>
      </div>

      {/* Queue & History */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'pending', label: 'Pending Review', count: pendingEntries.length },
                { id: 'added', label: 'Added Transactions', count: addedEntries.length },
                { id: 'ignored', label: 'Ignored', count: ignoredEntries.length },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {activeTab === 'ignored' && ignoredEntries.length > 0 && (
            <button
              onClick={() => void clearIgnoredSmsEntries()}
              className="text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
            >
              Clear All Ignored
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {displayedEntries.length === 0 ? (
            <div className="p-10 text-center text-slate-400">
              <MessageSquareText className="w-10 h-10 mx-auto mb-2 text-slate-300 stroke-1" />
              <p className="text-sm font-semibold text-slate-600">
                No {activeTab} SMS entries
              </p>
              <p className="text-xs mt-1">
                {activeTab === 'pending'
                  ? 'Detected credit/debit alerts waiting for confirmation will appear here.'
                  : 'Sync your Android SMS inbox or paste a bank message above to get started.'}
              </p>
            </div>
          ) : (
            displayedEntries.map((entry) => {
              const isDebit = entry.type === 'debit';
              const draft = getDraft(entry);
              const isBusy = busyId === entry.id;

              return (
                <div key={entry.id} className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/60">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2 rounded-xl shrink-0 ${
                          isDebit
                            ? 'bg-red-100 text-red-600'
                            : 'bg-emerald-100 text-emerald-600'
                        }`}
                      >
                        {isDebit ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : (
                          <ArrowDownLeft className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              isDebit
                                ? 'bg-red-100 text-red-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {isDebit ? 'Debit → Expense' : 'Credit → Income'}
                          </span>
                          <span className="text-xs font-bold text-slate-800">{entry.sender}</span>
                          {entry.accountHint && (
                            <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                              A/C ••{entry.accountHint}
                            </span>
                          )}
                          <span className="text-[11px] text-slate-400">
                            {formatDate(entry.date)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 bg-slate-100/80 px-3 py-2 rounded-lg font-mono leading-relaxed break-words">
                          {entry.body}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <p
                        className={`text-base font-bold ${
                          isDebit ? 'text-red-600' : 'text-emerald-600'
                        }`}
                      >
                        {isDebit ? '-' : '+'}
                        {formatINR(entry.amount)}
                      </p>
                      {entry.linkedRecordId && (
                        <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                          Linked: {entry.linkedRecordId}
                        </p>
                      )}
                    </div>
                  </div>

                  {entry.status === 'pending' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-1 items-end">
                      <div className="lg:col-span-2">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Title
                        </label>
                        <input
                          type="text"
                          value={draft.title}
                          onChange={(e) => updateDraft(entry, { title: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Account
                        </label>
                        <select
                          value={draft.account}
                          onChange={(e) => updateDraft(entry, { account: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {accounts.map((acc) => (
                            <option key={acc.id} value={acc.name}>
                              {acc.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          {isDebit ? 'Category' : 'Income Source'}
                        </label>
                        {isDebit ? (
                          <select
                            value={draft.category}
                            onChange={(e) => updateDraft(entry, { category: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            {categories.map((cat) => (
                              <option key={cat.id} value={cat.name}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <select
                            value={draft.source}
                            onChange={(e) =>
                              updateDraft(entry, { source: e.target.value as IncomeSource })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            {INCOME_SOURCES.map((src) => (
                              <option key={src} value={src}>
                                {src}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Mode
                        </label>
                        <select
                          value={draft.paymentMode}
                          onChange={(e) =>
                            updateDraft(entry, { paymentMode: e.target.value as PaymentMode })
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {PAYMENT_MODES.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApprove(entry)}
                          className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-3 text-xs font-semibold text-white rounded-lg cursor-pointer disabled:opacity-60 ${
                            isDebit
                              ? 'bg-blue-600 hover:bg-blue-700'
                              : 'bg-emerald-600 hover:bg-emerald-700'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>{isDebit ? 'Add Expense' : 'Add Income'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleIgnore(entry.id)}
                          title="Ignore SMS"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        Account: <strong>{entry.matchedAccount || 'N/A'}</strong> • Mode:{' '}
                        <strong>{entry.paymentMode}</strong>
                        {entry.referenceId ? ` • Ref: ${entry.referenceId}` : ''}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(entry.id)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove log</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
