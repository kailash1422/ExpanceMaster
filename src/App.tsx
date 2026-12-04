import React, { useState } from 'react';
import { Loader2, AlertTriangle } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FinancialProvider, useFinancial } from './context/FinancialContext';
import { AuthView } from './components/auth/AuthView';
import { Sidebar } from './components/layout/Sidebar';
import { TopNavbar } from './components/layout/TopNavbar';
import { DashboardView } from './components/dashboard/DashboardView';
import { ExpensesView } from './components/expenses/ExpensesView';
import { IncomeView } from './components/income/IncomeView';
import { LendingView } from './components/lending/LendingView';
import { BorrowingView } from './components/borrowing/BorrowingView';
import { RecurringView } from './components/recurring/RecurringView';
import { ReportsView } from './components/reports/ReportsView';
import { BankAccountsView } from './components/accounts/BankAccountsView';
import { SmsTrackerView } from './components/sms/SmsTrackerView';
import { SettingsView } from './components/settings/SettingsView';
import { QuickAddModal } from './components/common/QuickAddModal';
import { RecoveryModal } from './components/lending/RecoveryModal';

export const MainApp: React.FC = () => {
  const { isDataLoading, syncError } = useFinancial();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [globalRecoveryLendingId, setGlobalRecoveryLendingId] = useState<string | null>(null);

  const handleOpenRecoveryModal = (lendingId: string) => {
    setGlobalRecoveryLendingId(lendingId);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex text-slate-800 antialiased selection:bg-blue-600 selection:text-white">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <TopNavbar
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onOpenQuickAdd={() => setIsQuickAddOpen(true)}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />

        {/* View Content */}
        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {syncError && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div>
                <p className="font-semibold">Firebase Sync Error</p>
                <p className="mt-0.5">{syncError}</p>
              </div>
            </div>
          )}

          {isDataLoading ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-3" />
              <p className="text-sm font-semibold text-slate-700">
                Loading your Firebase financial database...
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Syncing accounts, transactions, loans, and recurring EMIs
              </p>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onOpenQuickAdd={() => setIsQuickAddOpen(true)}
                  onOpenRecoveryModal={handleOpenRecoveryModal}
                />
              )}

              {activeTab === 'expenses' && <ExpensesView />}

              {activeTab === 'income' && <IncomeView />}

              {activeTab === 'lending' && <LendingView />}

              {activeTab === 'borrowing' && <BorrowingView />}

              {activeTab === 'recurring' && <RecurringView />}

              {activeTab === 'accounts' && <BankAccountsView />}

              {activeTab === 'sms' && <SmsTrackerView />}

              {activeTab === 'reports' && <ReportsView />}

              {activeTab === 'settings' && <SettingsView />}
            </>
          )}
        </main>
      </div>

      {/* Global Quick Add Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
      />

      {/* Global Recovery Modal (Triggerable from Dashboard) */}
      <RecoveryModal
        isOpen={!!globalRecoveryLendingId}
        onClose={() => setGlobalRecoveryLendingId(null)}
        lendingId={globalRecoveryLendingId}
      />
    </div >
  );
};

  const AuthGate: React.FC = () => {
    const { user, authLoading, isFirebaseConfigured } = useAuth();

    if (authLoading) {
      return (
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white p-6">
          <Loader2 className="w-9 h-9 text-blue-500 animate-spin mb-3" />
          <p className="text-sm font-semibold">Connecting to RupeeTrack Cloud...</p>
          <p className="text-xs text-slate-400 mt-1">Verifying your Firebase session</p>
        </div>
      );
    }

    if (!isFirebaseConfigured || !user) {
      return <AuthView />;
    }

    return (
        <FinancialProvider key={user.uid}>
          <MainApp />
        </FinancialProvider>
        );
};

        export default function App() {
  return (
        <AuthProvider>
          <AuthGate />
        </AuthProvider>
        );
}
