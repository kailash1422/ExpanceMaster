import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Bell,
  Plus,
  Calendar,
  CheckCheck,
  AlertTriangle,
  Info,
  Clock,
  ExternalLink,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  Settings,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinancial } from '../../context/FinancialContext';
import { formatDate } from '../../utils/formatters';
import { formatPhoneDisplay } from '../../utils/phone';
import logoImg from '../../assets/rupeetrack-logo.png';

interface TopNavbarProps {
  onToggleSidebar: () => void;
  onOpenQuickAdd: () => void;
  onNavigateTab: (tab: string) => void;
}

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  onToggleSidebar,
  onOpenQuickAdd,
  onNavigateTab,
}) => {
  const { user, userProfile, logout } = useAuth();
  const { notifications, markNotificationRead, clearNotifications, syncStatus } = useFinancial();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const displayName =
    userProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'User';
  const email = userProfile?.email || user?.email || '';
  const initials = getInitials(displayName, email);

  // Current formatted date in DD-MM-YYYY
  const today = new Date();
  const dayName = today.toLocaleDateString('en-US', { weekday: 'short' });
  const formattedToday = `${dayName}, ${formatDate(today.toISOString().split('T')[0])}`;

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = (tab?: string, id?: string) => {
    if (id) markNotificationRead(id);
    if (tab) onNavigateTab(tab);
    setShowNotifications(false);
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between sticky top-0 z-30">
        {/* Left section: Hamburger, Today's Date, Sync Pill */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
            aria-label="Toggle Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <img
            src={logoImg}
            alt="RupeeTrack"
            className="w-7 h-7 rounded-lg object-cover lg:hidden shadow-2xs"
          />

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>{formattedToday}</span>
          </div>

          {/* Firebase Sync Status */}
          <div
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${syncStatus === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : syncStatus === 'syncing'
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            title="Firebase Cloud Firestore Status"
          >
            {syncStatus === 'syncing' ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Syncing...</span>
              </>
            ) : syncStatus === 'error' ? (
              <>
                <CloudOff className="w-3 h-3" />
                <span>Sync Error</span>
              </>
            ) : (
              <>
                <Cloud className="w-3 h-3" />
                <span>Cloud Synced</span>
              </>
            )}
          </div>
        </div>

        {/* Right section: Quick Add, Notifications, Profile */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Quick Add Button */}
          <button
            onClick={onOpenQuickAdd}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-lg transition-colors shadow-xs shadow-blue-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Transaction</span>
            <span className="sm:hidden">Add</span>
          </button>

          {/* Notifications Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setShowNotifications((prev) => !prev)}
              className="relative p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="flex items-center justify-between p-3.5 border-b border-slate-100 bg-slate-50">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Notifications &amp; Reminders
                    </h4>
                    {unreadCount > 0 && (
                      <span className="text-[10px] bg-red-100 text-red-700 font-bold px-1.5 py-0.5 rounded-full">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={clearNotifications}
                      className="flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      <Clock className="w-8 h-8 mx-auto mb-2 text-slate-300 stroke-1" />
                      No active alerts or reminders right now.
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => handleNotificationClick(notif.linkTab, notif.id)}
                        className={`p-3 text-left transition-colors cursor-pointer hover:bg-slate-50 flex items-start gap-3 ${notif.read ? 'opacity-70 bg-white' : 'bg-blue-50/40'
                          }`}
                      >
                        <div
                          className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${notif.type === 'danger'
                              ? 'bg-red-100 text-red-600'
                              : notif.type === 'warning'
                                ? 'bg-amber-100 text-amber-600'
                                : 'bg-blue-100 text-blue-600'
                            }`}
                        >
                          {notif.type === 'danger' ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : notif.type === 'warning' ? (
                            <Clock className="w-3.5 h-3.5" />
                          ) : (
                            <Info className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-slate-800 truncate">
                              {notif.title}
                            </p>
                            <span className="text-[10px] text-slate-400">
                              {formatDate(notif.date)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                            {notif.message}
                          </p>
                          {notif.linkTab && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 mt-1">
                              Go to module <ExternalLink className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

            {/* User Profile Dropdown */}
            <div className="relative pl-2 border-l border-slate-200" ref={profileRef}>
              <button
                onClick={() => setShowProfileMenu((prev) => !prev)}
                className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs ring-2 ring-blue-500/20">
                  {initials}
                </div>
                <div className="hidden md:block text-left max-w-[140px]">
                  <p className="text-xs font-bold text-slate-800 leading-tight truncate">
                    {displayName}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">{email || 'INR (₹) Account'}</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                  <div className="p-3.5 border-b border-slate-100 bg-slate-50">
                    <p className="text-xs font-bold text-slate-800 truncate">{displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{email}</p>
                    {userProfile?.phoneNumber && (
                      <p className="text-[11px] text-blue-600 font-medium truncate mt-0.5">
                        {formatPhoneDisplay(userProfile.phoneNumber)}
                      </p>
                    )}
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      onClick={() => {
                        onNavigateTab('settings');
                        setShowProfileMenu(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-500" />
                      <span>Account &amp; Database</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        void logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        );
};
