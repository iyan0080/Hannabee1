import React, { useState } from 'react';
import { useWarung } from '../context/WarungContext';
import { ProfitLossReport } from './ProfitLossReport';
import { ExpensesView } from './ExpensesView';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { DailyMenuSalesReport } from './DailyMenuSalesReport';
import { TransactionsView } from './TransactionsView';
import {
  FileSpreadsheet,
  TrendingUp,
  Receipt,
  UtensilsCrossed,
  ArrowDownCircle,
} from 'lucide-react';

export type ReportSubTab = 'profit_loss' | 'expenses' | 'daily_menu_sales' | 'analytics' | 'transactions';

interface ReportsViewProps {
  initialSubTab?: ReportSubTab;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ initialSubTab = 'profit_loss' }) => {
  const [activeSubTab, setActiveSubTab] = useState<ReportSubTab>(initialSubTab);
  const { transactions } = useWarung();

  const unpaidDebtCount = transactions.filter(t => t.status === 'BELUM_LUNAS').length;

  const subTabs = [
    {
      id: 'profit_loss' as ReportSubTab,
      label: 'Laba Rugi',
      desc: 'Omzet, HPP, Laba Kotor & Bersih',
      icon: <FileSpreadsheet size={16} />,
      color: 'text-blue-600',
    },
    {
      id: 'expenses' as ReportSubTab,
      label: 'Beban Pengeluaran',
      desc: 'Catat Biaya Operasional, Belanja Bahan & Listrik',
      icon: <ArrowDownCircle size={16} />,
      color: 'text-rose-600',
    },
    {
      id: 'daily_menu_sales' as ReportSubTab,
      label: 'Penjualan Menu & Varian',
      desc: 'Laporan Penjualan Harian per Menu & Varian',
      icon: <UtensilsCrossed size={16} />,
      color: 'text-amber-600',
    },
    {
      id: 'analytics' as ReportSubTab,
      label: 'Analitik Penjualan',
      desc: 'Grafik Tren, Jam Ramai & Menu Terlaris',
      icon: <TrendingUp size={16} />,
      color: 'text-emerald-600',
    },
    {
      id: 'transactions' as ReportSubTab,
      label: 'Riwayat Transaksi',
      desc: 'Nota Penjualan, Struk WA & Kasbon',
      icon: <Receipt size={16} />,
      color: 'text-amber-600',
      badge: unpaidDebtCount > 0 ? `${unpaidDebtCount} Bon` : undefined,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Sub-Navigation Header Bar */}
      <div className="bg-white/95 backdrop-blur-md border-b border-[#c4c5d7]/30 sticky top-16 z-20 shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6">
          <div className="flex space-x-1.5 overflow-x-auto py-2.5 scrollbar-none">
            {subTabs.map(tab => {
              const isActive = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`report-tab-${tab.id}`}
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-[#1d4ed8] text-white shadow-xs'
                      : 'text-[#434655] hover:text-[#131b2e] hover:bg-[#eaedff]'
                  }`}
                >
                  <span className={isActive ? 'text-white' : 'text-[#434655]'}>
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                        isActive ? 'bg-white/20 text-white' : 'bg-[#fea619] text-[#2a1700]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sub-view Content */}
      <div className="pb-10">
        {activeSubTab === 'profit_loss' && <ProfitLossReport />}
        {activeSubTab === 'expenses' && <ExpensesView />}
        {activeSubTab === 'daily_menu_sales' && <DailyMenuSalesReport />}
        {activeSubTab === 'analytics' && <AnalyticsDashboard />}
        {activeSubTab === 'transactions' && <TransactionsView />}
      </div>
    </div>
  );
};
