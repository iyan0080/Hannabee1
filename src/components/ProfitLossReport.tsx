import React, { useState, useMemo } from 'react';
import { useWarung } from '../context/WarungContext';
import { formatRupiah, formatDateOnly } from '../utils/format';
import { exportProfitLossToExcel, exportProfitLossToPDF } from '../utils/exportData';
import {
  FileSpreadsheet,
  FileText,
  Calendar,
  DollarSign,
  TrendingUp,
  ArrowDownCircle,
  Percent,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';
import { ExpenseCategory } from '../types';

type PeriodFilter = 'today' | 'last7' | 'this_month' | 'last_month' | 'all' | 'custom';

export const ProfitLossReport: React.FC = () => {
  const { calculateProfitLoss, storeSettings } = useWarung();

  // Period State
  const [period, setPeriod] = useState<PeriodFilter>('this_month');
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    return new Date().toISOString().slice(0, 10);
  });

  // Calculate dates based on period selection
  const { startDate, endDate, periodLabel } = useMemo(() => {
    const now = new Date();
    let start = new Date();
    let end = new Date();
    let label = 'Bulan Ini';

    if (period === 'today') {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      label = 'Hari Ini (' + formatDateOnly(start.toISOString()) + ')';
    } else if (period === 'last7') {
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      label = '7 Hari Terakhir';
    } else if (period === 'this_month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      label = start.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    } else if (period === 'last_month') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      label = start.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    } else if (period === 'all') {
      start = new Date(2020, 0, 1);
      end = new Date(2030, 11, 31);
      label = 'Seluruh Waktu (Semua Transaksi)';
    } else if (period === 'custom') {
      const parsedStart = customStartDate
        ? new Date(customStartDate + 'T00:00:00')
        : new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      const parsedEnd = customEndDate
        ? new Date(customEndDate + 'T23:59:59')
        : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      start = isNaN(parsedStart.getTime()) ? new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0) : parsedStart;
      end = isNaN(parsedEnd.getTime()) ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59) : parsedEnd;
      label = `${formatDateOnly(start.toISOString())} s/d ${formatDateOnly(end.toISOString())}`;
    }

    return { startDate: start, endDate: end, periodLabel: label };
  }, [period, customStartDate, customEndDate]);

  // Financial summary
  const summary = useMemo(() => {
    return calculateProfitLoss(startDate, endDate, periodLabel);
  }, [calculateProfitLoss, startDate, endDate, periodLabel]);

  // Export handlers
  const handleExportExcel = () => {
    exportProfitLossToExcel(summary, storeSettings);
  };

  const handleExportPDF = () => {
    exportProfitLossToPDF(summary, storeSettings);
  };

  const [copiedWa, setCopiedWa] = useState(false);
  const handleCopyWhatsAppSummary = () => {
    let text = `*LAPORAN LABA RUGI - ${storeSettings.storeName.toUpperCase()}*\n`;
    text += `Periode: ${periodLabel}\n`;
    text += `Dicetak: ${new Date().toLocaleDateString('id-ID')}\n\n`;
    text += `💰 *Pendapatan Bersih:* ${formatRupiah(summary.totalRevenue)}\n`;
    text += `📦 *Beban Pokok (HPP):* -${formatRupiah(summary.totalCostOfGoods)}\n`;
    text += `📈 *Laba Kotor:* ${formatRupiah(summary.grossProfit)} (${summary.grossProfitMargin.toFixed(1)}%)\n\n`;
    text += `📋 *Beban Operasional:* -${formatRupiah(summary.totalExpenses)}\n`;
    text += `💵 *Laba Bersih:* ${formatRupiah(summary.netProfit)} (${summary.netProfitMargin.toFixed(1)}%)\n\n`;
    text += `_Dihasilkan otomatis oleh POS ${storeSettings.storeName}_`;

    navigator.clipboard.writeText(text).then(() => {
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2500);
    });
  };

  const isNetProfitPositive = summary.netProfit >= 0;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-5">
      
      {/* Header & Export Actions */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#c4c5d7]/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[#006a48]/15 text-[#004f35] flex items-center justify-center font-bold">
              📊
            </span>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#131b2e]">
              Laporan Laba Rugi (Income Statement)
            </h2>
          </div>
          <p className="text-xs text-[#434655] mt-1">
            Periode: <span className="font-semibold text-[#131b2e]">{periodLabel}</span>
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex flex-col gap-1.5 w-full sm:w-48 shrink-0">
          <button
            id="export-pl-excel-btn"
            onClick={handleExportExcel}
            className="w-full px-3 py-1.5 bg-[#f2f3ff] text-[#131b2e] hover:bg-[#e2e7ff] rounded-xl text-xs font-semibold flex items-center justify-center sm:justify-start gap-2 shadow-2xs transition cursor-pointer"
          >
            <FileSpreadsheet size={14} className="text-[#004f35] shrink-0" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>

          <button
            id="export-pl-pdf-btn"
            onClick={handleExportPDF}
            className="w-full px-3 py-1.5 bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-xl text-xs font-semibold flex items-center justify-center sm:justify-start gap-2 shadow-2xs transition cursor-pointer"
          >
            <FileText size={14} className="text-white/90 shrink-0" />
            <span>Cetak PDF Laporan</span>
          </button>

          <button
            id="export-pl-copy-wa-btn"
            onClick={handleCopyWhatsAppSummary}
            className="w-full px-3 py-1.5 bg-[#006a48] hover:bg-[#004f35] text-white rounded-xl text-xs font-semibold flex items-center justify-center sm:justify-start gap-2 shadow-2xs transition cursor-pointer"
            title="Salin ringkasan Laba Rugi ke WhatsApp"
          >
            {copiedWa ? <Check size={14} className="shrink-0" /> : <Copy size={14} className="shrink-0" />}
            <span>{copiedWa ? 'Tersalin!' : 'Salin ke WA'}</span>
          </button>
        </div>
      </div>

      {/* Period Filter Selector */}
      <div className="bg-white p-3.5 rounded-2xl border border-[#c4c5d7]/30 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#131b2e]">
          <Calendar size={15} className="text-[#0037b0]" />
          <span>Pilih Rentang Periode Laporan:</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'today', label: 'Hari Ini' },
            { id: 'last7', label: '7 Hari Terakhir' },
            { id: 'this_month', label: 'Bulan Ini' },
            { id: 'last_month', label: 'Bulan Lalu' },
            { id: 'all', label: 'Semua Periode' },
            { id: 'custom', label: 'Pilih Tanggal Manual' },
          ].map(btn => (
            <button
              key={btn.id}
              id={`filter-period-${btn.id}`}
              onClick={() => setPeriod(btn.id as PeriodFilter)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                period === btn.id
                  ? 'bg-[#1d4ed8] text-white shadow-xs'
                  : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#e2e7ff] hover:text-[#131b2e]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {/* Custom Date Picker */}
        {period === 'custom' && (
          <div className="pt-2 flex flex-wrap items-center gap-3 border-t border-[#c4c5d7]/30 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#434655] font-semibold">Dari Tanggal:</span>
              <input
                id="pl-start-date"
                type="date"
                value={customStartDate}
                onChange={e => setCustomStartDate(e.target.value)}
                className="px-2.5 py-1 bg-white border border-[#c4c5d7] rounded-lg text-xs tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#434655] font-semibold">Sampai Tanggal:</span>
              <input
                id="pl-end-date"
                type="date"
                value={customEndDate}
                onChange={e => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1 bg-white border border-[#c4c5d7] rounded-lg text-xs tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Top 4 Financial Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Total Omzet Penjualan */}
        <div className="bg-white p-4 rounded-2xl border border-[#c4c5d7]/30 shadow-sm">
          <span className="text-xs text-[#434655] font-medium">1. Total Penjualan (Omzet)</span>
          <h3 className="text-base sm:text-lg font-bold text-[#131b2e] mt-1 tabular-nums">
            {formatRupiah(summary.totalSales)}
          </h3>
          <p className="text-[11px] text-[#434655] mt-0.5 tabular-nums">
            {summary.transactionCount} Transaksi Selesai
          </p>
        </div>

        {/* Total HPP Modal */}
        <div className="bg-white p-4 rounded-2xl border border-[#c4c5d7]/30 shadow-sm">
          <span className="text-xs text-[#434655] font-medium">2. HPP (Modal Pokok)</span>
          <h3 className="text-base sm:text-lg font-bold text-[#131b2e] mt-1 tabular-nums">
            {formatRupiah(summary.totalCostOfGoods)}
          </h3>
          <p className="text-[11px] text-[#434655] mt-0.5">
            Bahan Baku Produk Terjual
          </p>
        </div>

        {/* Laba Kotor */}
        <div className="bg-white p-4 rounded-2xl border border-[#c4c5d7]/30 shadow-sm">
          <span className="text-xs text-[#434655] font-medium">3. Laba Kotor (Gross)</span>
          <h3 className="text-base sm:text-lg font-bold text-[#004f35] mt-1 tabular-nums">
            {formatRupiah(summary.grossProfit)}
          </h3>
          <p className="text-[11px] text-[#006a48] font-semibold mt-0.5 tabular-nums">
            Margin Kotor: {summary.grossMargin.toFixed(1)}%
          </p>
        </div>

        {/* LABA BERSIH (NET PROFIT) */}
        <div className={`p-4 rounded-2xl border shadow-sm ${
          isNetProfitPositive
            ? 'bg-[#6ffbbe]/25 border-[#4edea3]'
            : 'bg-[#ffdad6]/60 border-[#ba1a1a]/30'
        }`}>
          <span className="text-xs font-semibold text-[#131b2e]">4. LABA BERSIH (NET PROFIT)</span>
          <h3 className={`text-base sm:text-lg font-bold mt-1 tabular-nums ${
            isNetProfitPositive ? 'text-[#004f35]' : 'text-[#ba1a1a]'
          }`}>
            {formatRupiah(summary.netProfit)}
          </h3>
          <p className={`text-[11px] font-semibold mt-0.5 tabular-nums ${
            isNetProfitPositive ? 'text-[#006a48]' : 'text-[#93000a]'
          }`}>
            Margin Bersih: {summary.netMargin.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Main Income Statement Table */}
      <div className="bg-white rounded-2xl border border-[#c4c5d7]/30 shadow-sm overflow-hidden">
        <div className="p-4 bg-[#f2f3ff] border-b border-[#c4c5d7]/40 text-[#131b2e] flex items-center justify-between">
          <h3 className="font-display font-bold text-sm">Rincian Laporan Laba Rugi Komprehensif</h3>
          <span className="text-xs text-[#434655] font-medium tabular-nums">Satuan: Rupiah (IDR)</span>
        </div>

        <div className="p-4 sm:p-6 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#c4c5d7]/40 text-[#434655] uppercase tracking-wider font-semibold">
                <th className="text-left pb-3">Pos Keuangan</th>
                <th className="text-right pb-3">Nominal</th>
                <th className="text-right pb-3">Rasio / Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#c4c5d7]/25">
              
              {/* 1. PENDAPATAN */}
              <tr className="bg-slate-50/80 font-bold text-slate-900">
                <td className="py-2.5 font-semibold">1. PENDAPATAN USAHA (OMZET PENJUALAN)</td>
                <td className="py-2.5 text-right font-mono text-emerald-800">{formatRupiah(summary.totalSales)}</td>
                <td className="py-2.5 text-right text-slate-600">100.0%</td>
              </tr>
              <tr className="text-slate-600">
                <td className="py-2 pl-4">• Jumlah Transaksi Sukses</td>
                <td className="py-2 text-right font-mono">{summary.transactionCount} Transaksi</td>
                <td className="py-2 text-right text-slate-400">-</td>
              </tr>
              <tr className="text-slate-600">
                <td className="py-2 pl-4">• Rata-rata Penjualan per Transaksi</td>
                <td className="py-2 text-right font-mono">{formatRupiah(summary.averageTransactionValue)}</td>
                <td className="py-2 text-right text-slate-400">-</td>
              </tr>

              {/* 2. HPP */}
              <tr className="bg-slate-50/80 font-bold text-slate-900">
                <td className="py-2.5 font-semibold">2. HARGA POKOK PENJUALAN (HPP / MODAL)</td>
                <td className="py-2.5 text-right font-mono text-red-700">({formatRupiah(summary.totalCostOfGoods)})</td>
                <td className="py-2.5 text-right text-slate-600">
                  {summary.totalSales > 0 ? `${((summary.totalCostOfGoods / summary.totalSales) * 100).toFixed(1)}%` : '0%'}
                </td>
              </tr>

              {/* 3. LABA KOTOR */}
              <tr className="bg-teal-50/60 font-bold text-teal-950">
                <td className="py-2.5 pl-2 font-bold">3. LABA KOTOR (GROSS PROFIT = OMZET - HPP)</td>
                <td className="py-2.5 text-right font-mono text-teal-800">{formatRupiah(summary.grossProfit)}</td>
                <td className="py-2.5 text-right text-teal-700 font-semibold">{summary.grossMargin.toFixed(1)}%</td>
              </tr>

              {/* 4. BEBAN PENGELUARAN */}
              <tr className="bg-slate-50/80 font-bold text-slate-900">
                <td className="py-2.5 font-semibold" colSpan={3}>4. BEBAN OPERASIONAL & PENGELUARAN WARUNG</td>
              </tr>
              {Object.entries(summary.expenseBreakdown).map(([cat, rawAmt]) => {
                const amt = Number(rawAmt) || 0;
                if (!amt) return null;
                return (
                  <tr key={cat} className="text-slate-600">
                    <td className="py-1.5 pl-4">• {cat}</td>
                    <td className="py-1.5 text-right font-mono text-red-600">({formatRupiah(amt)})</td>
                    <td className="py-1.5 text-right text-slate-400">
                      {summary.totalSales > 0 ? `${((amt / summary.totalSales) * 100).toFixed(1)}%` : '0%'}
                    </td>
                  </tr>
                );
              })}
              <tr className="font-semibold text-slate-800">
                <td className="py-2 pl-4">TOTAL BEBAN OPERASIONAL</td>
                <td className="py-2 text-right font-mono text-red-700">({formatRupiah(summary.totalExpenses)})</td>
                <td className="py-2 text-right text-slate-600">
                  {summary.totalSales > 0 ? `${((summary.totalExpenses / summary.totalSales) * 100).toFixed(1)}%` : '0%'}
                </td>
              </tr>

              {/* 5. LABA BERSIH (NET PROFIT) */}
              <tr className={`font-bold text-sm ${
                isNetProfitPositive ? 'bg-emerald-100 text-emerald-950' : 'bg-red-100 text-red-950'
              }`}>
                <td className="py-3 pl-2">5. LABA BERSIH FINAL (NET PROFIT)</td>
                <td className="py-3 text-right font-mono">{formatRupiah(summary.netProfit)}</td>
                <td className="py-3 text-right">{summary.netMargin.toFixed(1)}%</td>
              </tr>

              {/* Catatan Piutang */}
              <tr className="text-slate-600 bg-amber-50/40">
                <td className="py-2.5 pl-2 font-medium">Catatan: Sisa Kasbon / Piutang Belum Lunas (Periode Ini)</td>
                <td className="py-2.5 text-right font-mono text-amber-800 font-semibold">{formatRupiah(summary.unpaidDebtTotal)}</td>
                <td className="py-2.5 text-right text-amber-700">Kasbon Aktif</td>
              </tr>

            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
