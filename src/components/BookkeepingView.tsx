import React, { useState, useMemo } from 'react';
import { useRegisterModal } from '../context/ModalContext';
import { useWarung } from '../context/WarungContext';
import { NavTab } from './Navbar';
import { ReportSubTab } from './ReportsView';
import {
  formatRupiah,
  formatDate,
  formatDateOnly,
  getTodayStart,
  getTodayEnd,
  getLast7DaysStart,
  getMonthStart,
  getMonthEnd,
  getLastMonthStart,
  getLastMonthEnd,
} from '../utils/format';
import {
  exportBookkeepingToExcel,
  exportBookkeepingToPDF,
  exportCashFlowToPDF,
  exportCashClosingToPDF,
} from '../utils/exportData';
import {
  CashAccountType,
  JournalEntryType,
  CashDenomination,
  CashClosingRecord,
  Transaction,
} from '../types';
import {
  BookOpen,
  PlusCircle,
  MinusCircle,
  FileSpreadsheet,
  Printer,
  Calendar,
  Search,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  Wallet,
  Building2,
  QrCode,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Trash2,
  RefreshCw,
  Coins,
  History,
  Calculator,
  ShieldCheck,
  X,
  Zap,
  SlidersHorizontal,
  Tag,
  Receipt,
  Info,
  Copy,
  Check,
  Lock,
  FileWarning,
  ListFilter,
} from 'lucide-react';

type BookkeepingTab = 'ledger' | 'closing' | 'cash_flow';
type PeriodOption = 'today' | '7days' | 'this_month' | 'last_month' | 'custom';
type SourceFilterOption = 'ALL' | 'POS_AUTO' | 'POS_SALE' | 'POS_REFUND' | 'EXPENSE' | 'DEBT_DEPOSIT' | 'MANUAL';

interface BookkeepingViewProps {
  onNavigateTab?: (tab: NavTab, reportSubTab?: ReportSubTab) => void;
}

