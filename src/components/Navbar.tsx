import React from 'react';
import { useWarung } from '../context/WarungContext';
import {
  Store,
  PanelLeftClose,
  X,
  ShoppingCart,
  ClipboardList,
  BookOpen,
  BarChart3,
  UtensilsCrossed,
  Users,
  UserCheck,
  Settings,
  RefreshCw,
  LogOut,
} from 'lucide-react';

export type NavTab =
  | 'pos'
  | 'shopping'
  | 'bookkeeping'
  | 'reports'
  | 'menu'
  | 'customers'
  | 'users'
  | 'settings';

interface NavbarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  mobileMenuOpen,
  setMobileMenuOpen,
  sidebarCollapsed,
  setSidebarCollapsed,
}) => {
  const {
    storeSettings,
    syncState,
    syncWithCloud,
    transactions,
    cart,
    customers,
    products,
    currentUser,
    users,
    shoppingItems,
    logout,
  } = useWarung();

  const unpaidCount = transactions.filter(t => t.status === 'BELUM_LUNAS').length;
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalDepositAll = customers.reduce((sum, c) => sum + (c.depositBalance || 0), 0);
  const pendingShoppingCount = shoppingItems.filter(s => s.status !== 'PURCHASED').length;
  const lowStockCount = products.filter(p => !p.isArchived && p.stock <= 5).length;

  const activeMenuCount = products.filter(p => !p.isArchived).length;

  const navSections: {
    sectionTitle: string;
    items: {
      id: NavTab;
      label: string;
      icon: React.ReactNode;
      badge?: string;
      badgeTone?: 'amber' | 'error' | 'default' | 'neutral';
      liveDot?: boolean;
    }[];
  }[] = [
    {
      sectionTitle: 'Operasional',
      items: [
        {
          id: 'pos',
          label: 'Kasir POS',
          icon: <ShoppingCart size={19} />,
          badge: cartItemCount > 0 ? `${cartItemCount}` : undefined,
          badgeTone: 'amber',
        },
        {
          id: 'bookkeeping',
          label: 'Buku Kas & Laci',
          icon: <BookOpen size={19} />,
          liveDot: true,
        },
        {
          id: 'reports',
          label: 'Laporan & Omset',
          icon: <BarChart3 size={19} />,
          badge: unpaidCount > 0 ? `${unpaidCount} Bon` : undefined,
          badgeTone: 'amber',
        },
        {
          id: 'shopping',
          label: 'Stok & Belanja',
          icon: <ClipboardList size={19} />,
          badge:
            pendingShoppingCount > 0
              ? `${pendingShoppingCount}`
              : lowStockCount > 0
              ? 'Menipis'
              : undefined,
          badgeTone: pendingShoppingCount > 0 || lowStockCount > 0 ? 'error' : 'default',
        },
      ],
    },
    {
      sectionTitle: 'Pengelolaan',
      items: [
        {
          id: 'menu',
          label: 'Menu & Kategori',
          icon: <UtensilsCrossed size={19} />,
          badge: `${activeMenuCount} Menu`,
          badgeTone: 'neutral',
        },
        {
          id: 'customers',
          label: 'Mitra & Reseller',
          icon: <Users size={19} />,
          badge: totalDepositAll > 0 ? 'Deposit' : undefined,
          badgeTone: 'default',
        },
        {
          id: 'users',
          label: 'Manajemen Staf',
          icon: <UserCheck size={19} />,
          badge: users.length > 0 ? `${users.length}` : undefined,
          badgeTone: 'amber',
        },
        {
          id: 'settings',
          label: 'Pengaturan Aplikasi',
          icon: <Settings size={19} />,
        },
      ],
    },
  ];

  const handleNavClick = (id: NavTab) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Collapsible Sidebar (Tablet & Desktop md+, Drawer on Mobile) */}
      <aside
        id="app-sidebar"
        className={`fixed inset-y-0 left-0 w-64 bg-[#f2f3ff] text-[#131b2e] shadow-[0_1px_8px_rgba(0,0,0,0.06)] border-r border-[#c4c5d7]/40 z-50 flex flex-col justify-between p-3 transition-transform duration-200 ease-out no-print ${
          mobileMenuOpen
            ? 'translate-x-0'
            : sidebarCollapsed
            ? '-translate-x-full'
            : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Top Brand + Navigation */}
        <div className="flex flex-col gap-4 min-h-0 flex-1">
          {/* Brand Header */}
          <div className="flex items-center gap-2 px-1 pt-0.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-[#0037b0] text-white flex items-center justify-center shadow-sm shrink-0">
                <Store size={20} />
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-display font-semibold text-base text-[#131b2e] truncate leading-tight">
                  {storeSettings.storeName ? `${storeSettings.storeName} POS` : 'HannaBee POS'}
                </span>
                <div className="flex items-center mt-0.5">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#ffddb8] text-[#2a1700] text-[10px] font-semibold uppercase tracking-wider">
                    Warung Mandiri
                  </span>
                </div>
              </div>
            </div>

            {/* Tablet & Desktop Collapse Button */}
            <button
              id="btn-sidebar-collapse"
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="Sembunyikan Sidebar"
              className="hidden md:flex w-8 h-8 rounded-lg bg-[#eaedff] hover:bg-[#e2e7ff] text-[#434655] items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <PanelLeftClose size={18} />
            </button>

            {/* Mobile Close Button */}
            {mobileMenuOpen && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                title="Tutup Menu"
                className="md:hidden w-8 h-8 rounded-lg bg-[#eaedff] hover:bg-[#e2e7ff] text-[#434655] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X size={18} />
              </button>
            )}
          </div>

          {/* Navigation List */}
          <nav className="flex-1 overflow-y-auto space-y-1 pr-0.5">
            {navSections.map((sec, secIdx) => (
              <div key={sec.sectionTitle} className={secIdx > 0 ? 'pt-3 mt-2 border-t border-[#c4c5d7]/35 space-y-1' : 'space-y-1'}>
                <div className="px-3 pb-1 text-[11px] uppercase tracking-wider text-[#434655] font-semibold">
                  {sec.sectionTitle}
                </div>
                {sec.items.map(item => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`sidebar-nav-${item.id}`}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all min-h-[44px] text-left cursor-pointer ${
                        isActive
                          ? 'bg-[#1d4ed8] text-white font-semibold shadow-sm'
                          : 'text-[#434655] hover:bg-[#e2e7ff] hover:text-[#131b2e] font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`shrink-0 ${isActive ? 'text-white' : 'text-[#434655]'}`}>
                          {item.icon}
                        </span>
                        <span className="text-sm truncate whitespace-nowrap">{item.label}</span>
                      </div>

                      {item.badge ? (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : item.badgeTone === 'amber'
                              ? 'bg-[#ffddb8] text-[#2a1700] font-bold'
                              : item.badgeTone === 'error'
                              ? 'bg-[#ffdad6] text-[#93000a] font-bold'
                              : item.badgeTone === 'neutral'
                              ? 'bg-[#eaedff] text-[#131b2e]'
                              : 'bg-[#eaedff] text-[#434655]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : item.liveDot ? (
                        <span className="w-2 h-2 rounded-full bg-[#4edea3] shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Cloud Status + Logged-in User Card */}
        <div className="flex flex-col gap-2 pt-2.5 mt-2 bg-white/85 rounded-xl p-2.5 shadow-[0_1px_8px_rgba(0,0,0,0.03)] border border-[#c4c5d7]/30 shrink-0">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  syncState.status === 'synced'
                    ? 'bg-[#006a48]'
                    : syncState.status === 'offline'
                    ? 'bg-[#747686]'
                    : 'bg-[#fea619] animate-pulse'
                }`}
              />
              <span
                className={`text-[11px] font-semibold truncate ${
                  syncState.status === 'synced'
                    ? 'text-[#004f35]'
                    : syncState.status === 'offline'
                    ? 'text-[#747686]'
                    : 'text-[#855300]'
                }`}
              >
                {syncState.status === 'synced'
                  ? 'Cloud Online · Siap Transaksi'
                  : syncState.status === 'offline'
                  ? 'Mode Offline'
                  : 'Menyinkronkan Cloud...'}
              </span>
            </div>

            <button
              id="sidebar-sync-now-btn"
              type="button"
              onClick={() => syncWithCloud()}
              disabled={syncState.isSyncing}
              className="p-1 text-[#434655] hover:text-[#0037b0] hover:bg-[#eaedff] rounded-lg transition-colors shrink-0 cursor-pointer"
              title="Sinkronkan Data ke Cloud"
            >
              <RefreshCw size={13} className={syncState.isSyncing ? 'animate-spin text-[#0037b0]' : ''} />
            </button>
          </div>

          {currentUser && (
            <div className="flex items-center justify-between pt-1.5 border-t border-[#c4c5d7]/30 gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#0037b0] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold text-[#131b2e] truncate">
                    {currentUser.name}
                  </span>
                  <span className="text-[11px] text-[#434655] truncate">
                    {currentUser.role || 'Owner / Kasir'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleNavClick('settings')}
                  title="Pengaturan Cepat"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#434655] hover:bg-[#e2e7ff] hover:text-[#131b2e] transition-colors cursor-pointer"
                >
                  <Settings size={16} />
                </button>
                <button
                  id="sidebar-logout-btn"
                  type="button"
                  onClick={() => {
                    if (window.confirm('Yakin ingin keluar dari akun?')) {
                      logout();
                    }
                  }}
                  title="Keluar Akun"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#434655] hover:bg-[#ffdad6] hover:text-[#93000a] transition-colors cursor-pointer"
                >
                  <LogOut size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-[#131b2e]/40 backdrop-blur-xs z-40 md:hidden"
        />
      )}
    </>
  );
};
