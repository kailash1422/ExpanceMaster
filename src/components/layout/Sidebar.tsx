import React from 'react';
import {
  LayoutDashboard,
  Receipt,
  TrendingUp,
  HandCoins,
  Landmark,
  CalendarClock,
  BarChart3,
  Sliders,
  X,
  CreditCard,
  LogOut,
  Building2,
  MessageSquareText,
} from 'lucide-react';
import logoImg from '../../assets/rupeetrack-logo.png';
import { useAuth } from '../../context/AuthContext';
import { useFinancial } from '../../context/FinancialContext';
import { formatPhoneDisplay } from '../../utils/phone';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpen,
  setIsOpen,
}) => {
  const { user, userProfile, logout } = useAuth();
  const { accounts, lendings, borrowings, recurring, smsEntries } = useFinancial();

  const displayName =
    userProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'User';
  const email = userProfile?.email || user?.email || '';
  const phoneDisplay = formatPhoneDisplay(userProfile?.phoneNumber);
  const initials = getInitials(displayName, email);

  // Badges calculation
  const pendingSmsCount = smsEntries.filter((s) => s.status === 'pending').length;
  const pendingLendingsCount = lendings.filter(
    (l) => l.status === 'Pending' || l.status === 'Partially Received' || l.status === 'Overdue'
  ).length;

  const pendingBorrowingsCount = borrowings.filter(
    (b) => b.status === 'Pending' || b.status === 'Partially Repaid' || b.status === 'Overdue'
  ).length;

  const activeRecurringCount = recurring.filter((r) => r.status === 'Active').length;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'expenses', label: 'Daily Expenses', icon: Receipt },
    { id: 'income', label: 'Income & Credits', icon: TrendingUp },
    {
      id: 'lending',
      label: 'Money Given (Lent)',
      icon: HandCoins,
      badge: pendingLendingsCount > 0 ? pendingLendingsCount : undefined,
      badgeColor: 'bg-amber-100 text-amber-700',
    },
    {
      id: 'borrowing',
      label: 'Money Taken (Borrowed)',
      icon: Landmark,
      badge: pendingBorrowingsCount > 0 ? pendingBorrowingsCount : undefined,
      badgeColor: 'bg-purple-100 text-purple-700',
    },
    {
      id: 'recurring',
      label: 'Recurring & EMI',
      icon: CalendarClock,
      badge: activeRecurringCount > 0 ? activeRecurringCount : undefined,
      badgeColor: 'bg-blue-100 text-blue-700',
    },
    {
      id: 'accounts',
      label: 'Banks & Accounts',
      icon: Building2,
      badge: accounts.length > 0 ? accounts.length : undefined,
      badgeColor: 'bg-slate-800 text-slate-300',
    },
    {
      id: 'sms',
      label: 'SMS Auto-Tracker',
      icon: MessageSquareText,
      badge: pendingSmsCount > 0 ? pendingSmsCount : undefined,
      badgeColor: 'bg-emerald-100 text-emerald-700',
    },
    { id: 'reports', label: 'Reports & Health', icon: BarChart3 },
    { id: 'settings', label: 'Accounts & Database', icon: Sliders },
  ];

  const handleSelectTab = (id: string) => {
    setActiveTab(id);
    if (window.innerWidth < 1024) {
      setIsOpen(false);
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 flex flex-col transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <img
              src={logoImg}
              alt="RupeeTrack Logo"
              className="w-10 h-10 rounded-xl object-cover shadow-md shadow-blue-500/20 ring-1 ring-white/10"
            />
            <div>
              <h1 className="text-base font-bold text-white tracking-tight">RupeeTrack</h1>
              <p className="text-[11px] text-blue-400 font-medium">Personal Finance System</p>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Main Menu
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      isActive ? 'bg-white text-blue-700' : item.badgeColor
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* System Summary Quick Pill */}
        <div className="p-4 m-3 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs text-slate-300">
          <div className="flex items-center gap-2 mb-1.5 text-slate-200 font-medium">
            <CreditCard className="w-3.5 h-3.5 text-blue-400" />
            <span>Currency: INR (₹)</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Format: Indian numbering (₹1,50,000) &amp; DD-MM-YYYY dates.
          </p>
        </div>

        {/* Profile Card Footer */}
        <div className="p-3 border-t border-slate-800 flex items-center gap-3 bg-slate-900/60">
          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white text-xs font-bold ring-2 ring-blue-500/30 shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-white truncate">{displayName}</p>
            <p className="text-[11px] text-emerald-400 font-medium truncate">
              {phoneDisplay || email || 'Firebase Cloud Sync'}
            </p>
          </div>
          <button
            onClick={() => void logout()}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </>
  );
};
