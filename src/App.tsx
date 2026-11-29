import React, { useState, useEffect, useRef } from 'react';
import { WarungProvider, useWarung } from './context/WarungContext';
import { ModalProvider, useModal, useRegisterModal } from './context/ModalContext';
import { Navbar, NavTab } from './components/Navbar';
import { POSView } from './components/POSView';
import { ShoppingListManager } from './components/ShoppingListManager';
import { ReportsView, ReportSubTab } from './components/ReportsView';
import { BookkeepingView } from './components/BookkeepingView';
import { MenuManagementView } from './components/MenuManagementView';
import { CustomersView } from './components/CustomersView';
import { UserManagementView } from './components/UserManagementView';
import { SettingsView } from './components/SettingsView';
import { AuthScreen } from './components/AuthScreen';
import {
  Menu,
  ShoppingCart,
  BarChart3,
  LogOut,
  AlertTriangle,
  X,
  ArrowLeft,
  BookOpen,
  ShoppingBag,
  MoreHorizontal,
  UserPlus,
  Calculator,
  ReceiptText,
  Clock,
} from 'lucide-react';

function MainApp() {
  const { closeTopModal } = useModal();
  const [activeTab, setActiveTab] = useState<NavTab>('pos');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState(false);
  const [menuHistory, setMenuHistory] = useState<NavTab[]>(['pos']);
  const [navNotice, setNavNotice] = useState<string | null>(null);
  const [reportInitialSubTab, setReportInitialSubTab] = useState<ReportSubTab>('profit_loss');
  const [reportRouteSignal, setReportRouteSignal] = useState(0);
  const [nowClock, setNowClock] = useState(() => new Date());

  const activeTabRef = useRef<NavTab>('pos');
  const menuHistoryRef = useRef<NavTab[]>(['pos']);
  const mobileMenuOpenRef = useRef<boolean>(false);
  const showExitConfirmModalRef = useRef<boolean>(false);

  const { isAuthenticated, currentUser, transactions, logout } = useWarung();
  const unpaidBonCount = transactions.filter(t => t.status === 'BELUM_LUNAS').length;

  useEffect(() => {
    const timer = setInterval(() => setNowClock(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Register mobile drawer and exit confirm modal with ModalContext
  useRegisterModal(mobileMenuOpen, () => setMobileMenuOpen(false), 'app-mobile-menu-drawer');
  useRegisterModal(showExitConfirmModal, () => setShowExitConfirmModal(false), 'app-exit-confirm-modal');

  // Keep refs in sync for event listeners
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    menuHistoryRef.current = menuHistory;
  }, [menuHistory]);

  useEffect(() => {
    mobileMenuOpenRef.current = mobileMenuOpen;
  }, [mobileMenuOpen]);

  useEffect(() => {
    showExitConfirmModalRef.current = showExitConfirmModal;
  }, [showExitConfirmModal]);

  const tabTitles: { [key in NavTab]: { title: string } } = {
    pos: { title: 'Kasir POS & Pesanan' },
    shopping: { title: 'Stok & Belanja Bahan' },
    bookkeeping: { title: 'Buku Kas & Laci' },
    reports: { title: 'Laporan & Omset' },
    menu: { title: 'Manajemen Menu & Kategori' },
    customers: { title: 'Mitra & Reseller' },
    users: { title: 'Manajemen Staf' },
    settings: { title: 'Pengaturan Kasir' },
  };

  // Dedicated back action (used by device back button & header back button)
  const handleGoBack = () => {
    if (mobileMenuOpenRef.current) {
      setMobileMenuOpen(false);
      return;
    }

    if (showExitConfirmModalRef.current) {
      setShowExitConfirmModal(false);
      return;
    }

    const closed = closeTopModal();
    if (closed) return;

    const currentHistory = [...menuHistoryRef.current];
    if (currentHistory.length > 1) {
      currentHistory.pop();
      const previousTab = currentHistory[currentHistory.length - 1];

      setMenuHistory(currentHistory);
      menuHistoryRef.current = currentHistory;

      setActiveTab(previousTab);
      activeTabRef.current = previousTab;

      const tabTitle = tabTitles[previousTab]?.title || previousTab;
      setNavNotice(`Kembali ke: ${tabTitle}`);
      setTimeout(() => setNavNotice(null), 1800);

      window.history.pushState({ appState: 'hannabee_active', tab: previousTab }, '', window.location.href);
      return;
    }

    if (activeTabRef.current !== 'pos') {
      setActiveTab('pos');
      activeTabRef.current = 'pos';
      setMenuHistory(['pos']);
      menuHistoryRef.current = ['pos'];
      window.history.pushState({ appState: 'hannabee_active', tab: 'pos' }, '', window.location.href);
      return;
    }

    setShowExitConfirmModal(true);
  };

  // Mobile & Browser Back Button Navigation Handler (HTML5 History API)
  useEffect(() => {
    if (!isAuthenticated) return;

    window.history.replaceState({ appState: 'hannabee_dashboard', tab: 'pos' }, '', window.location.href);
    window.history.pushState({ appState: 'hannabee_active', tab: activeTab }, '', window.location.href);

    const handlePopState = () => {
      if (mobileMenuOpenRef.current) {
        setMobileMenuOpen(false);
        window.history.pushState({ appState: 'hannabee_active', tab: activeTabRef.current }, '', window.location.href);
        return;
      }

      if (showExitConfirmModalRef.current) {
        setShowExitConfirmModal(false);
        window.history.pushState({ appState: 'hannabee_active', tab: activeTabRef.current }, '', window.location.href);
        return;
      }

      const closedModal = closeTopModal();
      if (closedModal) {
        window.history.pushState({ appState: 'hannabee_active', tab: activeTabRef.current }, '', window.location.href);
        return;
      }

      const currentHistory = [...menuHistoryRef.current];
      if (currentHistory.length > 1) {
        currentHistory.pop();
        const previousTab = currentHistory[currentHistory.length - 1];

        setMenuHistory(currentHistory);
        menuHistoryRef.current = currentHistory;

        setActiveTab(previousTab);
        activeTabRef.current = previousTab;

        const tabTitle = tabTitles[previousTab]?.title || previousTab;
        setNavNotice(`Kembali ke: ${tabTitle}`);
        setTimeout(() => setNavNotice(null), 1800);

        window.history.pushState({ appState: 'hannabee_active', tab: previousTab }, '', window.location.href);
        return;
      }

      if (activeTabRef.current !== 'pos') {
        setActiveTab('pos');
        activeTabRef.current = 'pos';
        setMenuHistory(['pos']);
        menuHistoryRef.current = ['pos'];
        window.history.pushState({ appState: 'hannabee_active', tab: 'pos' }, '', window.location.href);
        return;
      }

      setShowExitConfirmModal(true);
      window.history.pushState({ appState: 'hannabee_active', tab: 'pos' }, '', window.location.href);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isAuthenticated, closeTopModal]);

  const handleTabChange = (newTab: NavTab, reportSubTab?: ReportSubTab) => {
    if (newTab === 'reports' && reportSubTab) {
      setReportInitialSubTab(reportSubTab);
      setReportRouteSignal(s => s + 1);
    }

    if (newTab === activeTab) return;

    setActiveTab(newTab);
    activeTabRef.current = newTab;

    setMenuHistory(prev => {
      if (prev[prev.length - 1] === newTab) return prev;
      const updated = [...prev, newTab];
      if (updated.length > 30) updated.shift();
      return updated;
    });

    window.history.pushState({ appState: 'hannabee_active', tab: newTab }, '', window.location.href);
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setMobileMenuOpen(prev => !prev);
    } else {
      setSidebarCollapsed(prev => !prev);
    }
  };

  const handleConfirmExit = () => {
    setShowExitConfirmModal(false);
    logout();
  };

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  const formattedClock = nowClock.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const formattedDate = nowClock.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen w-full bg-[#faf8ff] text-[#131b2e] flex">
      {/* Collapsible Tonal Sidebar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={tab => handleTabChange(tab)}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Layout Wrapper */}
      <div
        id="main-layout-wrapper"
        className={`flex-1 min-w-0 min-h-screen flex flex-col bg-[#faf8ff] transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-0' : 'lg:pl-64'
        }`}
      >
        {/* Top Sticky Header */}
        <header
          id="top-header"
          className="sticky top-0 h-16 bg-[#faf8ff]/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-[#c4c5d7]/30 z-30 px-3 sm:px-6 flex items-center justify-between gap-3 no-print shrink-0"
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              id="btn-sidebar-expand"
              type="button"
              onClick={handleToggleSidebar}
              title="Buka / Tutup Sidebar"
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] transition-colors shrink-0 cursor-pointer"
            >
              <Menu size={20} />
            </button>

            {menuHistory.length > 1 && (
              <button
                id="header-back-btn"
                type="button"
                onClick={handleGoBack}
                className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl bg-[#f2f3ff] hover:bg-[#e2e7ff] text-[#434655] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                title="Kembali ke menu sebelumnya"
              >
                <ArrowLeft size={15} />
                <span className="hidden sm:inline">Kembali</span>
              </button>
            )}

            <div className="min-w-0 flex items-center gap-2.5">
              <h2 className="font-display font-semibold text-sm sm:text-base text-[#131b2e] truncate">
                {tabTitles[activeTab]?.title}
              </h2>
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#004f35] whitespace-nowrap shrink-0">
                <span className="text-[#c4c5d7]">·</span>
                <span>Toko Buka</span>
              </span>
              <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#434655] font-medium tabular-nums whitespace-nowrap shrink-0">
                <span className="text-[#c4c5d7]">·</span>
                <Clock size={14} className="text-[#747686]" />
                <span>{formattedClock} WIB · {formattedDate}</span>
              </div>
            </div>
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              id="header-add-customer-btn"
              type="button"
              onClick={() => handleTabChange('customers')}
              className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus size={16} />
              <span>+ Pelanggan</span>
            </button>

            {activeTab !== 'bookkeeping' ? (
              <button
                id="header-check-drawer-btn"
                type="button"
                onClick={() => handleTabChange('bookkeeping')}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calculator size={16} />
                <span className="hidden md:inline">Cek Laci Kas</span>
                <span className="md:hidden">Laci</span>
              </button>
            ) : (
              <button
                id="header-new-sale-btn"
                type="button"
                onClick={() => handleTabChange('pos')}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl bg-[#1d4ed8] hover:bg-[#0037b0] text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingCart size={16} />
                <span>Kasir POS</span>
              </button>
            )}

            <button
              id="header-unpaid-bon-btn"
              type="button"
              onClick={() => handleTabChange('reports', 'transactions')}
              title={unpaidBonCount > 0 ? `${unpaidBonCount} Nota Kasbon Belum Lunas` : 'Riwayat Nota Transaksi'}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] transition-colors shrink-0 cursor-pointer"
            >
              <ReceiptText size={18} />
              {unpaidBonCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#fea619] ring-2 ring-[#faf8ff]" />
              )}
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={() => handleTabChange('users')}
                title={`${currentUser.name} · Klik untuk kelola pengguna`}
                className="hidden sm:flex w-9 h-9 rounded-full bg-[#0037b0] text-white font-bold text-xs items-center justify-center shrink-0 hover:bg-[#1d4ed8] transition-colors cursor-pointer"
              >
                {currentUser.name.charAt(0).toUpperCase()}
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full bg-[#faf8ff] pb-20 sm:pb-4">
          {activeTab === 'pos' && <POSView />}
          {activeTab === 'shopping' && <ShoppingListManager />}
          {activeTab === 'bookkeeping' && (
            <BookkeepingView onNavigateTab={(tab, sub) => handleTabChange(tab, sub)} />
          )}
          {activeTab === 'reports' && (
            <ReportsView key={reportRouteSignal} initialSubTab={reportInitialSubTab} />
          )}
          {activeTab === 'menu' && <MenuManagementView />}
          {activeTab === 'customers' && <CustomersView />}
          {activeTab === 'users' && <UserManagementView />}
          {activeTab === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#faf8ff]/95 backdrop-blur-md border-t border-[#c4c5d7]/40 px-2 py-1.5 flex items-center justify-around no-print shadow-lg"
      >
        <button
          id="mobile-bottom-nav-pos"
          type="button"
          onClick={() => handleTabChange('pos')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
            activeTab === 'pos'
              ? 'text-[#0037b0] font-bold'
              : 'text-[#434655] hover:text-[#131b2e] font-medium'
          }`}
        >
          <ShoppingCart size={19} className={activeTab === 'pos' ? 'stroke-[2.5]' : ''} />
          <span className="text-[10px] mt-0.5">Kasir</span>
        </button>

        <button
          id="mobile-bottom-nav-shopping"
          type="button"
          onClick={() => handleTabChange('shopping')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
            activeTab === 'shopping'
              ? 'text-[#0037b0] font-bold'
              : 'text-[#434655] hover:text-[#131b2e] font-medium'
          }`}
        >
          <ShoppingBag size={19} className={activeTab === 'shopping' ? 'stroke-[2.5]' : ''} />
          <span className="text-[10px] mt-0.5">Belanja</span>
        </button>

        <button
          id="mobile-bottom-nav-bookkeeping"
          type="button"
          onClick={() => handleTabChange('bookkeeping')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
            activeTab === 'bookkeeping'
              ? 'text-[#0037b0] font-bold'
              : 'text-[#434655] hover:text-[#131b2e] font-medium'
          }`}
        >
          <BookOpen size={19} className={activeTab === 'bookkeeping' ? 'stroke-[2.5]' : ''} />
          <span className="text-[10px] mt-0.5">Buku Kas</span>
        </button>

        <button
          id="mobile-bottom-nav-reports"
          type="button"
          onClick={() => handleTabChange('reports')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
            activeTab === 'reports'
              ? 'text-[#0037b0] font-bold'
              : 'text-[#434655] hover:text-[#131b2e] font-medium'
          }`}
        >
          <BarChart3 size={19} className={activeTab === 'reports' ? 'stroke-[2.5]' : ''} />
          <span className="text-[10px] mt-0.5">Laporan</span>
        </button>

        <button
          id="mobile-bottom-nav-more"
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl text-[#434655] hover:text-[#131b2e] font-medium transition"
        >
          <MoreHorizontal size={19} />
          <span className="text-[10px] mt-0.5">Menu</span>
        </button>
      </nav>

      {/* Confirmation Modal to Exit Application */}
      {showExitConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#131b2e]/50 backdrop-blur-xs p-3 sm:p-4 cursor-pointer overflow-y-auto"
          onClick={() => setShowExitConfirmModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-[#c4c5d7]/40 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 bg-[#0037b0] text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-white/15 text-white flex items-center justify-center">
                  <LogOut size={16} />
                </span>
                <h3 className="font-semibold text-sm">Konfirmasi Keluar Aplikasi</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExitConfirmModal(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#ffdad6] text-[#93000a] flex items-center justify-center mx-auto">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h4 className="font-bold text-[#131b2e] text-sm">
                  Yakin Ingin Keluar dari Aplikasi?
                </h4>
                <p className="text-xs text-[#434655] mt-1">
                  Sesi kasir dan perubahan data Anda telah tersimpan rapi. Anda dapat login kembali kapan saja dengan akun Gmail Anda.
                </p>
              </div>

              <div className="pt-3 grid grid-cols-2 gap-2">
                <button
                  id="cancel-exit-app-btn"
                  type="button"
                  onClick={() => setShowExitConfirmModal(false)}
                  className="w-full py-2 px-3 border border-[#c4c5d7] text-[#131b2e] hover:bg-[#f2f3ff] rounded-xl text-xs font-semibold transition"
                >
                  Batal / Tetap di Kasir
                </button>
                <button
                  id="confirm-exit-app-btn"
                  type="button"
                  onClick={handleConfirmExit}
                  className="w-full py-2 px-3 bg-[#ba1a1a] hover:bg-[#93000a] text-white rounded-xl text-xs font-semibold shadow-xs transition"
                >
                  Ya, Keluar Aplikasi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Notice Toast when Navigating Back to Previous Menu */}
      {navNotice && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#131b2e]/95 text-white px-4 py-2 rounded-full text-xs font-semibold shadow-xl backdrop-blur-xs flex items-center gap-2 border border-white/10 pointer-events-none">
          <ArrowLeft size={14} className="text-[#fea619]" />
          <span>{navNotice}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <WarungProvider>
      <ModalProvider>
        <MainApp />
      </ModalProvider>
    </WarungProvider>
  );
}
