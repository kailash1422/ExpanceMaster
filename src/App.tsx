import React, { useState } from 'react';
import { FinancialProvider } from './context/FinancialContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopNavbar } from './components/layout/TopNavbar';
import { DashboardView } from './components/dashboard/DashboardView';
import { ExpensesView } from './components/expenses/ExpensesView';
import { IncomeView } from './components/income/IncomeView';
import { LendingView } from './components/lending/LendingView';
import { BorrowingView } from './components/borrowing/BorrowingView';
import { RecurringView } from './components/recurring/RecurringView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { QuickAddModal } from './components/common/QuickAddModal';
import { RecoveryModal } from './components/lending/RecoveryModal';

export const MainApp: React.FC = () => {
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

          {activeTab === 'reports' && <ReportsView />}

          {activeTab === 'settings' && <SettingsView />}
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

export default function App() {
  return (
    <FinancialProvider>
      <MainApp />
    </FinancialProvider>
  );
}