export const BookkeepingView: React.FC<BookkeepingViewProps> = ({ onNavigateTab }) => {
  const {
    storeSettings,
    updateStoreSettings,
    transactions,
    currentUser,
    cashClosings,
    bookkeepingCategories,
    addBookkeepingCategory,
    deleteBookkeepingCategory,
    addManualJournalEntry,
    deleteManualJournalEntry,
    addCashClosingRecord,
    deleteCashClosingRecord,
    getAllJournalEntries,
    calculateCashFlow,
    shoppingItems,
    recordAllHistoryShoppingItemsToExpenses,
  } = useWarung();

  // Active Sub-Tab
  const [activeTab, setActiveTab] = useState<BookkeepingTab>('ledger');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [entryFormError, setEntryFormError] = useState<string | null>(null);
  const pendingShoppingCount = useMemo(
    () => shoppingItems.filter(s => s.status === 'PENDING' && !s.isArchived).length,
    [shoppingItems]
  );
  const unrecordedHistoryCount = useMemo(
    () => shoppingItems.filter(s => (s.isArchived || s.status === 'PURCHASED') && !s.isRecordedToExpense).length,
    [shoppingItems]
  );

  // Filter State for Ledger
  const [periodOption, setPeriodOption] = useState<PeriodOption>('this_month');
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [selectedAccount, setSelectedAccount] = useState<CashAccountType | 'ALL'>('ALL');
  const [selectedType, setSelectedType] = useState<'ALL' | 'KAS_MASUK' | 'KAS_KELUAR'>('ALL');
  const [selectedSourceFilter, setSelectedSourceFilter] = useState<SourceFilterOption>('ALL');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedWa, setCopiedWa] = useState(false);

  // Modal State for Manual Entry
  const [isEntryModalOpen, setIsEntryModalOpen] = useState<boolean>(false);
  const [entryType, setEntryType] = useState<JournalEntryType>('KAS_MASUK');
  const [entryDate, setEntryDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [entryTime, setEntryTime] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [entryCategory, setEntryCategory] = useState<string>('Modal Awal / Tambahan Modal');
  const [entryTitle, setEntryTitle] = useState<string>('');
  const [entryAmount, setEntryAmount] = useState<string>('');
  const [entryAccount, setEntryAccount] = useState<CashAccountType>('KAS_TUNAI');
  const [entryParty, setEntryParty] = useState<string>('');
  const [entryNotes, setEntryNotes] = useState<string>('');

  // Category Management State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [categoryModalTab, setCategoryModalTab] = useState<'ALL' | 'KAS_MASUK' | 'KAS_KELUAR'>('ALL');
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatType, setNewCatType] = useState<JournalEntryType>('KAS_MASUK');
  const [catFeedback, setCatFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Inline Category Addition State inside Manual Entry Modal
  const [isInlineAddingCategory, setIsInlineAddingCategory] = useState<boolean>(false);
  const [inlineCategoryName, setInlineCategoryName] = useState<string>('');

  // Auto-Jurnal POS Interaction State
  const [selectedAutoJournalTrx, setSelectedAutoJournalTrx] = useState<Transaction | null>(null);
  const [isAutoJournalSettingsOpen, setIsAutoJournalSettingsOpen] = useState<boolean>(false);

  // Register popups for back navigation
  useRegisterModal(isEntryModalOpen, () => setIsEntryModalOpen(false), 'bookkeeping-entry-modal');
  useRegisterModal(isAutoJournalSettingsOpen, () => setIsAutoJournalSettingsOpen(false), 'bookkeeping-autojournal-modal');
  useRegisterModal(isCategoryModalOpen, () => setIsCategoryModalOpen(false), 'bookkeeping-category-modal');

  // Cash Closing Calculator State
  const [cashierName, setCashierName] = useState<string>(currentUser?.name || storeSettings.cashierName || 'Kasir');
  const [denominations, setDenominations] = useState<CashDenomination>({
    k100000: 0,
    k50000: 0,
    k20000: 0,
    k10000: 0,
    k5000: 0,
    k2000: 0,
    k1000: 0,
    coins: 0,
  });
  const [closingNotes, setClosingNotes] = useState<string>('');
  const [closingSuccessDialog, setClosingSuccessDialog] = useState<CashClosingRecord | null>(null);

  // Determine current date range based on period option
  const { startDate, endDate, periodLabel } = useMemo(() => {
    let s = new Date();
    let e = new Date();
    let label = 'Hari Ini';

    if (periodOption === 'today') {
      s = getTodayStart();
      e = getTodayEnd();
      label = 'Hari Ini';
    } else if (periodOption === '7days') {
      s = getLast7DaysStart();
      e = getTodayEnd();
      label = '7 Hari Terakhir';
    } else if (periodOption === 'this_month') {
      s = getMonthStart();
      e = getMonthEnd();
      label = 'Bulan Ini';
    } else if (periodOption === 'last_month') {
      s = getLastMonthStart();
      e = getLastMonthEnd();
      label = 'Bulan Lalu';
    } else if (periodOption === 'custom') {
      const parsedStart = customStartDate ? new Date(customStartDate + 'T00:00:00') : getMonthStart();
      const parsedEnd = customEndDate ? new Date(customEndDate + 'T23:59:59.999') : getTodayEnd();
      s = isNaN(parsedStart.getTime()) ? getMonthStart() : parsedStart;
      e = isNaN(parsedEnd.getTime()) ? getTodayEnd() : parsedEnd;
      label = `${formatDateOnly(s.toISOString())} s/d ${formatDateOnly(e.toISOString())}`;
    }

    return { startDate: s, endDate: e, periodLabel: label };
  }, [periodOption, customStartDate, customEndDate]);

  // Fetch entries based on filters
  const allFilteredEntries = useMemo(() => {
    const raw = getAllJournalEntries(startDate, endDate, selectedAccount);
    return raw.filter(item => {
      if (selectedType !== 'ALL' && item.type !== selectedType) return false;

      if (selectedSourceFilter !== 'ALL') {
        if (selectedSourceFilter === 'POS_AUTO') {
          if (item.sourceType !== 'POS_AUTO_SALE' && item.sourceType !== 'POS_AUTO_REFUND' && !item.isAutoJournal) {
            return false;
          }
        } else if (selectedSourceFilter === 'POS_SALE') {
          if (item.sourceType !== 'POS_AUTO_SALE' && item.referenceType !== 'TRANSACTION') return false;
        } else if (selectedSourceFilter === 'POS_REFUND') {
          if (item.sourceType !== 'POS_AUTO_REFUND') return false;
        } else if (selectedSourceFilter === 'EXPENSE') {
          if (item.sourceType !== 'OPERATIONAL_EXPENSE' && item.referenceType !== 'EXPENSE') return false;
        } else if (selectedSourceFilter === 'DEBT_DEPOSIT') {
          if (
            item.sourceType !== 'POS_DEBT_SETTLEMENT' &&
            item.sourceType !== 'CUSTOMER_DEPOSIT_TOPUP' &&
            item.referenceType !== 'DEBT_SETTLEMENT' &&
            item.referenceType !== 'DEPOSIT_TOPUP'
          ) {
            return false;
          }
        } else if (selectedSourceFilter === 'MANUAL') {
          if (item.sourceType !== 'MANUAL_JOURNAL' && item.referenceType !== 'MANUAL') return false;
        }
      }

      if (selectedCategoryFilter !== 'ALL' && item.category !== selectedCategoryFilter) {
        return false;
      }

      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesCat = item.category.toLowerCase().includes(q);
        const matchesNotes = (item.notes || '').toLowerCase().includes(q);
        const matchesActor = (item.actorName || '').toLowerCase().includes(q);
        const matchesInv = (item.invoiceNumber || '').toLowerCase().includes(q);
        const matchesCust = (item.customerName || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesCat && !matchesNotes && !matchesActor && !matchesInv && !matchesCust) {
          return false;
        }
      }
      return true;
    });
  }, [
    getAllJournalEntries,
    startDate,
    endDate,
    selectedAccount,
    selectedType,
    selectedSourceFilter,
    selectedCategoryFilter,
    searchQuery,
  ]);

  // Dynamic available categories for filter dropdown
  const availableCategories = useMemo(() => {
    const raw = getAllJournalEntries(startDate, endDate, 'ALL');
    const set = new Set<string>();
    raw.forEach(e => {
      if (e.category) set.add(e.category);
    });
    return Array.from(set).sort();
  }, [getAllJournalEntries, startDate, endDate]);

  // Auto-Jurnal POS Classification Metrics for active period
  const autoJournalMetrics = useMemo(() => {
    const rawPeriodEntries = getAllJournalEntries(startDate, endDate, 'ALL');
    const posSalesEntries = rawPeriodEntries.filter(
      e => e.sourceType === 'POS_AUTO_SALE' || (e.referenceType === 'TRANSACTION' && e.type === 'KAS_MASUK')
    );
    const posRefundEntries = rawPeriodEntries.filter(e => e.sourceType === 'POS_AUTO_REFUND');

    const totalPosSales = posSalesEntries.reduce((sum, e) => sum + e.amount, 0);
    const totalPosRefunds = posRefundEntries.reduce((sum, e) => sum + e.amount, 0);

    const categoryBreakdown: { [cat: string]: number } = {};
    posSalesEntries.forEach(e => {
      categoryBreakdown[e.category] = (categoryBreakdown[e.category] || 0) + e.amount;
    });

    return {
      totalPosSales,
      totalPosRefunds,
      netPosCash: totalPosSales - totalPosRefunds,
      categoryBreakdown,
      salesCount: posSalesEntries.length,
      refundCount: posRefundEntries.length,
    };
  }, [getAllJournalEntries, startDate, endDate]);

  // Overall account balances & period breakdown for Top Stat Cards
  const accountBalances = useMemo(() => {
    const all = getAllJournalEntries(undefined, undefined, 'ALL');
    let cashInDrawer = 0;
    let bankTransfer = 0;
    let qrisBalance = 0;

    all.forEach(item => {
      const val = item.type === 'KAS_MASUK' ? item.amount : -item.amount;
      if (item.account === 'KAS_TUNAI') cashInDrawer += val;
      else if (item.account === 'BANK_TRANSFER') bankTransfer += val;
      else if (item.account === 'QRIS') qrisBalance += val;
    });

    let periodIn = 0;
    let periodOut = 0;
    let periodInCount = 0;
    let periodOutCount = 0;
    let periodCashIn = 0;
    let periodNonCashIn = 0;
    let periodMaterialsOut = 0;
    let periodRefundOut = 0;
    let periodOpsOut = 0;

    allFilteredEntries.forEach(e => {
      if (e.type === 'KAS_MASUK') {
        periodIn += e.amount;
        periodInCount++;
        if (e.account === 'KAS_TUNAI') periodCashIn += e.amount;
        else periodNonCashIn += e.amount;
      } else {
        periodOut += e.amount;
        periodOutCount++;
        const catLow = (e.category || '').toLowerCase();
        if (e.sourceType === 'POS_AUTO_REFUND' || catLow.includes('retur') || catLow.includes('batal')) {
          periodRefundOut += e.amount;
        } else if (catLow.includes('bahan baku') || catLow.includes('belanja bahan') || catLow.includes('sembako')) {
          periodMaterialsOut += e.amount;
        } else {
          periodOpsOut += e.amount;
        }
      }
    });

    return {
      cashInDrawer,
      bankTransfer,
      qrisBalance,
      totalNetCash: cashInDrawer + bankTransfer + qrisBalance,
      periodIn,
      periodOut,
      periodInCount,
      periodOutCount,
      periodCashIn,
      periodNonCashIn,
      periodMaterialsOut,
      periodRefundOut,
      periodOpsOut,
    };
  }, [getAllJournalEntries, allFilteredEntries]);

  // Unpaid Bon / Receivables Stats
  const receivablesSummary = useMemo(() => {
    const unpaidTrxs = transactions.filter(t => t.status === 'BELUM_LUNAS');
    const nowMs = Date.now();
    let totalDebt = 0;
    let overdueCount = 0;
    let highlightNote: string | null = null;

    unpaidTrxs.forEach(t => {
      const rem = Math.max(0, (t.finalAmount || 0) - (t.amountPaid || 0));
      totalDebt += rem;
      const isOverdue = t.dueDate ? new Date(t.dueDate).getTime() < nowMs : false;
      if (isOverdue) {
        overdueCount++;
        if (!highlightNote) {
          highlightNote = `${t.invoiceNumber} ${t.customerName || 'Pelanggan'} tempo`;
        }
      }
    });

    if (!highlightNote && unpaidTrxs.length > 0) {
      const first = unpaidTrxs[0];
      highlightNote = `${first.invoiceNumber} ${first.customerName || 'Pelanggan'}`;
    }

    return {
      count: unpaidTrxs.length,
      totalDebt,
      overdueCount,
      highlightNote,
    };
  }, [transactions]);

  // Cash Closing Calculation for Today
  const todayCashCalculation = useMemo(() => {
    const start = getTodayStart();
    const end = getTodayEnd();
    const todayEntries = getAllJournalEntries(start, end, 'KAS_TUNAI');

    let salesCash = 0;
    let debtSettlementsCash = 0;
    let depositTopUpsCash = 0;
    let expensesCash = 0;
    let manualInCash = 0;
    let manualOutCash = 0;
    let expectedCash = 0;

    todayEntries.forEach(item => {
      if (item.type === 'KAS_MASUK') {
        expectedCash += item.amount;
        if (item.referenceType === 'DEBT_SETTLEMENT' || item.category === 'Pelunasan Kasbon') {
          debtSettlementsCash += item.amount;
        } else if (item.referenceType === 'DEPOSIT_TOPUP' || item.category === 'Top-Up Saldo Deposit') {
          depositTopUpsCash += item.amount;
        } else if (item.category === 'Penjualan Kasir' || item.referenceType === 'TRANSACTION' || item.category.startsWith('Penjualan ')) {
          salesCash += item.amount;
        } else {
          manualInCash += item.amount;
        }
      } else {
        expectedCash -= item.amount;
        if (item.referenceType === 'EXPENSE') {
          expensesCash += item.amount;
        } else {
          manualOutCash += item.amount;
        }
      }
    });

    const physicalTotal =
      (denominations.k100000 || 0) * 100000 +
      (denominations.k50000 || 0) * 50000 +
      (denominations.k20000 || 0) * 20000 +
      (denominations.k10000 || 0) * 10000 +
      (denominations.k5000 || 0) * 5000 +
      (denominations.k2000 || 0) * 2000 +
      (denominations.k1000 || 0) * 1000 +
      (Number(denominations.coins) || 0);

    const difference = physicalTotal - expectedCash;

    return {
      expectedCash,
      physicalTotal,
      difference,
      salesCash,
      debtSettlementsCash,
      depositTopUpsCash,
      expensesCash,
      manualInCash,
      manualOutCash,
    };
  }, [getAllJournalEntries, denominations]);

  // Cash Flow Calculation for active period
  const cashFlowData = useMemo(() => {
    return calculateCashFlow(startDate, endDate, periodLabel);
  }, [calculateCashFlow, startDate, endDate, periodLabel]);

  const openManualEntryModal = (type: JournalEntryType) => {
    setEntryFormError(null);
    setEntryType(type);
    const firstCat = bookkeepingCategories.find(c => c.type === type);
    setEntryCategory(
      firstCat
        ? firstCat.name
        : type === 'KAS_MASUK'
        ? 'Modal Awal / Tambahan Modal'
        : 'Prive / Penarikan Pemilik'
    );
    const now = new Date();
    setEntryDate(now.toISOString().slice(0, 10));
    setEntryTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    setIsEntryModalOpen(true);
  };

  // Handle Submit Manual Entry
  const handleSaveManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    setEntryFormError(null);
    const amountNum = Number(entryAmount.replace(/\D/g, ''));
    if (!amountNum || amountNum <= 0) {
      setEntryFormError('Silakan masukkan nominal yang valid (lebih dari Rp 0).');
      return;
    }
    if (!entryTitle.trim()) {
      setEntryFormError('Silakan masukkan keterangan transaksi.');
      return;
    }

    let finalTimestamp = new Date().toISOString();
    if (entryDate) {
      const [year, month, day] = entryDate.split('-').map(Number);
      const [hours, minutes] = (entryTime || '12:00').split(':').map(Number);
      const targetDate = new Date(year, month - 1, day, hours || 0, minutes || 0, 0);
      finalTimestamp = isNaN(targetDate.getTime()) ? new Date().toISOString() : targetDate.toISOString();
    }

    addManualJournalEntry({
      timestamp: finalTimestamp,
      type: entryType,
      category: entryCategory,
      title: entryTitle.trim(),
      amount: amountNum,
      account: entryAccount,
      recipientOrSource: entryParty.trim() || undefined,
      notes: entryNotes.trim() || undefined,
      actorName: currentUser?.name || storeSettings.cashierName || 'Kasir',
    });

    setEntryTitle('');
    setEntryAmount('');
    setEntryParty('');
    setEntryNotes('');
    setEntryDate(new Date().toISOString().slice(0, 10));
    setEntryTime(() => {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    });
    setIsEntryModalOpen(false);
  };

  // Handle Save Cash Closing Record
  const handleSaveCashClosing = () => {
    const newRecord = addCashClosingRecord({
      timestamp: new Date().toISOString(),
      dateStr: new Date().toISOString().slice(0, 10),
      cashierName: cashierName.trim() || 'Kasir',
      systemCashExpected: todayCashCalculation.expectedCash,
      physicalCashActual: todayCashCalculation.physicalTotal,
      difference: todayCashCalculation.difference,
      denominations,
      totalSalesCash: todayCashCalculation.salesCash,
      totalDebtSettlementsCash: todayCashCalculation.debtSettlementsCash,
      totalDepositTopUpsCash: todayCashCalculation.depositTopUpsCash,
      totalExpensesCash: todayCashCalculation.expensesCash,
      totalManualInCash: todayCashCalculation.manualInCash,
      totalManualOutCash: todayCashCalculation.manualOutCash,
      notes: closingNotes.trim() || 'Tutup kas harian selesai dilakukan.',
    });

    setClosingSuccessDialog(newRecord);
  };

  const formatCompactRp = (val: number) => {
    if (Math.abs(val) >= 1000000) {
      return `Rp ${(val / 1000000).toFixed(1).replace('.0', '')}jt`;
    }
    if (Math.abs(val) >= 1000) {
      return `Rp ${Math.round(val / 1000)}k`;
    }
    return `Rp ${val}`;
  };

  return (
    <div id="bookkeeping-container" className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-5">
      {/* ========================================================================= */}
      {/* TOP METRICS BAR: 4 High-Impact Stat Cards */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Saldo Kas Fisik (Laci) - Hero Primary Accent */}
        <div className="relative overflow-hidden bg-white p-4 rounded-xl shadow-sm border border-[#c4c5d7]/30 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 rounded-full bg-[#0037b0]/5 pointer-events-none" />
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#1d4ed8] text-white flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-medium text-[#434655] truncate">Saldo Kas Fisik (Laci)</span>
                <span className="text-[11px] font-semibold text-[#004f35]">Laci Aktif · Real-time</span>
              </div>
            </div>
            <span className="text-[11px] font-medium text-[#434655] shrink-0">Tunai</span>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-1">
              <span className="font-display font-bold text-base text-[#0037b0]">Rp</span>
              <span
                id="val-laci"
                className="font-bold text-[28px] leading-8 text-[#131b2e] tracking-tight tabular-nums"
              >
                {accountBalances.cashInDrawer.toLocaleString('id-ID')}
              </span>
            </div>
            <span className="text-xs text-[#434655]">Sesuai mutasi laci kasir sistem</span>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setActiveTab('closing')}
              className="w-full h-8 px-3 rounded-lg bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#0037b0]" />
              <span>Tutup &amp; Hitung Fisik</span>
            </button>
          </div>
        </div>

        {/* 2. Kas Masuk Periode */}
        <div className="relative overflow-hidden bg-white p-4 rounded-xl shadow-sm border border-[#c4c5d7]/30 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#006a48]/15 text-[#004f35] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-medium text-[#434655] truncate">Kas Masuk ({periodLabel})</span>
                <span className="text-[11px] text-[#434655] tabular-nums">{accountBalances.periodInCount} mutasi masuk</span>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#004f35] shrink-0">Debit +</span>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-1">
              <span className="font-display font-bold text-base text-[#004f35]">+Rp</span>
              <span className="font-bold text-[28px] leading-8 text-[#004f35] tracking-tight tabular-nums">
                {accountBalances.periodIn.toLocaleString('id-ID')}
              </span>
            </div>
            <span className="text-xs text-[#434655]">Tunai counter, transfer &amp; QRIS</span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#434655] bg-[#f2f3ff] px-2.5 py-1.5 rounded-lg tabular-nums">
            <span>
              Tunai: <strong className="text-[#131b2e]">{formatCompactRp(accountBalances.periodCashIn)}</strong>
            </span>
            <span>
              Non-Tunai: <strong className="text-[#131b2e]">{formatCompactRp(accountBalances.periodNonCashIn)}</strong>
            </span>
          </div>
        </div>

        {/* 3. Kas Keluar Operasional */}
        <div className="relative overflow-hidden bg-white p-4 rounded-xl shadow-sm border border-[#c4c5d7]/30 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#ffdad6] text-[#93000a] flex items-center justify-center shrink-0">
                <TrendingDown className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-medium text-[#434655] truncate">Kas Keluar ({periodLabel})</span>
                <span className="text-[11px] font-medium text-[#ba1a1a] tabular-nums">
                  {accountBalances.periodOutCount} pos pengeluaran
                </span>
              </div>
            </div>
            <Receipt className="w-4 h-4 text-[#747686] shrink-0" />
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-1">
              <span className="font-display font-bold text-base text-[#ba1a1a]">-Rp</span>
              <span className="font-bold text-[28px] leading-8 text-[#ba1a1a] tracking-tight tabular-nums">
                {accountBalances.periodOut.toLocaleString('id-ID')}
              </span>
            </div>
            <span className="text-xs text-[#434655]">
              {accountBalances.periodRefundOut > 0
                ? `Termasuk retur kasir ${formatRupiah(accountBalances.periodRefundOut)}`
                : 'Belanja bahan baku & operasional'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#434655] bg-[#f2f3ff] px-2.5 py-1.5 rounded-lg tabular-nums gap-1">
            <span>
              Bahan: <strong className="text-[#131b2e]">{formatCompactRp(accountBalances.periodMaterialsOut)}</strong>
            </span>
            <span>
              Retur: <strong className="text-[#131b2e]">{formatCompactRp(accountBalances.periodRefundOut)}</strong>
            </span>
            <span>
              Ops: <strong className="text-[#131b2e]">{formatCompactRp(accountBalances.periodOpsOut)}</strong>
            </span>
          </div>
        </div>

        {/* 4. Piutang Bon Reseller */}
        <div className="relative overflow-hidden bg-white p-4 rounded-xl shadow-sm border border-[#c4c5d7]/30 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#ffddb8] text-[#2a1700] flex items-center justify-center shrink-0">
                <FileWarning className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-medium text-[#434655] truncate">Piutang Bon Pelanggan</span>
                <span className="text-[11px] font-semibold text-[#855300] tabular-nums">
                  {receivablesSummary.count} Nota Berjalan
                </span>
              </div>
            </div>
            {receivablesSummary.overdueCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#ffdad6] text-[#93000a] text-[10px] font-bold shrink-0 tabular-nums">
                {receivablesSummary.overdueCount} Tempo
              </span>
            )}
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-1">
              <span className="font-display font-bold text-base text-[#855300]">Rp</span>
              <span className="font-bold text-[28px] leading-8 text-[#855300] tracking-tight tabular-nums">
                {receivablesSummary.totalDebt.toLocaleString('id-ID')}
              </span>
            </div>
            <span className="text-xs text-[#434655]">Uang di luar (potensi saldo kas)</span>
          </div>

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-[#ba1a1a] font-medium text-[11px] truncate flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {receivablesSummary.highlightNote || 'Tidak ada kasbon tertunggak'}
              </span>
            </span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('reports', 'transactions')}
                className="text-[#0037b0] hover:underline text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Lihat Semua
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-NAVIGATION TABS + QUICK ACTIONS */}
      {/* ========================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-2 rounded-xl shadow-sm border border-[#c4c5d7]/30">
        <div className="flex flex-1 gap-1 bg-[#f2f3ff] p-1 rounded-lg">
          <button
            id="tab-btn-ledger"
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'ledger'
                ? 'bg-[#1d4ed8] text-white shadow-xs'
                : 'text-[#434655] hover:text-[#131b2e] hover:bg-[#e2e7ff]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Buku Kas &amp; Mutasi</span>
          </button>

          <button
            id="tab-btn-closing"
            type="button"
            onClick={() => setActiveTab('closing')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'closing'
                ? 'bg-[#1d4ed8] text-white shadow-xs'
                : 'text-[#434655] hover:text-[#131b2e] hover:bg-[#e2e7ff]'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Tutup Kas &amp; Laci</span>
          </button>

          <button
            id="tab-btn-cashflow"
            type="button"
            onClick={() => setActiveTab('cash_flow')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'cash_flow'
                ? 'bg-[#1d4ed8] text-white shadow-xs'
                : 'text-[#434655] hover:text-[#131b2e] hover:bg-[#e2e7ff]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Laporan Arus Kas</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 px-1">
          <button
            id="btn-open-income-entry"
            type="button"
            onClick={() => openManualEntryModal('KAS_MASUK')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#006a48] hover:bg-[#004f35] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>+ Kas Masuk</span>
          </button>
          <button
            id="btn-open-expense-entry"
            type="button"
            onClick={() => openManualEntryModal('KAS_KELUAR')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#ba1a1a] hover:bg-[#93000a] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <MinusCircle className="w-3.5 h-3.5" />
            <span>- Kas Keluar</span>
          </button>
          <button
            id="btn-open-category-manager"
            type="button"
            onClick={() => {
              setCatFeedback(null);
              setIsCategoryModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            title="Kelola Kategori Kas Masuk & Kas Keluar"
          >
            <Tag className="w-3.5 h-3.5 text-[#0037b0]" />
            <span>Kategori</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: TWO-COLUMN WORKSPACE (TABLET / DESKTOP LANDSCAPE) */}
      {/* ========================================================================= */}
      {activeTab === 'ledger' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT COLUMN (7 of 12 cols): Jurnal Kas & Mutasi Real-Time */}
          <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
            {/* Subheader & Filter Bar */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-[#c4c5d7]/30 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ListFilter className="w-5 h-5 text-[#0037b0] shrink-0" />
                  <h2 className="font-display font-semibold text-base text-[#131b2e] truncate">
                    Jurnal Kas &amp; Mutasi Harian
                  </h2>
                  <span className="text-xs text-[#434655] font-semibold tabular-nums shrink-0">
                    · {allFilteredEntries.length} Rekaman
                  </span>
                </div>

                {/* Period Quick Pills */}
                <div className="flex flex-wrap items-center gap-1">
                  {(['today', '7days', 'this_month', 'last_month', 'custom'] as PeriodOption[]).map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPeriodOption(opt)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        periodOption === opt
                          ? 'bg-[#1d4ed8] text-white shadow-2xs'
                          : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#e2e7ff] hover:text-[#131b2e]'
                      }`}
                    >
                      {opt === 'today' && 'Hari Ini'}
                      {opt === '7days' && '7 Hari'}
                      {opt === 'this_month' && 'Bulan Ini'}
                      {opt === 'last_month' && 'Bulan Lalu'}
                      {opt === 'custom' && 'Pilih Tanggal'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Date Range Inputs if selected */}
              {periodOption === 'custom' && (
                <div className="flex flex-wrap items-center gap-3 p-2.5 bg-[#f2f3ff] rounded-lg">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#434655] font-semibold">Dari:</label>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={e => setCustomStartDate(e.target.value)}
                      className="px-2.5 py-1 text-xs font-medium rounded-lg border border-[#c4c5d7] bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#434655] font-semibold">Sampai:</label>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={e => setCustomEndDate(e.target.value)}
                      className="px-2.5 py-1 text-xs font-medium rounded-lg border border-[#c4c5d7] bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                    />
                  </div>
                </div>
              )}

              {/* Horizontal Segmented Direction Filter Tabs + Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1 p-1 bg-[#f2f3ff] rounded-lg overflow-x-auto">
                  {[
                    { id: 'all', label: 'Semua' },
                    { id: 'in', label: 'Kas Masuk' },
                    { id: 'out', label: 'Kas Keluar' },
                    { id: 'pos', label: 'Auto POS' },
                  ].map(tab => {
                    const active =
                      (tab.id === 'all' && selectedType === 'ALL' && selectedSourceFilter === 'ALL') ||
                      (tab.id === 'in' && selectedType === 'KAS_MASUK') ||
                      (tab.id === 'out' && selectedType === 'KAS_KELUAR') ||
                      (tab.id === 'pos' && selectedSourceFilter === 'POS_AUTO' && selectedType === 'ALL');
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          if (tab.id === 'all') {
                            setSelectedType('ALL');
                            setSelectedSourceFilter('ALL');
                          } else if (tab.id === 'in') {
                            setSelectedType('KAS_MASUK');
                            setSelectedSourceFilter('ALL');
                          } else if (tab.id === 'out') {
                            setSelectedType('KAS_KELUAR');
                            setSelectedSourceFilter('ALL');
                          } else {
                            setSelectedType('ALL');
                            setSelectedSourceFilter('POS_AUTO');
                          }
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-[#0037b0] shadow-2xs'
                            : 'text-[#434655] hover:text-[#131b2e]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Search Input */}
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-3.5 h-3.5 text-[#747686] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Cari nota, kategori, nama..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#c4c5d7]/60 bg-[#f2f3ff] focus:bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                  />
                </div>
              </div>

              {/* Compact Secondary Dropdown Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#c4c5d7]/30">
                <div>
                  <label className="block text-[11px] font-semibold text-[#434655] mb-1">Saluran Kas</label>
                  <select
                    value={selectedAccount}
                    onChange={e => setSelectedAccount(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#c4c5d7]/60 bg-[#f2f3ff] focus:bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                  >
                    <option value="ALL">Semua Saluran Kas</option>
                    <option value="KAS_TUNAI">Kas Tunai (Laci)</option>
                    <option value="BANK_TRANSFER">Rekening Bank</option>
                    <option value="QRIS">QRIS</option>
                    <option value="SALDO_DEPOSIT">Saldo Deposit</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#434655] mb-1">Sumber Mutasi</label>
                  <select
                    value={selectedSourceFilter}
                    onChange={e => setSelectedSourceFilter(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#c4c5d7]/60 bg-[#f2f3ff] focus:bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                  >
                    <option value="ALL">Semua Sumber</option>
                    <option value="POS_AUTO">Auto-Jurnal POS (Semua)</option>
                    <option value="POS_SALE">Penjualan POS Kasir</option>
                    <option value="POS_REFUND">Retur / Refund Kasir</option>
                    <option value="EXPENSE">Beban Operasional Warung</option>
                    <option value="DEBT_DEPOSIT">Pelunasan Kasbon / Deposit</option>
                    <option value="MANUAL">Jurnal Umum Manual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#434655] mb-1">Kategori Mutasi</label>
                  <select
                    value={selectedCategoryFilter}
                    onChange={e => setSelectedCategoryFilter(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#c4c5d7]/60 bg-[#f2f3ff] focus:bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                  >
                    <option value="ALL">Semua Kategori ({availableCategories.length})</option>
                    {availableCategories.map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Ledger Table Card */}
            <div className="bg-white rounded-xl shadow-sm border border-[#c4c5d7]/30 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#c4c5d7]/30 flex flex-wrap items-center justify-between gap-2 bg-[#f2f3ff]/50">
                <div>
                  <h3 className="font-display font-semibold text-[#131b2e] text-sm">
                    Daftar Mutasi &amp; Jurnal Transaksi
                  </h3>
                  <p className="text-[11px] text-[#434655] tabular-nums">
                    Periode: {periodLabel} · Menampilkan {allFilteredEntries.length} baris
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(selectedSourceFilter !== 'ALL' || selectedCategoryFilter !== 'ALL' || selectedType !== 'ALL' || selectedAccount !== 'ALL' || searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSourceFilter('ALL');
                        setSelectedCategoryFilter('ALL');
                        setSelectedType('ALL');
                        setSelectedAccount('ALL');
                        setSearchQuery('');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#ffddb8] text-[#2a1700] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f2f3ff] border-b border-[#c4c5d7]/40 text-[#434655] font-semibold">
                    <tr>
                      <th className="py-2.5 px-3.5">Waktu</th>
                      <th className="py-2.5 px-3.5">Keterangan &amp; Kategori</th>
                      <th className="py-2.5 px-3.5 text-right">Masuk / Keluar</th>
                      <th className="py-2.5 px-3.5 text-right">Saldo</th>
                      <th className="py-2.5 px-3.5 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#c4c5d7]/25">
                    {allFilteredEntries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-[#434655]">
                          <BookOpen className="w-8 h-8 mx-auto mb-2 text-[#c4c5d7]" />
                          <p className="font-semibold text-[#131b2e]">
                            Belum ada mutasi kas pada periode &amp; filter ini
                          </p>
                          <p className="text-xs mt-1 mb-3">
                            Catat kas masuk atau pengeluaran kas manual jika ada transaksi di luar kasir POS.
                          </p>
                          <button
                            type="button"
                            onClick={() => openManualEntryModal('KAS_MASUK')}
                            className="px-3.5 py-1.5 rounded-lg bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer"
                          >
                            + Catat Transaksi Pertama
                          </button>
                        </td>
                      </tr>
                    ) : (
                      allFilteredEntries.map(item => {
                        const isAutoPos =
                          item.sourceType === 'POS_AUTO_SALE' ||
                          item.sourceType === 'POS_AUTO_REFUND' ||
                          item.isAutoJournal;
                        const hasTrxRef = item.referenceType === 'TRANSACTION';
                        const isInflow = item.type === 'KAS_MASUK';

                        return (
                          <tr key={item.id} className="hover:bg-[#f2f3ff]/60 transition-colors">
                            <td className="py-2.5 px-3.5 text-[#434655] whitespace-nowrap tabular-nums align-top">
                              <div className="font-medium text-[#131b2e]">{formatDate(item.timestamp)}</div>
                              <div className="text-[11px] text-[#747686] mt-0.5">{item.accountLabel}</div>
                            </td>

                            <td className="py-2.5 px-3.5 max-w-[260px] align-top">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-[11px] font-bold ${
                                    isInflow ? 'text-[#004f35]' : 'text-[#ba1a1a]'
                                  }`}
                                >
                                  {isInflow ? 'MASUK' : 'KELUAR'}
                                </span>
                                <span className="text-[#c4c5d7]">·</span>
                                <span className="text-[11px] font-semibold text-[#0037b0]">{item.category}</span>
                                {isAutoPos && (
                                  <>
                                    <span className="text-[#c4c5d7]">·</span>
                                    <span className="text-[10px] font-bold text-[#855300]">Auto POS</span>
                                  </>
                                )}
                              </div>
                              <p className="font-semibold text-[#131b2e] mt-0.5 leading-snug">{item.title}</p>
                              {item.notes && (
                                <p className="text-[#747686] text-[11px] truncate mt-0.5">{item.notes}</p>
                              )}
                              {item.customerName && (
                                <p className="text-[#434655] text-[10px] mt-0.5">Pelanggan: {item.customerName}</p>
                              )}
                            </td>

                            <td
                              className={`py-2.5 px-3.5 text-right font-bold whitespace-nowrap tabular-nums align-top ${
                                isInflow ? 'text-[#004f35]' : 'text-[#ba1a1a]'
                              }`}
                            >
                              {isInflow ? `+${formatRupiah(item.amount)}` : `-${formatRupiah(item.amount)}`}
                            </td>

                            <td className="py-2.5 px-3.5 text-right font-semibold text-[#131b2e] whitespace-nowrap tabular-nums align-top">
                              {item.runningBalance !== undefined ? formatRupiah(item.runningBalance) : '-'}
                            </td>

                            <td className="py-2.5 px-3.5 text-center whitespace-nowrap align-top">
                              <div className="flex items-center justify-center gap-1">
                                {hasTrxRef && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const foundTrx = transactions.find(t => t.id === item.referenceId);
                                      if (foundTrx) {
                                        setSelectedAutoJournalTrx(foundTrx);
                                      }
                                    }}
                                    className="p-1.5 text-[#0037b0] hover:bg-[#eaedff] rounded-lg transition-colors flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                                    title="Lihat Nota & Rincian Kasir POS"
                                  >
                                    <Receipt className="w-3.5 h-3.5" />
                                    <span className="hidden xl:inline">Nota</span>
                                  </button>
                                )}

                                {item.referenceType === 'MANUAL' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm(`Hapus catatan pembukuan "${item.title}"?`)) {
                                        deleteManualJournalEntry(item.id);
                                      }
                                    }}
                                    className="p-1.5 text-[#747686] hover:text-[#ba1a1a] rounded-lg hover:bg-[#ffdad6] transition-colors cursor-pointer"
                                    title="Hapus Jurnal Manual"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (5 of 12 cols): Saluran Kas, Auto-Jurnal POS & Ekspor */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Ringkasan Saldo per Saluran Kas */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-[#c4c5d7]/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm text-[#131b2e]">
                  Posisi Saldo Saluran Kas
                </h3>
                <span className="text-xs font-bold text-[#0037b0] tabular-nums">
                  Total: {formatRupiah(accountBalances.totalNetCash)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#f2f3ff]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#006a48]/15 text-[#004f35] flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#131b2e]">Kas Tunai (Laci)</p>
                      <p className="text-[11px] text-[#434655]">Uang fisik di kasir</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-[#131b2e] tabular-nums">
                    {formatRupiah(accountBalances.cashInDrawer)}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#f2f3ff]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#dce1ff] text-[#0037b0] flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#131b2e]">Rekening Bank</p>
                      <p className="text-[11px] text-[#434655] truncate max-w-[140px]">
                        {storeSettings.bankInfo || 'Transfer masuk'}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-[#131b2e] tabular-nums">
                    {formatRupiah(accountBalances.bankTransfer)}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#f2f3ff]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#ffddb8] text-[#2a1700] flex items-center justify-center shrink-0">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#131b2e]">Saldo QRIS</p>
                      <p className="text-[11px] text-[#434655] truncate max-w-[140px]">
                        {storeSettings.qrisInfo || 'QRIS Warung'}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-[#131b2e] tabular-nums">
                    {formatRupiah(accountBalances.qrisBalance)}
                  </span>
                </div>
              </div>

              {/* Net Cash Difference Banner for Period */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-[#131b2e] text-white">
                <div>
                  <p className="text-[11px] text-[#cad3ff]">Selisih Kas Bersih ({periodLabel})</p>
                  <p className="text-base font-bold tabular-nums text-[#fea619]">
                    {formatRupiah(accountBalances.periodIn - accountBalances.periodOut)}
                  </p>
                </div>
                <Coins className="w-5 h-5 text-[#fea619]" />
              </div>
            </div>

            {/* Auto-Jurnal POS Panel */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-[#c4c5d7]/30 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#ffddb8] text-[#855300] flex items-center justify-center shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-sm text-[#131b2e]">
                      Auto-Jurnal Kasir POS
                    </h3>
                    <p className="text-[11px] text-[#434655]">
                      {storeSettings.autoJournalEnabled !== false ? 'Aktif Real-Time' : 'Non-Aktif'} ·{' '}
                      {storeSettings.autoJournalMode === 'SIMPLE_PER_INVOICE' ? 'Per Nota' : 'Rinci per Kategori'}
                    </p>
                  </div>
                </div>
                <button
                  id="btn-open-auto-journal-settings"
                  type="button"
                  onClick={() => setIsAutoJournalSettingsOpen(true)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#eaedff] hover:bg-[#e2e7ff] text-[#0037b0] text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Atur</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-lg bg-[#f2f3ff]">
                  <span className="text-[10px] font-semibold text-[#434655] block">Omzet POS</span>
                  <p className="text-xs font-bold text-[#131b2e] mt-0.5 tabular-nums">
                    {formatRupiah(autoJournalMetrics.totalPosSales)}
                  </p>
                  <span className="text-[10px] text-[#747686] tabular-nums">{autoJournalMetrics.salesCount} trx</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#f2f3ff]">
                  <span className="text-[10px] font-semibold text-[#434655] block">Retur</span>
                  <p className="text-xs font-bold text-[#ba1a1a] mt-0.5 tabular-nums">
                    {formatRupiah(autoJournalMetrics.totalPosRefunds)}
                  </p>
                  <span className="text-[10px] text-[#747686] tabular-nums">{autoJournalMetrics.refundCount} trx</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#f2f3ff]">
                  <span className="text-[10px] font-semibold text-[#434655] block">Bersih POS</span>
                  <p className="text-xs font-bold text-[#004f35] mt-0.5 tabular-nums">
                    {formatRupiah(autoJournalMetrics.netPosCash)}
                  </p>
                  <span className="text-[10px] text-[#747686]">Otomatis</span>
                </div>
              </div>

              {Object.keys(autoJournalMetrics.categoryBreakdown).length > 0 && (
                <div className="pt-2 border-t border-[#c4c5d7]/30 space-y-1.5">
                  <span className="text-[11px] font-semibold text-[#434655] block">
                    Filter Rincian Kategori POS:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(autoJournalMetrics.categoryBreakdown).map(([cat, amount]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategoryFilter(selectedCategoryFilter === cat ? 'ALL' : cat)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                          selectedCategoryFilter === cat
                            ? 'bg-[#1d4ed8] text-white'
                            : 'bg-[#f2f3ff] text-[#131b2e] hover:bg-[#e2e7ff]'
                        }`}
                      >
                        <span>{cat}:</span>
                        <span className="font-bold tabular-nums">{formatRupiah(amount as number)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Export & WhatsApp Summary Panel */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-[#c4c5d7]/30 space-y-2.5">
              <h3 className="font-display font-semibold text-sm text-[#131b2e]">
                Ekspor &amp; Bagikan Laporan
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                <button
                  id="btn-export-excel-bookkeeping"
                  type="button"
                  onClick={() => exportBookkeepingToExcel(allFilteredEntries, storeSettings, periodLabel)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#f2f3ff] hover:bg-[#e2e7ff] text-[#131b2e] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#004f35]" />
                  <span>Ekspor Excel Buku Kas</span>
                </button>
                <button
                  id="btn-export-pdf-bookkeeping"
                  type="button"
                  onClick={() => exportBookkeepingToPDF(allFilteredEntries, storeSettings, periodLabel)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#f2f3ff] hover:bg-[#e2e7ff] text-[#131b2e] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#0037b0]" />
                  <span>Cetak PDF Mutasi</span>
                </button>
                <button
                  id="btn-copy-wa-bookkeeping"
                  type="button"
                  onClick={() => {
                    const totalCashReceipts =
                      cashFlowData.operatingInflows.total +
                      cashFlowData.financingInflows.total;
                    const totalCashDisbursements =
                      cashFlowData.operatingOutflows.total +
                      cashFlowData.investingOutflows.total +
                      cashFlowData.financingOutflows.total;

                    let text = `*RINGKASAN BUKU KAS - ${storeSettings.storeName.toUpperCase()}*\n`;
                    text += `Periode: ${periodLabel}\n`;
                    text += `Total Pemasukan: ${formatRupiah(totalCashReceipts)}\n`;
                    text += `Total Pengeluaran: ${formatRupiah(totalCashDisbursements)}\n`;
                    text += `Arus Kas Bersih: ${formatRupiah(cashFlowData.netCashChange)}\n\n`;
                    text += `_Dihasilkan oleh POS ${storeSettings.storeName}_`;

                    navigator.clipboard.writeText(text).then(() => {
                      setCopiedWa(true);
                      setTimeout(() => setCopiedWa(false), 2500);
                    });
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#006a48] hover:bg-[#004f35] text-white text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                >
                  {copiedWa ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedWa ? 'Ringkasan Tersalin!' : 'Salin Ringkasan ke WA'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: TUTUP KAS & OPNAME LACI (CASH RECONCILIATION) */}
      {/* ========================================================================= */}
      {activeTab === 'closing' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left 7 Cols: Calculator Cash Drawer */}
            <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-[#c4c5d7]/30 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[#c4c5d7]/30 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#dce1ff] text-[#0037b0] flex items-center justify-center font-bold">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-[#131b2e] text-base">
                      Hitung Uang Fisik di Laci Kasir
                    </h3>
                    <p className="text-xs text-[#434655]">
                      Masukkan jumlah lembar dan koin fisik pada akhir shift / hari ini
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDenominations({
                      k100000: 0,
                      k50000: 0,
                      k20000: 0,
                      k10000: 0,
                      k5000: 0,
                      k2000: 0,
                      k1000: 0,
                      coins: 0,
                    })
                  }
                  className="text-xs text-[#434655] hover:text-[#131b2e] flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'k100000', label: 'Rp 100.000', unitVal: 100000 },
                  { key: 'k50000', label: 'Rp 50.000', unitVal: 50000 },
                  { key: 'k20000', label: 'Rp 20.000', unitVal: 20000 },
                  { key: 'k10000', label: 'Rp 10.000', unitVal: 10000 },
                  { key: 'k5000', label: 'Rp 5.000', unitVal: 5000 },
                  { key: 'k2000', label: 'Rp 2.000', unitVal: 2000 },
                  { key: 'k1000', label: 'Rp 1.000', unitVal: 1000 },
                ].map(item => {
                  const qty = (denominations as any)[item.key] || 0;
                  return (
                    <div
                      key={item.key}
                      className="p-3 bg-[#f2f3ff] rounded-xl flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-[#131b2e] text-sm tabular-nums">{item.label}</span>
                        <p className="text-[11px] text-[#434655] tabular-nums">
                          Total: {formatRupiah(qty * item.unitVal)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          value={qty || ''}
                          onChange={e =>
                            setDenominations(p => ({
                              ...p,
                              [item.key]: Math.max(0, parseInt(e.target.value) || 0),
                            }))
                          }
                          placeholder="0"
                          className="w-20 px-2.5 py-1.5 text-right font-bold text-[#131b2e] bg-white border border-[#c4c5d7] rounded-lg text-sm tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                        />
                        <span className="text-xs text-[#434655] font-medium">lbr</span>
                      </div>
                    </div>
                  );
                })}

                <div className="p-3 bg-[#f2f3ff] rounded-xl flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#131b2e] text-sm">Uang Koin Logam</span>
                    <p className="text-[11px] text-[#434655]">Total nilai koin (Rp)</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={denominations.coins || ''}
                      onChange={e =>
                        setDenominations(p => ({ ...p, coins: Math.max(0, parseInt(e.target.value) || 0) }))
                      }
                      placeholder="0"
                      className="w-24 px-2.5 py-1.5 text-right font-bold text-[#131b2e] bg-white border border-[#c4c5d7] rounded-lg text-sm tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                    />
                    <span className="text-xs text-[#434655] font-medium">Rp</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-[#131b2e] mb-1">Kasir Bertugas</label>
                  <input
                    type="text"
                    value={cashierName}
                    onChange={e => setCashierName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#c4c5d7] bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#131b2e] mb-1">
                    Catatan Serah Terima / Shift
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Shift 1 selesai, laci kasir rapi."
                    value={closingNotes}
                    onChange={e => setClosingNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#c4c5d7] bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                  />
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Reconciliation Summary & Final Action */}
            <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-[#c4c5d7]/30 shadow-sm flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <h3 className="font-display font-semibold text-[#131b2e] text-base flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#004f35]" />
                  <span>Rekapitulasi Tutup Kas Hari Ini</span>
                </h3>

                <div className="space-y-2.5 text-xs text-[#434655] tabular-nums">
                  <div className="flex justify-between py-1 border-b border-[#c4c5d7]/30">
                    <span>Penjualan Kasir Hari Ini (Tunai):</span>
                    <span className="font-semibold text-[#131b2e]">{formatRupiah(todayCashCalculation.salesCash)}</span>
                  </div>
                  {todayCashCalculation.debtSettlementsCash > 0 && (
                    <div className="flex justify-between py-1 border-b border-[#c4c5d7]/30">
                      <span>(+) Pelunasan Kasbon (Tunai):</span>
                      <span className="font-semibold text-[#004f35]">
                        +{formatRupiah(todayCashCalculation.debtSettlementsCash)}
                      </span>
                    </div>
                  )}
                  {todayCashCalculation.depositTopUpsCash > 0 && (
                    <div className="flex justify-between py-1 border-b border-[#c4c5d7]/30">
                      <span>(+) Top-Up Saldo Deposit (Tunai):</span>
                      <span className="font-semibold text-[#004f35]">
                        +{formatRupiah(todayCashCalculation.depositTopUpsCash)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between py-1 border-b border-[#c4c5d7]/30">
                    <span>Kas Masuk Manual Hari Ini:</span>
                    <span className="font-semibold text-[#004f35]">
                      +{formatRupiah(todayCashCalculation.manualInCash)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#c4c5d7]/30">
                    <span>Pengeluaran Kas Hari Ini:</span>
                    <span className="font-semibold text-[#ba1a1a]">
                      -{formatRupiah(todayCashCalculation.expensesCash + todayCashCalculation.manualOutCash)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-b-2 border-[#c4c5d7] font-bold text-sm text-[#131b2e]">
                    <span>Saldo Kas Sistem Tercatat:</span>
                    <span>{formatRupiah(todayCashCalculation.expectedCash)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 font-bold text-sm text-[#131b2e] bg-[#f2f3ff] px-3 rounded-lg">
                    <span>Total Uang Fisik Dihitung:</span>
                    <span className="text-[#0037b0]">{formatRupiah(todayCashCalculation.physicalTotal)}</span>
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                    todayCashCalculation.difference === 0
                      ? 'bg-[#006a48]/10 border-[#006a48]/30 text-[#004f35]'
                      : todayCashCalculation.difference > 0
                      ? 'bg-[#dce1ff]/60 border-[#0037b0]/20 text-[#0037b0]'
                      : 'bg-[#ffdad6] border-[#ba1a1a]/30 text-[#93000a]'
                  }`}
                >
                  {todayCashCalculation.difference === 0 ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-bold text-sm tabular-nums">
                      {todayCashCalculation.difference === 0
                        ? 'Saldo Kas Sesuai (Cocok)'
                        : todayCashCalculation.difference > 0
                        ? `Selisih Lebih: +${formatRupiah(todayCashCalculation.difference)}`
                        : `Selisih Kurang: ${formatRupiah(todayCashCalculation.difference)}`}
                    </p>
                    <p className="text-xs mt-0.5 opacity-90">
                      {todayCashCalculation.difference === 0
                        ? 'Jumlah uang fisik di laci kasir persis cocok dengan pencatatan sistem.'
                        : todayCashCalculation.difference > 0
                        ? 'Terdapat uang fisik lebih banyak di laci dibanding catatan sistem.'
                        : 'Uang fisik di laci kasir kurang dari catatan sistem. Harap periksa kembali kembalian atau pengeluaran.'}
                    </p>
                  </div>
                </div>
              </div>

              <button
                id="btn-save-cash-closing"
                type="button"
                onClick={handleSaveCashClosing}
                className="w-full py-3 px-4 rounded-xl bg-[#1d4ed8] hover:bg-[#0037b0] text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Simpan Rekap Tutup Kas</span>
              </button>
            </div>
          </div>

          {/* History of Cash Closings */}
          <div className="bg-white rounded-xl border border-[#c4c5d7]/30 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-[#c4c5d7]/30 flex items-center justify-between bg-[#f2f3ff]/50">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#0037b0]" />
                <h3 className="font-display font-semibold text-[#131b2e] text-sm">Riwayat Rekap Tutup Kas Harian</h3>
              </div>
              <span className="text-xs text-[#434655] tabular-nums">{cashClosings.length} rekaman</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f2f3ff] border-b border-[#c4c5d7]/40 text-[#434655] font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Tanggal &amp; Jam</th>
                    <th className="py-2.5 px-4">Kasir Bertugas</th>
                    <th className="py-2.5 px-4 text-right">Kas Sistem</th>
                    <th className="py-2.5 px-4 text-right">Uang Fisik Laci</th>
                    <th className="py-2.5 px-4 text-center">Status Selisih</th>
                    <th className="py-2.5 px-4">Catatan</th>
                    <th className="py-2.5 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c4c5d7]/25">
                  {cashClosings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#747686]">
                        Belum ada riwayat tutup kas yang tersimpan.
                      </td>
                    </tr>
                  ) : (
                    cashClosings.map(c => (
                      <tr key={c.id} className="hover:bg-[#f2f3ff]/60">
                        <td className="py-3 px-4 whitespace-nowrap font-medium text-[#131b2e] tabular-nums">
                          {formatDate(c.timestamp)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#131b2e]">{c.cashierName}</td>
                        <td className="py-3 px-4 text-right font-medium text-[#434655] tabular-nums">
                          {formatRupiah(c.systemCashExpected)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#131b2e] tabular-nums">
                          {formatRupiah(c.physicalCashActual)}
                        </td>
                        <td className="py-3 px-4 text-center tabular-nums">
                          <span
                            className={`text-xs font-bold ${
                              c.difference === 0
                                ? 'text-[#004f35]'
                                : c.difference > 0
                                ? 'text-[#0037b0]'
                                : 'text-[#ba1a1a]'
                            }`}
                          >
                            {c.difference === 0
                              ? 'PAS (COCOK)'
                              : c.difference > 0
                              ? `+${formatRupiah(c.difference)}`
                              : `${formatRupiah(c.difference)}`}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#434655] max-w-xs truncate">{c.notes || '-'}</td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => exportCashClosingToPDF(c, storeSettings)}
                              className="p-1.5 text-[#0037b0] hover:bg-[#eaedff] rounded-lg cursor-pointer"
                              title="Cetak Berita Acara PDF"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('Hapus arsip rekap tutup kas ini?')) {
                                  deleteCashClosingRecord(c.id);
                                }
                              }}
                              className="p-1.5 text-[#747686] hover:text-[#ba1a1a] rounded-lg hover:bg-[#ffdad6] cursor-pointer"
                              title="Hapus Rekap"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: LAPORAN ARUS KAS (CASH FLOW STATEMENT) */}
      {/* ========================================================================= */}
      {activeTab === 'cash_flow' && (
        <div className="space-y-5">
          {/* Controls */}
          <div className="bg-white p-4 rounded-xl border border-[#c4c5d7]/30 shadow-sm space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['today', '7days', 'this_month', 'last_month', 'custom'] as PeriodOption[]).map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPeriodOption(opt)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      periodOption === opt
                        ? 'bg-[#1d4ed8] text-white shadow-2xs font-bold'
                        : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#e2e7ff] hover:text-[#131b2e]'
                    }`}
                  >
                    {opt === 'today' && 'Hari Ini'}
                    {opt === '7days' && '7 Hari'}
                    {opt === 'this_month' && 'Bulan Ini'}
                    {opt === 'last_month' && 'Bulan Lalu'}
                    {opt === 'custom' && 'Pilih Tanggal'}
                  </button>
                ))}
              </div>

              <button
                id="btn-export-pdf-cashflow"
                type="button"
                onClick={() => exportCashFlowToPDF(cashFlowData, storeSettings)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] text-xs font-semibold shadow-2xs cursor-pointer self-start md:self-auto"
              >
                <Printer className="w-3.5 h-3.5 text-[#0037b0]" />
                <span>Cetak Laporan Arus Kas (PDF)</span>
              </button>
            </div>

            {/* Custom Date Picker Section for Cash Flow */}
            {periodOption === 'custom' && (
              <div className="pt-3 space-y-2.5 bg-[#f2f3ff] p-3.5 rounded-xl border border-[#c4c5d7]/40">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-[#131b2e] font-bold flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#0037b0]" />
                        <span>Dari Tanggal:</span>
                      </label>
                      <input
                        type="date"
                        value={customStartDate}
                        onChange={e => setCustomStartDate(e.target.value)}
                        className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-[#c4c5d7] bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8] cursor-pointer"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-[#131b2e] font-bold flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#0037b0]" />
                        <span>Sampai Tanggal:</span>
                      </label>
                      <input
                        type="date"
                        value={customEndDate}
                        onChange={e => setCustomEndDate(e.target.value)}
                        className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-[#c4c5d7] bg-white text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8] cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="text-xs text-[#434655] font-medium flex items-center gap-1.5 tabular-nums">
                    <span>Periode Arus Kas:</span>
                    <span className="font-bold text-[#0037b0]">
                      {formatDateOnly(startDate.toISOString())} s/d {formatDateOnly(endDate.toISOString())}
                    </span>
                  </div>
                </div>

                {/* Quick Presets for Custom Date Range */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#c4c5d7]/40">
                  <span className="text-[11px] text-[#434655] font-semibold mr-1">Pintasan Periode:</span>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      const y = d.getFullYear();
                      const m = String(d.getMonth() + 1).padStart(2, '0');
                      const lastDay = new Date(y, d.getMonth() + 1, 0).getDate();
                      setCustomStartDate(`${y}-${m}-01`);
                      setCustomEndDate(`${y}-${m}-${String(lastDay).padStart(2, '0')}`);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#eaedff] text-[#131b2e] text-[11px] font-semibold border border-[#c4c5d7]/50 transition cursor-pointer"
                  >
                    Bulan Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setMonth(d.getMonth() - 1);
                      const y = d.getFullYear();
                      const m = String(d.getMonth() + 1).padStart(2, '0');
                      const lastDay = new Date(y, d.getMonth() + 1, 0).getDate();
                      setCustomStartDate(`${y}-${m}-01`);
                      setCustomEndDate(`${y}-${m}-${String(lastDay).padStart(2, '0')}`);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#ffddb8] hover:bg-[#fea619]/40 text-[#2a1700] text-[11px] font-bold transition cursor-pointer"
                  >
                    Bulan Lalu ({(() => {
                      const d = new Date();
                      d.setMonth(d.getMonth() - 1);
                      return d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
                    })()})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      const y = d.getFullYear();
                      setCustomStartDate(`${y}-01-01`);
                      setCustomEndDate(`${y}-12-31`);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#eaedff] text-[#131b2e] text-[11px] font-semibold border border-[#c4c5d7]/50 transition cursor-pointer"
                  >
                    Tahun {new Date().getFullYear()} Penuh
                  </button>
                </div>
              </div>
            )}
          </div>

          {syncNotice && (
            <div className="p-3.5 bg-[#006a48]/10 border border-[#006a48]/30 text-[#004f35] rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{syncNotice}</span>
            </div>
          )}

          {unrecordedHistoryCount > 0 && (
            <div className="p-3.5 bg-[#ffddb8]/60 border border-[#fea619]/50 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <span className="p-2 rounded-lg bg-[#855300] text-white shrink-0">
                  <DollarSign size={16} />
                </span>
                <div>
                  <h4 className="text-xs font-bold text-[#131b2e]">
                    Ada {unrecordedHistoryCount} Barang Belanja di Riwayat Belanja yang Belum Masuk Kas
                  </h4>
                  <p className="text-[11px] text-[#434655] mt-0.5">
                    Klik tombol untuk memasukkan semua riwayat belanja ke pengeluaran kas (Belanja Bahan Baku) agar muncul di Laporan Arus Kas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const res = recordAllHistoryShoppingItemsToExpenses();
                  setSyncNotice(
                    `✅ Berhasil memasukkan ${res.count} barang riwayat belanja ke Pengeluaran Kas (Total: ${formatRupiah(res.totalAmount)})!`
                  );
                  setTimeout(() => setSyncNotice(null), 5000);
                }}
                className="px-3.5 py-2 bg-[#006a48] hover:bg-[#004f35] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer shrink-0"
              >
                <DollarSign size={14} />
                <span>Masukkan ke Kas Sekarang</span>
              </button>
            </div>
          )}

          {/* Cash Flow Statement Sheet */}
          <div className="bg-white rounded-xl border border-[#c4c5d7]/30 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-[#c4c5d7]/30 bg-[#f2f3ff]/60">
              <h2 className="font-display text-base font-bold text-[#131b2e]">
                Laporan Arus Kas (Cash Flow Statement)
              </h2>
              <p className="text-xs text-[#434655] mt-0.5 tabular-nums">
                Standar Akuntansi Keuangan EMKM · Periode: {cashFlowData.periodLabel} (
                {formatDateOnly(cashFlowData.startDate)} s/d {formatDateOnly(cashFlowData.endDate)})
              </p>
            </div>

            <div className="p-5 space-y-6 text-xs text-[#434655] tabular-nums">
              {/* Saldo Awal */}
              <div className="flex justify-between items-center py-2.5 px-3 bg-[#f2f3ff] rounded-xl font-bold text-[#131b2e]">
                <span className="text-[11px] font-bold tracking-wide">SALDO KAS AWAL PERIODE</span>
                <span className="text-sm">{formatRupiah(cashFlowData.initialCashBalance)}</span>
              </div>

              {/* A. Aktivitas Operasional */}
              <div className="space-y-2">
                <div className="flex justify-between items-center pb-1 border-b border-[#c4c5d7]/50 font-bold text-[#131b2e] text-xs">
                  <span>A. ARUS KAS DARI AKTIVITAS OPERASIONAL</span>
                </div>
                <div className="pl-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span>(+) Penerimaan Penjualan Kasir (Tunai)</span>
                    <span className="font-semibold text-[#131b2e]">{formatRupiah(cashFlowData.operatingInflows.salesCash)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>(+) Penerimaan Penjualan Kasir (Non-Tunai / QRIS / Transfer)</span>
                    <span className="font-semibold text-[#131b2e]">
                      {formatRupiah(cashFlowData.operatingInflows.salesNonCash)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>(+) Penerimaan Pelunasan Kasbon Pelanggan</span>
                    <span className="font-semibold text-[#131b2e]">
                      {formatRupiah(cashFlowData.operatingInflows.debtSettlements)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>(+) Penerimaan Top-Up Saldo Deposit Pelanggan</span>
                    <span className="font-semibold text-[#131b2e]">
                      {formatRupiah(cashFlowData.operatingInflows.depositTopUps)}
                    </span>
                  </div>
                  {cashFlowData.operatingInflows.otherOperating > 0 && (
                    <div className="flex justify-between">
                      <span>(+) Pendapatan Operasional Lainnya</span>
                      <span className="font-semibold text-[#131b2e]">
                        {formatRupiah(cashFlowData.operatingInflows.otherOperating)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1.5 border-t border-[#c4c5d7]/30 font-semibold text-[#004f35]">
                    <span>Total Penerimaan Kas Operasional</span>
                    <span>{formatRupiah(cashFlowData.operatingInflows.total)}</span>
                  </div>

                  <div className="pt-2 space-y-1.5">
                    <div className="flex justify-between">
                      <span>(-) Pembayaran Belanja Bahan Baku</span>
                      <span className="font-semibold text-[#ba1a1a]">
                        ({formatRupiah(cashFlowData.operatingOutflows.materials)})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>(-) Pembayaran Beban Operasional, Gas &amp; Listrik</span>
                      <span className="font-semibold text-[#ba1a1a]">
                        ({formatRupiah(cashFlowData.operatingOutflows.operationalUtilities)})
                      </span>
                    </div>
                    {cashFlowData.operatingOutflows.salaries > 0 && (
                      <div className="flex justify-between">
                        <span>(-) Pembayaran Gaji &amp; Upah Karyawan</span>
                        <span className="font-semibold text-[#ba1a1a]">
                          ({formatRupiah(cashFlowData.operatingOutflows.salaries)})
                        </span>
                      </div>
                    )}
                    {cashFlowData.operatingOutflows.rent > 0 && (
                      <div className="flex justify-between">
                        <span>(-) Pembayaran Sewa Tempat &amp; Bangunan</span>
                        <span className="font-semibold text-[#ba1a1a]">
                          ({formatRupiah(cashFlowData.operatingOutflows.rent)})
                        </span>
                      </div>
                    )}
                    {cashFlowData.operatingOutflows.packaging > 0 && (
                      <div className="flex justify-between">
                        <span>(-) Pembelian Kemasan &amp; Peralatan Habis Pakai</span>
                        <span className="font-semibold text-[#ba1a1a]">
                          ({formatRupiah(cashFlowData.operatingOutflows.packaging)})
                        </span>
                      </div>
                    )}
                    {cashFlowData.operatingOutflows.otherExpenses > 0 && (
                      <div className="flex justify-between">
                        <span>(-) Beban Pengeluaran Lainnya</span>
                        <span className="font-semibold text-[#ba1a1a]">
                          ({formatRupiah(cashFlowData.operatingOutflows.otherExpenses)})
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between pt-1.5 border-t border-[#c4c5d7]/30 font-semibold text-[#ba1a1a]">
                      <span>Total Pengeluaran Kas Operasional</span>
                      <span>({formatRupiah(cashFlowData.operatingOutflows.total)})</span>
                    </div>

                    {cashFlowData.operatingOutflows.total === 0 && (
                      <div className="mt-2.5 p-3.5 bg-[#ffddb8]/50 border border-[#fea619]/40 rounded-xl text-xs text-[#2a1700] space-y-2">
                        <div className="flex items-center gap-1.5 font-bold text-[#855300]">
                          <Info className="w-4 h-4 shrink-0" />
                          <span>Kenapa Pengeluaran Masih Kosong (Rp 0)?</span>
                        </div>
                        <p className="text-[#434655] text-[11px] leading-relaxed">
                          Pengeluaran kas operasional tercatat <b>(Rp 0)</b> karena belum ada transaksi kas keluar yang dibukukan untuk periode ini.
                          {unrecordedHistoryCount > 0 && (
                            <> Ditemukan <b>{unrecordedHistoryCount} barang di Riwayat Belanja</b> yang belum dimasukkan ke Pengeluaran Kas.</>
                          )}
                          {pendingShoppingCount > 0 && (
                            <> Ada juga <b>{pendingShoppingCount} item di Catatan Belanja Bahan</b> yang masih berstatus <i>Rencana Belanja (Pending)</i>.</>
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {unrecordedHistoryCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const res = recordAllHistoryShoppingItemsToExpenses();
                                setSyncNotice(
                                  `✅ Berhasil memasukkan ${res.count} barang riwayat belanja ke Pengeluaran Kas (Total: ${formatRupiah(res.totalAmount)})!`
                                );
                                setTimeout(() => setSyncNotice(null), 5000);
                              }}
                              className="px-3 py-1.5 bg-[#006a48] hover:bg-[#004f35] text-white rounded-lg font-bold text-xs shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>Masukkan {unrecordedHistoryCount} Barang Belanja ke Kas</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openManualEntryModal('KAS_KELUAR')}
                            className="px-3 py-1.5 bg-[#ba1a1a] hover:bg-[#93000a] text-white rounded-lg font-bold text-xs shadow-2xs transition flex items-center gap-1 cursor-pointer"
                          >
                            <MinusCircle className="w-3.5 h-3.5" />
                            <span>Catat Kas Keluar Langsung</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-between items-center py-2 px-3 bg-[#f2f3ff] rounded-lg font-bold text-[#131b2e] mt-2">
                  <span>Arus Kas Bersih dari Aktivitas Operasional</span>
                  <span className={cashFlowData.netOperatingCashFlow >= 0 ? 'text-[#004f35]' : 'text-[#ba1a1a]'}>
                    {formatRupiah(cashFlowData.netOperatingCashFlow)}
                  </span>
                </div>
              </div>

              {/* B. Aktivitas Investasi */}
              <div className="space-y-2">
                <div className="flex justify-between items-center pb-1 border-b border-[#c4c5d7]/50 font-bold text-[#131b2e] text-xs">
                  <span>B. ARUS KAS DARI AKTIVITAS INVESTASI</span>
                </div>
                <div className="pl-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span>(-) Pembelian Peralatan &amp; Aset Warung Jangka Panjang</span>
                    <span className="font-semibold text-[#ba1a1a]">
                      {cashFlowData.investingOutflows.assetsAndEquipment > 0
                        ? `(${formatRupiah(cashFlowData.investingOutflows.assetsAndEquipment)})`
                        : 'Rp 0'}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center py-2 px-3 bg-[#f2f3ff] rounded-lg font-bold text-[#131b2e]">
                  <span>Arus Kas Bersih dari Aktivitas Investasi</span>
                  <span className={cashFlowData.netInvestingCashFlow >= 0 ? 'text-[#131b2e]' : 'text-[#ba1a1a]'}>
                    {formatRupiah(cashFlowData.netInvestingCashFlow)}
                  </span>
                </div>
              </div>

              {/* C. Aktivitas Pendanaan */}
              <div className="space-y-2">
                <div className="flex justify-between items-center pb-1 border-b border-[#c4c5d7]/50 font-bold text-[#131b2e] text-xs">
                  <span>C. ARUS KAS DARI AKTIVITAS PENDANAAN</span>
                </div>
                <div className="pl-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span>(+) Setoran Modal Usaha Pemilik</span>
                    <span className="font-semibold text-[#004f35]">
                      {formatRupiah(cashFlowData.financingInflows.capitalInjections)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>(-) Prive / Penarikan Kas Pemilik</span>
                    <span className="font-semibold text-[#ba1a1a]">
                      {cashFlowData.financingOutflows.ownerDrawingsPrive > 0
                        ? `(${formatRupiah(cashFlowData.financingOutflows.ownerDrawingsPrive)})`
                        : 'Rp 0'}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center py-2 px-3 bg-[#f2f3ff] rounded-lg font-bold text-[#131b2e]">
                  <span>Arus Kas Bersih dari Aktivitas Pendanaan</span>
                  <span className={cashFlowData.netFinancingCashFlow >= 0 ? 'text-[#004f35]' : 'text-[#ba1a1a]'}>
                    {formatRupiah(cashFlowData.netFinancingCashFlow)}
                  </span>
                </div>
              </div>

              {/* D. Rekapitulasi Akhir */}
              <div className="space-y-2 pt-3 border-t-2 border-[#c4c5d7]/60">
                <div className="flex justify-between items-center py-2 px-3 bg-[#eaedff] rounded-lg font-bold text-[#131b2e]">
                  <span>Kenaikan / (Penurunan) Kas Bersih Periode Ini</span>
                  <span className={cashFlowData.netCashChange >= 0 ? 'text-[#004f35]' : 'text-[#ba1a1a]'}>
                    {formatRupiah(cashFlowData.netCashChange)}
                  </span>
                </div>

                <div className="flex justify-between items-center py-3 px-4 bg-[#131b2e] text-white rounded-xl font-bold text-sm shadow-xs">
                  <span className="tracking-wide">SALDO KAS AKHIR PERIODE</span>
                  <span className="text-[#fea619] text-base">{formatRupiah(cashFlowData.endingCashBalance)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL CATAT KAS MASUK / KELUAR */}
      {/* ========================================================================= */}
      {isEntryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#131b2e]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setIsEntryModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-[#c4c5d7]/40 space-y-4 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#c4c5d7]/30 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                    entryType === 'KAS_MASUK'
                      ? 'bg-[#006a48]/15 text-[#004f35]'
                      : 'bg-[#ffdad6] text-[#93000a]'
                  }`}
                >
                  {entryType === 'KAS_MASUK' ? <PlusCircle className="w-5 h-5" /> : <MinusCircle className="w-5 h-5" />}
                </div>
                <h3 className="font-display font-bold text-[#131b2e] text-base">
                  {entryType === 'KAS_MASUK' ? 'Catat Kas Masuk (Pemasukan)' : 'Catat Kas Keluar (Pengeluaran)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(false)}
                className="text-[#747686] hover:text-[#131b2e] p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {entryFormError && (
              <div className="p-2.5 rounded-xl bg-[#ffdad6] text-[#93000a] text-xs font-semibold">
                {entryFormError}
              </div>
            )}

            <form onSubmit={handleSaveManualEntry} className="space-y-4 overflow-y-auto pr-1">
              {/* Type Switcher */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#f2f3ff] rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('KAS_MASUK');
                    const available = bookkeepingCategories.filter(c => c.type === 'KAS_MASUK');
                    if (!available.some(c => c.name === entryCategory)) {
                      setEntryCategory(available[0]?.name || 'Modal Awal / Tambahan Modal');
                    }
                  }}
                  className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    entryType === 'KAS_MASUK' ? 'bg-[#006a48] text-white shadow-xs' : 'text-[#434655] hover:text-[#131b2e]'
                  }`}
                >
                  + Kas Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('KAS_KELUAR');
                    const available = bookkeepingCategories.filter(c => c.type === 'KAS_KELUAR');
                    if (!available.some(c => c.name === entryCategory)) {
                      setEntryCategory(available[0]?.name || 'Prive / Penarikan Pemilik');
                    }
                  }}
                  className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    entryType === 'KAS_KELUAR' ? 'bg-[#ba1a1a] text-white shadow-xs' : 'text-[#434655] hover:text-[#131b2e]'
                  }`}
                >
                  - Kas Keluar
                </button>
              </div>

              {/* Tanggal & Waktu Transaksi */}
              <div className="bg-[#f2f3ff] p-3 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#131b2e] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#0037b0]" />
                    <span>Tanggal &amp; Waktu Transaksi *</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEntryDate(new Date().toISOString().slice(0, 10))}
                      className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition cursor-pointer ${
                        entryDate === new Date().toISOString().slice(0, 10)
                          ? 'bg-[#1d4ed8] text-white'
                          : 'bg-white text-[#434655] hover:bg-[#eaedff]'
                      }`}
                    >
                      Hari Ini
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const yesterday = new Date();
                        yesterday.setDate(yesterday.getDate() - 1);
                        setEntryDate(yesterday.toISOString().slice(0, 10));
                      }}
                      className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-white text-[#434655] hover:bg-[#eaedff] transition cursor-pointer"
                    >
                      Kemarin
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={e => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold text-[#131b2e] rounded-xl border border-[#c4c5d7] bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                  />
                  <input
                    type="time"
                    value={entryTime}
                    onChange={e => setEntryTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold text-[#131b2e] rounded-xl border border-[#c4c5d7] bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#131b2e]">Kategori Pembukuan</label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsInlineAddingCategory(prev => !prev);
                        setInlineCategoryName('');
                      }}
                      className="text-[11px] font-semibold text-[#0037b0] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>{isInlineAddingCategory ? 'Batal Tambah' : '+ Kategori Baru'}</span>
                    </button>
                    <span className="text-[#c4c5d7]">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCatFeedback(null);
                        setIsCategoryModalOpen(true);
                      }}
                      className="text-[11px] font-semibold text-[#434655] hover:text-[#131b2e] flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Tag className="w-3 h-3" />
                      <span>Kelola</span>
                    </button>
                  </div>
                </div>

                {isInlineAddingCategory && (
                  <div className="mb-2 p-2.5 bg-[#f2f3ff] border border-[#c4c5d7] rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#131b2e] flex items-center gap-1">
                        <Tag className="w-3 h-3 text-[#0037b0]" />
                        Tambah Kategori {entryType === 'KAS_MASUK' ? 'Kas Masuk' : 'Kas Keluar'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsInlineAddingCategory(false);
                          setInlineCategoryName('');
                        }}
                        className="text-[#747686] hover:text-[#131b2e]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder={`Contoh: ${entryType === 'KAS_MASUK' ? 'Bunga Bank, Titipan Barang' : 'Biaya Sewa Tempat, Uang Kebersihan'}...`}
                        value={inlineCategoryName}
                        onChange={e => setInlineCategoryName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (inlineCategoryName.trim()) {
                              const res = addBookkeepingCategory(inlineCategoryName, entryType);
                              if (res.success && res.category) {
                                setEntryCategory(res.category.name);
                                setInlineCategoryName('');
                                setIsInlineAddingCategory(false);
                              } else {
                                setEntryFormError(res.message);
                              }
                            }
                          }
                        }}
                        className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#c4c5d7] rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!inlineCategoryName.trim()) return;
                          const res = addBookkeepingCategory(inlineCategoryName, entryType);
                          if (res.success && res.category) {
                            setEntryCategory(res.category.name);
                            setInlineCategoryName('');
                            setIsInlineAddingCategory(false);
                          } else {
                            setEntryFormError(res.message);
                          }
                        }}
                        className="px-3 py-1.5 bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-lg text-xs font-bold shrink-0 transition cursor-pointer"
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                )}

                <select
                  value={entryCategory}
                  onChange={e => {
                    if (e.target.value === '__NEW__') {
                      setIsInlineAddingCategory(true);
                    } else {
                      setEntryCategory(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#c4c5d7] bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8] font-medium"
                >
                  {bookkeepingCategories
                    .filter(c => c.type === entryType)
                    .map(cat => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name} {!cat.isSystem ? '(Kustom)' : ''}
                      </option>
                    ))}
                  <option value="__NEW__" className="text-[#0037b0] font-bold">
                    + Tambah Kategori Baru...
                  </option>
                </select>
              </div>

              {/* Account / Channel */}
              <div>
                <label className="block text-xs font-semibold text-[#131b2e] mb-1">Saluran Kas / Akun</label>
                <select
                  value={entryAccount}
                  onChange={e => setEntryAccount(e.target.value as CashAccountType)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#c4c5d7] bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                >
                  <option value="KAS_TUNAI">Kas Tunai (Laci Kasir)</option>
                  <option value="BANK_TRANSFER">Rekening Bank</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>

              {/* Nominal Amount */}
              <div>
                <label className="block text-xs font-semibold text-[#131b2e] mb-1">Nominal (Rp)</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 500000"
                  value={entryAmount}
                  onChange={e => {
                    const clean = e.target.value.replace(/\D/g, '');
                    setEntryAmount(clean ? parseInt(clean).toLocaleString('id-ID') : '');
                  }}
                  className="w-full px-3 py-2 text-base font-bold text-[#131b2e] rounded-xl border border-[#c4c5d7] tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                />
              </div>

              {/* Title / Description */}
              <div>
                <label className="block text-xs font-semibold text-[#131b2e] mb-1">Keterangan / Judul Transaksi</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tambah modal kas awal laci"
                  value={entryTitle}
                  onChange={e => setEntryTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#c4c5d7] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#c4c5d7]/30">
                <button
                  type="button"
                  onClick={() => setIsEntryModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#434655] hover:bg-[#f2f3ff] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 rounded-xl text-xs font-bold text-white shadow-xs cursor-pointer ${
                    entryType === 'KAS_MASUK'
                      ? 'bg-[#006a48] hover:bg-[#004f35]'
                      : 'bg-[#ba1a1a] hover:bg-[#93000a]'
                  }`}
                >
                  Simpan Catatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUCCESS CASH CLOSING POPUP */}
      {/* ========================================================================= */}
      {closingSuccessDialog && (
        <div className="fixed inset-0 z-50 bg-[#131b2e]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#c4c5d7]/40 space-y-4 my-auto max-h-[90vh] overflow-y-auto">
            <div className="w-12 h-12 rounded-full bg-[#006a48]/15 text-[#004f35] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-display font-bold text-[#131b2e] text-base">
                Rekap Tutup Kas Berhasil Disimpan
              </h3>
              <p className="text-xs text-[#434655]">
                Berita acara opname laci kasir per tanggal {formatDateOnly(closingSuccessDialog.timestamp)} telah tercatat dalam riwayat pembukuan.
              </p>
            </div>

            <div className="p-3 bg-[#f2f3ff] rounded-xl space-y-1.5 text-xs text-[#434655] tabular-nums">
              <div className="flex justify-between">
                <span>Kasir Bertugas:</span>
                <span className="font-semibold text-[#131b2e]">{closingSuccessDialog.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span>Kas Sistem:</span>
                <span className="font-semibold text-[#131b2e]">
                  {formatRupiah(closingSuccessDialog.systemCashExpected)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Uang Fisik Dihitung:</span>
                <span className="font-bold text-[#131b2e]">
                  {formatRupiah(closingSuccessDialog.physicalCashActual)}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-[#c4c5d7]/50 font-bold">
                <span>Selisih Kas:</span>
                <span className={closingSuccessDialog.difference === 0 ? 'text-[#004f35]' : 'text-[#ba1a1a]'}>
                  {closingSuccessDialog.difference >= 0 ? '+' : ''}
                  {formatRupiah(closingSuccessDialog.difference)} (
                  {closingSuccessDialog.difference === 0 ? 'COCOK' : 'SELISIH'})
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  exportCashClosingToPDF(closingSuccessDialog, storeSettings);
                  setClosingSuccessDialog(null);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1d4ed8] hover:bg-[#0037b0] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Berita Acara (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => setClosingSuccessDialog(null)}
                className="w-full py-2 px-4 rounded-xl text-[#434655] hover:bg-[#f2f3ff] font-semibold text-xs cursor-pointer"
              >
                Tutup Jendela
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* QUICK AUTO-JOURNAL SETTINGS MODAL */}
      {/* ========================================================================= */}
      {isAutoJournalSettingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#131b2e]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setIsAutoJournalSettingsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-[#c4c5d7]/40 space-y-4 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#c4c5d7]/30 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#ffddb8] text-[#855300] flex items-center justify-center">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-[#131b2e] text-sm">
                    Pengaturan Auto-Jurnal Kasir POS
                  </h3>
                  <p className="text-xs text-[#434655]">
                    Konfigurasi otomatisasi pencatatan dari kasir ke buku kas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAutoJournalSettingsOpen(false)}
                className="p-1 rounded-lg text-[#747686] hover:text-[#131b2e] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs overflow-y-auto flex-1 pr-1">
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#f2f3ff]">
                <div>
                  <p className="font-bold text-[#131b2e]">Aktifkan Auto-Jurnal Penjualan</p>
                  <p className="text-[#434655] text-[11px] mt-0.5">
                    Setiap transaksi kasir langsung tercatat ke Buku Mutasi Kas tanpa input manual
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storeSettings.autoJournalEnabled !== false}
                    onChange={e => updateStoreSettings({ autoJournalEnabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#c4c5d7] peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#c4c5d7] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1d4ed8]"></div>
                </label>
              </div>

              <div className="space-y-2">
                <label className="font-bold text-[#131b2e] block">Metode Klasifikasi Jurnal</label>

                <div
                  onClick={() => updateStoreSettings({ autoJournalMode: 'DETAILED_PER_CATEGORY' })}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    storeSettings.autoJournalMode !== 'SIMPLE_PER_INVOICE'
                      ? 'bg-[#eaedff] border-[#1d4ed8]'
                      : 'bg-white border-[#c4c5d7]/60 hover:border-[#0037b0]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#131b2e]">Rinci per Kategori Menu (Direkomendasikan)</span>
                    <span className="text-[11px] font-bold text-[#004f35]">Presisi</span>
                  </div>
                  <p className="text-[#434655] text-[11px] mt-1">
                    Jika 1 nota berisi Makanan (Rp 30.000) dan Minuman (Rp 15.000), buku kas mencatat 2 baris terpisah sesuai kategori untuk analisis laba yang akurat.
                  </p>
                </div>

                <div
                  onClick={() => updateStoreSettings({ autoJournalMode: 'SIMPLE_PER_INVOICE' })}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    storeSettings.autoJournalMode === 'SIMPLE_PER_INVOICE'
                      ? 'bg-[#eaedff] border-[#1d4ed8]'
                      : 'bg-white border-[#c4c5d7]/60 hover:border-[#0037b0]'
                  }`}
                >
                  <span className="font-bold text-[#131b2e]">Ringkas per Nota Kasir (1 Baris per Transaksi)</span>
                  <p className="text-[#434655] text-[11px] mt-1">
                    Setiap transaksi dicatat sebagai 1 baris akumulatif 'Penjualan Kasir POS' tanpa memecah kategori menu.
                  </p>
                </div>
              </div>

              <div className="p-3 bg-[#f2f3ff] rounded-xl text-[11px] text-[#434655] flex items-start gap-2">
                <Info className="w-4 h-4 text-[#0037b0] shrink-0 mt-0.5" />
                <p>
                  Perubahan pengaturan berlaku seketika secara real-time pada seluruh tampilan mutasi, laporan laba rugi, dan rekap tutup kas.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#c4c5d7]/30">
              <button
                type="button"
                onClick={() => setIsAutoJournalSettingsOpen(false)}
                className="px-4 py-2 bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Selesai &amp; Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* POS TRANSACTION RECEIPT MODAL */}
      {/* ========================================================================= */}
      {selectedAutoJournalTrx && (
        <div
          className="fixed inset-0 z-50 bg-[#131b2e]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setSelectedAutoJournalTrx(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-[#c4c5d7]/40 space-y-4 my-auto max-h-[90vh] flex flex-col cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 justify-between border-b border-[#c4c5d7]/30 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#dce1ff] text-[#0037b0] flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-[#131b2e] text-sm">Rincian Nota Transaksi POS</h3>
                  <p className="text-xs text-[#434655] tabular-nums">
                    Invoice: {selectedAutoJournalTrx.invoiceNumber || selectedAutoJournalTrx.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAutoJournalTrx(null)}
                className="p-1 rounded-lg text-[#747686] hover:text-[#131b2e] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs overflow-y-auto flex-1 pr-1 tabular-nums">
              <div className="p-3 bg-[#f2f3ff] rounded-xl space-y-1.5">
                <div className="flex justify-between text-[#434655]">
                  <span>Waktu Transaksi:</span>
                  <span className="font-semibold text-[#131b2e]">{formatDate(selectedAutoJournalTrx.timestamp)}</span>
                </div>
                <div className="flex justify-between text-[#434655]">
                  <span>Kasir Bertugas:</span>
                  <span className="font-semibold text-[#131b2e]">
                    {selectedAutoJournalTrx.cashierName || 'Kasir'}
                  </span>
                </div>
                <div className="flex justify-between text-[#434655]">
                  <span>Metode Pembayaran:</span>
                  <span className="font-bold text-[#0037b0]">{selectedAutoJournalTrx.paymentMethod}</span>
                </div>
                {selectedAutoJournalTrx.customerName && (
                  <div className="flex justify-between text-[#434655]">
                    <span>Pelanggan:</span>
                    <span className="font-semibold text-[#131b2e]">{selectedAutoJournalTrx.customerName}</span>
                  </div>
                )}
              </div>

              <div>
                <p className="font-bold text-[#131b2e] mb-2">
                  Daftar Item Belanja ({selectedAutoJournalTrx.items?.length || 0})
                </p>
                <div className="space-y-1.5 divide-y divide-[#c4c5d7]/30 max-h-48 overflow-y-auto">
                  {selectedAutoJournalTrx.items?.map((item: any, idx: number) => (
                    <div key={idx} className="pt-1.5 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-[#131b2e]">{item.name || item.product?.name}</p>
                        <p className="text-[11px] text-[#434655]">
                          {item.quantity} x {formatRupiah(item.effectivePrice || item.price || item.product?.price || 0)}
                        </p>
                      </div>
                      <span className="font-bold text-[#131b2e]">
                        {formatRupiah(item.subtotal || (item.effectivePrice || item.price || 0) * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-[#f2f3ff] rounded-xl space-y-1">
                <div className="flex justify-between text-[#434655]">
                  <span>Subtotal:</span>
                  <span className="font-medium">
                    {formatRupiah(selectedAutoJournalTrx.subtotal || selectedAutoJournalTrx.finalAmount)}
                  </span>
                </div>
                {selectedAutoJournalTrx.discount > 0 && (
                  <div className="flex justify-between text-[#ba1a1a]">
                    <span>Diskon:</span>
                    <span className="font-semibold">-{formatRupiah(selectedAutoJournalTrx.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-[#131b2e] pt-1 border-t border-[#c4c5d7]/40">
                  <span>Total Transaksi:</span>
                  <span className="text-[#004f35]">{formatRupiah(selectedAutoJournalTrx.finalAmount)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#c4c5d7]/30">
              <button
                type="button"
                onClick={() => setSelectedAutoJournalTrx(null)}
                className="px-4 py-2 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL KELOLA KATEGORI PEMBUKUAN KAS */}
      {/* ========================================================================= */}
      {isCategoryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#131b2e]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setIsCategoryModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full p-4 sm:p-6 space-y-4 shadow-2xl border border-[#c4c5d7]/40 my-auto max-h-[90vh] flex flex-col cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#c4c5d7]/30 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#dce1ff] text-[#0037b0] flex items-center justify-center font-bold">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-[#131b2e] text-base">
                    Kelola Kategori Pembukuan Kas
                  </h3>
                  <p className="text-xs text-[#434655]">
                    Atur kategori kas masuk (+ Debit) &amp; kas keluar (- Kredit) warung Anda
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="text-[#747686] hover:text-[#131b2e] p-1.5 rounded-lg hover:bg-[#f2f3ff] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto flex-1 pr-1">
              {catFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center justify-between ${
                    catFeedback.type === 'success'
                      ? 'bg-[#006a48]/10 text-[#004f35] border border-[#006a48]/30'
                      : 'bg-[#ffdad6] text-[#93000a] border border-[#ba1a1a]/30'
                  }`}
                >
                  <span>{catFeedback.message}</span>
                  <button
                    type="button"
                    onClick={() => setCatFeedback(null)}
                    className="ml-2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="bg-[#f2f3ff] p-3.5 sm:p-4 rounded-xl space-y-3">
                <h4 className="text-xs font-bold text-[#131b2e] flex items-center gap-1.5">
                  <PlusCircle className="w-4 h-4 text-[#0037b0]" />
                  Tambah Kategori Pembukuan Baru
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-[#434655] mb-1">Jenis Kas</label>
                    <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#eaedff] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setNewCatType('KAS_MASUK')}
                        className={`py-1.5 text-[11px] font-bold rounded-md transition cursor-pointer ${
                          newCatType === 'KAS_MASUK'
                            ? 'bg-[#006a48] text-white shadow-2xs'
                            : 'text-[#434655] hover:text-[#131b2e]'
                        }`}
                      >
                        + Masuk
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewCatType('KAS_KELUAR')}
                        className={`py-1.5 text-[11px] font-bold rounded-md transition cursor-pointer ${
                          newCatType === 'KAS_KELUAR'
                            ? 'bg-[#ba1a1a] text-white shadow-2xs'
                            : 'text-[#434655] hover:text-[#131b2e]'
                        }`}
                      >
                        - Keluar
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-semibold text-[#434655] mb-1">Nama Kategori</label>
                    <input
                      type="text"
                      placeholder="Contoh: Sewa Tempat, Uang Sampah..."
                      value={newCatName}
                      onChange={e => setNewCatName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (newCatName.trim()) {
                            const res = addBookkeepingCategory(newCatName, newCatType);
                            setCatFeedback({
                              type: res.success ? 'success' : 'error',
                              message: res.message,
                            });
                            if (res.success) setNewCatName('');
                          }
                        }
                      }}
                      className="w-full px-3 py-1.5 text-xs bg-white rounded-lg border border-[#c4c5d7] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCatName.trim()) {
                          setCatFeedback({ type: 'error', message: 'Silakan isi nama kategori terlebih dahulu.' });
                          return;
                        }
                        const res = addBookkeepingCategory(newCatName, newCatType);
                        setCatFeedback({
                          type: res.success ? 'success' : 'error',
                          message: res.message,
                        });
                        if (res.success) setNewCatName('');
                      }}
                      className="w-full py-2 px-3 bg-[#1d4ed8] hover:bg-[#0037b0] text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Tambah</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex gap-1 bg-[#f2f3ff] p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setCategoryModalTab('ALL')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      categoryModalTab === 'ALL'
                        ? 'bg-white text-[#131b2e] shadow-2xs font-bold'
                        : 'text-[#434655] hover:text-[#131b2e]'
                    }`}
                  >
                    Semua ({bookkeepingCategories.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryModalTab('KAS_MASUK')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer ${
                      categoryModalTab === 'KAS_MASUK'
                        ? 'bg-[#006a48] text-white shadow-2xs font-bold'
                        : 'text-[#434655] hover:text-[#131b2e]'
                    }`}
                  >
                    <span>Kas Masuk ({bookkeepingCategories.filter(c => c.type === 'KAS_MASUK').length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryModalTab('KAS_KELUAR')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer ${
                      categoryModalTab === 'KAS_KELUAR'
                        ? 'bg-[#ba1a1a] text-white shadow-2xs font-bold'
                        : 'text-[#434655] hover:text-[#131b2e]'
                    }`}
                  >
                    <span>Kas Keluar ({bookkeepingCategories.filter(c => c.type === 'KAS_KELUAR').length})</span>
                  </button>
                </div>

                <div className="max-h-64 overflow-y-auto border border-[#c4c5d7]/50 rounded-xl divide-y divide-[#c4c5d7]/30 bg-white">
                  {bookkeepingCategories
                    .filter(c => (categoryModalTab === 'ALL' ? true : c.type === categoryModalTab))
                    .map(cat => (
                      <div
                        key={cat.id}
                        className="p-2.5 sm:px-3.5 flex items-center justify-between hover:bg-[#f2f3ff]/60 transition gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                              cat.type === 'KAS_MASUK'
                                ? 'bg-[#006a48]/15 text-[#004f35]'
                                : 'bg-[#ffdad6] text-[#93000a]'
                            }`}
                          >
                            {cat.type === 'KAS_MASUK' ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="truncate">
                            <p className="text-xs font-bold text-[#131b2e] truncate">{cat.name}</p>
                            <p className="text-[10px] text-[#434655]">
                              {cat.type === 'KAS_MASUK' ? 'Kas Masuk (+)' : 'Kas Keluar (-)'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-medium text-[#434655]">
                            {cat.isSystem ? 'Bawaan' : 'Kustom'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus kategori "${cat.name}"?`)) {
                                const res = deleteBookkeepingCategory(cat.id);
                                setCatFeedback({
                                  type: res.success ? 'success' : 'error',
                                  message: res.message,
                                });
                              }
                            }}
                            className="p-1 text-[#747686] hover:text-[#ba1a1a] hover:bg-[#ffdad6] rounded-lg transition cursor-pointer"
                            title="Hapus Kategori"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#c4c5d7]/30 shrink-0">
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="px-4 py-2 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
