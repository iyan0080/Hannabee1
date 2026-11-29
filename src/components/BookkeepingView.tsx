import React, { useState, useMemo } from 'react';
import { useRegisterModal } from '../context/ModalContext';
import { useWarung } from '../context/WarungContext';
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
  JournalCategory,
  JournalEntryType,
  CashDenomination,
  CashClosingRecord,
  JournalEntryItem,
  Transaction,
  AutoJournalMode,
} from '../types';
import {
  BookOpen,
  PlusCircle,
  MinusCircle,
  FileSpreadsheet,
  Printer,
  Download,
  Calendar,
  Filter,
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
  Clock,
  User,
  Trash2,
  RefreshCw,
  Coins,
  History,
  FileText,
  Calculator,
  ShieldCheck,
  ChevronRight,
  X,
  CreditCard,
  Zap,
  SlidersHorizontal,
  Eye,
  Tag,
  Sparkles,
  Layers,
  ShoppingBag,
  Receipt,
  Info,
  Copy,
  Check,
} from 'lucide-react';

type BookkeepingTab = 'ledger' | 'closing' | 'cash_flow';
type PeriodOption = 'today' | '7days' | 'this_month' | 'last_month' | 'custom';
type SourceFilterOption = 'ALL' | 'POS_AUTO' | 'POS_SALE' | 'POS_REFUND' | 'EXPENSE' | 'DEBT_DEPOSIT' | 'MANUAL';

export const BookkeepingView: React.FC = () => {
  const {
    storeSettings,
    updateStoreSettings,
    transactions,
    currentUser,
    manualJournals,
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
  const pendingShoppingCount = useMemo(() => shoppingItems.filter(s => s.status === 'PENDING' && !s.isArchived).length, [shoppingItems]);
  const unrecordedHistoryCount = useMemo(() => shoppingItems.filter(s => (s.isArchived || s.status === 'PURCHASED') && !s.isRecordedToExpense).length, [shoppingItems]);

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

      // Source Filter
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

      // Category Filter
      if (selectedCategoryFilter !== 'ALL' && item.category !== selectedCategoryFilter) {
        return false;
      }

      // Search Query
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
  }, [getAllJournalEntries, startDate, endDate, selectedAccount, selectedType, selectedSourceFilter, selectedCategoryFilter, searchQuery]);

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
    const posSalesEntries = rawPeriodEntries.filter(e => e.sourceType === 'POS_AUTO_SALE' || e.referenceType === 'TRANSACTION');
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

  // Overall account balances (Total All Time)
  const accountBalances = useMemo(() => {
    const all = getAllJournalEntries(undefined, undefined, 'ALL');
    let cashInDrawer = 0;
    let bankTransfer = 0;
    let qrisBalance = 0;
    let totalIn = 0;
    let totalOut = 0;

    all.forEach(item => {
      const isPlus = item.type === 'KAS_MASUK';
      const val = isPlus ? item.amount : -item.amount;

      if (isPlus) totalIn += item.amount;
      else totalOut += item.amount;

      if (item.account === 'KAS_TUNAI') cashInDrawer += val;
      else if (item.account === 'BANK_TRANSFER') bankTransfer += val;
      else if (item.account === 'QRIS') qrisBalance += val;
    });

    return {
      cashInDrawer,
      bankTransfer,
      qrisBalance,
      totalNetCash: cashInDrawer + bankTransfer + qrisBalance,
      periodIn: allFilteredEntries.filter(e => e.type === 'KAS_MASUK').reduce((a, c) => a + c.amount, 0),
      periodOut: allFilteredEntries.filter(e => e.type === 'KAS_KELUAR').reduce((a, c) => a + c.amount, 0),
    };
  }, [getAllJournalEntries, allFilteredEntries]);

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

  // Handle Submit Manual Entry
  const handleSaveManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number(entryAmount.replace(/\D/g, ''));
    if (!amountNum || amountNum <= 0) {
      alert('Silakan masukkan nominal yang valid.');
      return;
    }
    if (!entryTitle.trim()) {
      alert('Silakan masukkan keterangan transaksi.');
      return;
    }

    // Build timestamp from entryDate and entryTime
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

    // Reset Form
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

  return (
    <div id="bookkeeping-container" className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Action Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold shrink-0">
            <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
              Buku Kas & Jurnal Warung
            </h3>
            <p className="text-xs text-slate-500 truncate">
              Mutasi kas masuk/keluar, opname laci kasir, dan arus kas SAK EMKM
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            id="btn-open-income-entry"
            onClick={() => {
              setEntryType('KAS_MASUK');
              const firstCat = bookkeepingCategories.find(c => c.type === 'KAS_MASUK');
              setEntryCategory(firstCat ? firstCat.name : 'Modal Awal / Tambahan Modal');
              const now = new Date();
              setEntryDate(now.toISOString().slice(0, 10));
              setEntryTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
              setIsEntryModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Kas Masuk</span>
          </button>
          <button
            id="btn-open-expense-entry"
            onClick={() => {
              setEntryType('KAS_KELUAR');
              const firstCat = bookkeepingCategories.find(c => c.type === 'KAS_KELUAR');
              setEntryCategory(firstCat ? firstCat.name : 'Prive / Penarikan Pemilik');
              const now = new Date();
              setEntryDate(now.toISOString().slice(0, 10));
              setEntryTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
              setIsEntryModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <MinusCircle className="w-3.5 h-3.5" />
            <span>Kas Keluar</span>
          </button>
          <button
            id="btn-open-category-manager"
            onClick={() => {
              setCatFeedback(null);
              setIsCategoryModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            title="Kelola Kategori Kas Masuk & Kas Keluar"
          >
            <Tag className="w-3.5 h-3.5 text-slate-500" />
            <span>Kategori</span>
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex border border-slate-200/80 bg-white rounded-xl p-1 shadow-2xs gap-1">
        <button
          id="tab-btn-ledger"
          onClick={() => setActiveTab('ledger')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'ledger'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="truncate">Buku Kas & Mutasi</span>
        </button>

        <button
          id="tab-btn-closing"
          onClick={() => setActiveTab('closing')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'closing'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          <span className="truncate">Tutup Kas & Laci</span>
        </button>

        <button
          id="tab-btn-cashflow"
          onClick={() => setActiveTab('cash_flow')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'cash_flow'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span className="truncate">Laporan Arus Kas</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: BUKU KAS & JURNAL MUTASI */}
      {/* ========================================================================= */}
      {activeTab === 'ledger' && (
        <div className="space-y-6">
          {/* Account Balance Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Kas Tunai Laci */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Saldo Kas Tunai (Laci)</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-xl font-extrabold text-slate-800">{formatRupiah(accountBalances.cashInDrawer)}</p>
                <p className="text-xs text-slate-400 mt-0.5">Uang fisik di tempat kasir</p>
              </div>
            </div>

            {/* Rekening Bank */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Saldo Bank Transfer</span>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-xl font-extrabold text-slate-800">{formatRupiah(accountBalances.bankTransfer)}</p>
                <p className="text-xs text-slate-400 mt-0.5">{storeSettings.bankInfo || 'Rekening usaha'}</p>
              </div>
            </div>

            {/* QRIS */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Saldo QRIS Terkumpul</span>
                <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                  <QrCode className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-xl font-extrabold text-slate-800">{formatRupiah(accountBalances.qrisBalance)}</p>
                <p className="text-xs text-slate-400 mt-0.5">{storeSettings.qrisInfo || 'QRIS HannaBee'}</p>
              </div>
            </div>

            {/* Total Saldo Keseluruhan */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4 rounded-2xl shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">Total Kas Keseluruhan</span>
                <div className="w-8 h-8 rounded-lg bg-white/10 text-amber-300 flex items-center justify-center">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-xl font-extrabold text-amber-300">{formatRupiah(accountBalances.totalNetCash)}</p>
                <p className="text-xs text-slate-300 mt-0.5">Akumulasi seluruh saluran kas</p>
              </div>
            </div>
          </div>

          {/* Auto-Jurnal POS Real-Time Synchronization Banner */}
          <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-emerald-500/10 border border-amber-200/80 p-4 rounded-2xl shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-800 text-sm">Auto-Jurnal Kasir POS & Klasifikasi Kategori</h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      {storeSettings.autoJournalEnabled !== false ? 'Aktif Real-Time' : 'Non-Aktif'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Mode:{' '}
                    <span className="font-semibold text-slate-700">
                      {storeSettings.autoJournalMode === 'SIMPLE_PER_INVOICE'
                        ? 'Ringkas per Nota Kasir'
                        : 'Rinci per Kategori Menu (Makanan, Minuman, Sembako, dll.)'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="btn-open-auto-journal-settings"
                  onClick={() => setIsAutoJournalSettingsOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-600" />
                  <span>Pengaturan Auto-Jurnal</span>
                </button>
              </div>
            </div>

            {/* Auto-Jurnal Metric Breakdown per Category */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="bg-white/80 backdrop-blur-xs p-3 rounded-xl border border-amber-100/80">
                <span className="text-[11px] font-semibold text-slate-500">Total Omzet POS Terklasifikasi</span>
                <p className="text-base font-bold text-slate-800 mt-0.5">{formatRupiah(autoJournalMetrics.totalPosSales)}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{autoJournalMetrics.salesCount} transaksi terhubung</p>
              </div>

              <div className="bg-white/80 backdrop-blur-xs p-3 rounded-xl border border-amber-100/80">
                <span className="text-[11px] font-semibold text-slate-500">Retur / Pengembalian Kasir</span>
                <p className="text-base font-bold text-rose-600 mt-0.5">{formatRupiah(autoJournalMetrics.totalPosRefunds)}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{autoJournalMetrics.refundCount} transaksi retur</p>
              </div>

              <div className="bg-white/80 backdrop-blur-xs p-3 rounded-xl border border-amber-100/80">
                <span className="text-[11px] font-semibold text-slate-500">Pemasukan Bersih POS</span>
                <p className="text-base font-bold text-emerald-700 mt-0.5">{formatRupiah(autoJournalMetrics.netPosCash)}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Otomatis masuk ke Buku Kas</p>
              </div>
            </div>

            {/* Category Tags Cloud */}
            {Object.keys(autoJournalMetrics.categoryBreakdown).length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-200/50">
                <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 mr-1">
                  <Tag className="w-3 h-3 text-amber-600" />
                  Rincian Kategori:
                </span>
                {Object.entries(autoJournalMetrics.categoryBreakdown).map(([cat, amount]) => (
                  <span
                    key={cat}
                    onClick={() => setSelectedCategoryFilter(selectedCategoryFilter === cat ? 'ALL' : cat)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                      selectedCategoryFilter === cat
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-white/90 text-slate-700 hover:bg-white border border-amber-100'
                    }`}
                  >
                    <span>{cat}:</span>
                    <span className="font-bold">{formatRupiah(amount as number)}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Filter Bar & Export Actions */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Period Quick Select */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(['today', '7days', 'this_month', 'last_month', 'custom'] as PeriodOption[]).map(opt => (
                  <button
                    key={opt}
                    onClick={() => setPeriodOption(opt)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      periodOption === opt
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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

              {/* Export Buttons - 1 Kolom (Atas dan Bawah) */}
              <div className="flex flex-col gap-1.5 w-full sm:w-36 shrink-0">
                <button
                  id="btn-export-excel-bookkeeping"
                  onClick={() => exportBookkeepingToExcel(allFilteredEntries, storeSettings, periodLabel)}
                  className="w-full flex items-center justify-center sm:justify-start gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold transition-colors shadow-2xs"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Ekspor Excel</span>
                </button>
                <button
                  id="btn-export-pdf-bookkeeping"
                  onClick={() => exportBookkeepingToPDF(allFilteredEntries, storeSettings, periodLabel)}
                  className="w-full flex items-center justify-center sm:justify-start gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold transition-colors shadow-2xs"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>Cetak PDF</span>
                </button>
                <button
                  id="btn-copy-wa-bookkeeping"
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
                  className="w-full flex items-center justify-center sm:justify-start gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-2xs"
                  title="Salin ringkasan buku kas ke WhatsApp"
                >
                  {copiedWa ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                  <span>{copiedWa ? 'Tersalin!' : 'Salin ke WA'}</span>
                </button>
              </div>
            </div>

            {/* Custom Date Inputs if 'custom' selected */}
            {periodOption === 'custom' && (
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 font-medium">Dari:</label>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={e => setCustomStartDate(e.target.value)}
                    className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 font-medium">Sampai:</label>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={e => setCustomEndDate(e.target.value)}
                    className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>
            )}

            {/* Sub-Filters: Account, Source, Category, Type, Search */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
              {/* Account Filter */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Saluran Kas</label>
                <select
                  value={selectedAccount}
                  onChange={e => setSelectedAccount(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  <option value="ALL">Semua Saluran Kas</option>
                  <option value="KAS_TUNAI">Kas Tunai (Laci)</option>
                  <option value="BANK_TRANSFER">Rekening Bank</option>
                  <option value="QRIS">QRIS</option>
                  <option value="SALDO_DEPOSIT">Saldo Deposit</option>
                </select>
              </div>

              {/* Source Filter */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sumber Mutasi</label>
                <select
                  value={selectedSourceFilter}
                  onChange={e => setSelectedSourceFilter(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  <option value="ALL">Semua Sumber</option>
                  <option value="POS_AUTO">⚡ Auto-Jurnal POS (Semua)</option>
                  <option value="POS_SALE">⚡ Penjualan POS Kasir</option>
                  <option value="POS_REFUND">⚡ Retur / Refund Kasir</option>
                  <option value="EXPENSE">💼 Beban Operasional Warung</option>
                  <option value="DEBT_DEPOSIT">👥 Pelunasan Kasbon / Deposit</option>
                  <option value="MANUAL">📝 Jurnal Umum Manual</option>
                </select>
              </div>

              {/* Category Filter */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Kategori Mutasi</label>
                <select
                  value={selectedCategoryFilter}
                  onChange={e => setSelectedCategoryFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  <option value="ALL">Semua Kategori ({availableCategories.length})</option>
                  {availableCategories.map(c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* In/Out Filter */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Arah Mutasi</label>
                <select
                  value={selectedType}
                  onChange={e => setSelectedType(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  <option value="ALL">Semua (Masuk & Keluar)</option>
                  <option value="KAS_MASUK">Hanya Kas Masuk (+ Debit)</option>
                  <option value="KAS_KELUAR">Hanya Kas Keluar (- Kredit)</option>
                </select>
              </div>

              {/* Search */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Pencarian</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Nota, kategori, nama..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Period Inflow / Outflow Summary Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-emerald-50/70 border border-emerald-200/60 p-3.5 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-800">Total Kas Masuk ({periodLabel})</p>
                <p className="text-lg font-bold text-emerald-700 mt-0.5">{formatRupiah(accountBalances.periodIn)}</p>
              </div>
              <ArrowDownLeft className="w-6 h-6 text-emerald-600 bg-emerald-100 rounded-lg p-1" />
            </div>

            <div className="bg-rose-50/70 border border-rose-200/60 p-3.5 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-rose-800">Total Kas Keluar ({periodLabel})</p>
                <p className="text-lg font-bold text-rose-700 mt-0.5">{formatRupiah(accountBalances.periodOut)}</p>
              </div>
              <ArrowUpRight className="w-6 h-6 text-rose-600 bg-rose-100 rounded-lg p-1" />
            </div>

            <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-700">Selisih Kas Bersih Periode</p>
                <p
                  className={`text-lg font-bold mt-0.5 ${
                    accountBalances.periodIn - accountBalances.periodOut >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatRupiah(accountBalances.periodIn - accountBalances.periodOut)}
                </p>
              </div>
              <Coins className="w-6 h-6 text-slate-600 bg-slate-200 rounded-lg p-1" />
            </div>
          </div>

          {/* Ledger Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Buku Mutasi Kas & Jurnal Transaksi</h3>
                <p className="text-xs text-slate-400">Menampilkan {allFilteredEntries.length} baris pencatatan</p>
              </div>
              {selectedSourceFilter !== 'ALL' && (
                <button
                  onClick={() => {
                    setSelectedSourceFilter('ALL');
                    setSelectedCategoryFilter('ALL');
                  }}
                  className="text-xs text-amber-600 hover:text-amber-700 font-semibold flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Tanggal & Jam</th>
                    <th className="py-3 px-4">Tipe & Kategori</th>
                    <th className="py-3 px-4">Keterangan / Rincian</th>
                    <th className="py-3 px-4">Saluran Kas</th>
                    <th className="py-3 px-4 text-right">Kas Masuk (Debit)</th>
                    <th className="py-3 px-4 text-right">Kas Keluar (Kredit)</th>
                    <th className="py-3 px-4 text-right">Saldo Berjalan</th>
                    <th className="py-3 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allFilteredEntries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <BookOpen className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-medium">Belum ada mutasi kas pada periode & filter ini</p>
                        <p className="text-xs mt-1">Gunakan tombol 'Kas Masuk' atau 'Kas Keluar' untuk mencatat transaksi manual</p>
                      </td>
                    </tr>
                  ) : (
                    allFilteredEntries.map((item, idx) => {
                      const isAutoPos = item.sourceType === 'POS_AUTO_SALE' || item.sourceType === 'POS_AUTO_REFUND' || item.isAutoJournal;
                      const hasTrxRef = item.referenceType === 'TRANSACTION';

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {formatDate(item.timestamp)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1">
                                <span
                                  className={`inline-flex items-center gap-0.5 font-semibold text-[10px] px-1.5 py-0.5 rounded-md ${
                                    item.type === 'KAS_MASUK'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-rose-50 text-rose-700'
                                  }`}
                                >
                                  {item.type === 'KAS_MASUK' ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                                  {item.type === 'KAS_MASUK' ? 'MASUK' : 'KELUAR'}
                                </span>

                                {isAutoPos && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200" title="Dicatat otomatis dari Modul Kasir POS">
                                    <Zap className="w-2.5 h-2.5 text-amber-600 fill-amber-500" />
                                    POS
                                  </span>
                                )}
                              </div>
                              <span className="text-slate-800 font-semibold text-xs mt-0.5">{item.category}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 max-w-xs">
                            <p className="font-semibold text-slate-800">{item.title}</p>
                            {item.notes && <p className="text-slate-400 text-[11px] truncate mt-0.5">{item.notes}</p>}
                            {item.customerName && (
                              <p className="text-slate-500 text-[10px] mt-0.5">Pelanggan: {item.customerName}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 text-[11px] rounded-md bg-slate-100 text-slate-700 font-medium">
                              {item.accountLabel}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-600 whitespace-nowrap">
                            {item.type === 'KAS_MASUK' ? formatRupiah(item.amount) : '-'}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-rose-600 whitespace-nowrap">
                            {item.type === 'KAS_KELUAR' ? formatRupiah(item.amount) : '-'}
                          </td>
                          <td className="py-3 px-4 text-right font-extrabold text-slate-800 whitespace-nowrap">
                            {item.runningBalance !== undefined ? formatRupiah(item.runningBalance) : '-'}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              {hasTrxRef && (
                                <button
                                  onClick={() => {
                                    const foundTrx = transactions.find(t => t.id === item.referenceId);
                                    if (foundTrx) {
                                      setSelectedAutoJournalTrx(foundTrx);
                                    } else {
                                      alert(`Detail transaksi dengan ID ${item.referenceId} tidak ditemukan.`);
                                    }
                                  }}
                                  className="p-1.5 text-amber-600 hover:text-amber-700 rounded-md hover:bg-amber-50 transition-colors flex items-center gap-1 text-[11px] font-medium"
                                  title="Lihat Nota & Rincian Kasir POS"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Nota</span>
                                </button>
                              )}

                              {item.referenceType === 'MANUAL' && (
                                <button
                                  onClick={() => {
                                    if (window.confirm(`Hapus catatan pembukuan "${item.title}"?`)) {
                                      deleteManualJournalEntry(item.id);
                                    }
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-colors"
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
      )}

      {/* ========================================================================= */}
      {/* TAB 2: TUTUP KAS & OPNAME LACI (CASH RECONCILIATION) */}
      {/* ========================================================================= */}
      {activeTab === 'closing' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Calculator Cash Drawer */}
            <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-base">Hitung Uang Fisik di Laci Kasir</h3>
                    <p className="text-xs text-slate-400">Masukkan jumlah lembar dan koin fisik pada akhir shift / hari ini</p>
                  </div>
                </div>
                <button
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
                  className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Hitungan</span>
                </button>
              </div>

              {/* Denomination Inputs Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* 100.000 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">Rp 100.000</span>
                    <p className="text-[11px] text-slate-400">Total: {formatRupiah((denominations.k100000 || 0) * 100000)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={denominations.k100000 || ''}
                      onChange={e => setDenominations(p => ({ ...p, k100000: Math.max(0, parseInt(e.target.value) || 0) }))}
                      placeholder="0"
                      className="w-20 px-2.5 py-1.5 text-right font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-xs text-slate-500 font-medium">lbr</span>
                  </div>
                </div>

                {/* 50.000 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">Rp 50.000</span>
                    <p className="text-[11px] text-slate-400">Total: {formatRupiah((denominations.k50000 || 0) * 50000)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={denominations.k50000 || ''}
                      onChange={e => setDenominations(p => ({ ...p, k50000: Math.max(0, parseInt(e.target.value) || 0) }))}
                      placeholder="0"
                      className="w-20 px-2.5 py-1.5 text-right font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-xs text-slate-500 font-medium">lbr</span>
                  </div>
                </div>

                {/* 20.000 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">Rp 20.000</span>
                    <p className="text-[11px] text-slate-400">Total: {formatRupiah((denominations.k20000 || 0) * 20000)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={denominations.k20000 || ''}
                      onChange={e => setDenominations(p => ({ ...p, k20000: Math.max(0, parseInt(e.target.value) || 0) }))}
                      placeholder="0"
                      className="w-20 px-2.5 py-1.5 text-right font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-xs text-slate-500 font-medium">lbr</span>
                  </div>
                </div>

                {/* 10.000 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">Rp 10.000</span>
                    <p className="text-[11px] text-slate-400">Total: {formatRupiah((denominations.k10000 || 0) * 10000)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={denominations.k10000 || ''}
                      onChange={e => setDenominations(p => ({ ...p, k10000: Math.max(0, parseInt(e.target.value) || 0) }))}
                      placeholder="0"
                      className="w-20 px-2.5 py-1.5 text-right font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-xs text-slate-500 font-medium">lbr</span>
                  </div>
                </div>

                {/* 5.000 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">Rp 5.000</span>
                    <p className="text-[11px] text-slate-400">Total: {formatRupiah((denominations.k5000 || 0) * 5000)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={denominations.k5000 || ''}
                      onChange={e => setDenominations(p => ({ ...p, k5000: Math.max(0, parseInt(e.target.value) || 0) }))}
                      placeholder="0"
                      className="w-20 px-2.5 py-1.5 text-right font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-xs text-slate-500 font-medium">lbr</span>
                  </div>
                </div>

                {/* 2.000 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">Rp 2.000</span>
                    <p className="text-[11px] text-slate-400">Total: {formatRupiah((denominations.k2000 || 0) * 2000)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={denominations.k2000 || ''}
                      onChange={e => setDenominations(p => ({ ...p, k2000: Math.max(0, parseInt(e.target.value) || 0) }))}
                      placeholder="0"
                      className="w-20 px-2.5 py-1.5 text-right font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-xs text-slate-500 font-medium">lbr</span>
                  </div>
                </div>

                {/* 1.000 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">Rp 1.000</span>
                    <p className="text-[11px] text-slate-400">Total: {formatRupiah((denominations.k1000 || 0) * 1000)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={denominations.k1000 || ''}
                      onChange={e => setDenominations(p => ({ ...p, k1000: Math.max(0, parseInt(e.target.value) || 0) }))}
                      placeholder="0"
                      className="w-20 px-2.5 py-1.5 text-right font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-xs text-slate-500 font-medium">lbr</span>
                  </div>
                </div>

                {/* Total Uang Koin */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">Uang Koin Logam (Total Rp)</span>
                    <p className="text-[11px] text-slate-400">Pecahan 100, 200, 500, 1000</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={denominations.coins || ''}
                      onChange={e => setDenominations(p => ({ ...p, coins: Math.max(0, parseInt(e.target.value) || 0) }))}
                      placeholder="0"
                      className="w-24 px-2.5 py-1.5 text-right font-bold text-slate-800 bg-white border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-xs text-slate-500 font-medium">Rp</span>
                  </div>
                </div>
              </div>

              {/* Cashier Name & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kasir Bertugas</label>
                  <input
                    type="text"
                    value={cashierName}
                    onChange={e => setCashierName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Serah Terima / Shift</label>
                  <input
                    type="text"
                    placeholder="Contoh: Shift 1 selesai, laci kasir rapi."
                    value={closingNotes}
                    onChange={e => setClosingNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>

            {/* Right 1 Col: Reconciliation Summary & Final Action */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span>Rekapitulasi Tutup Kas</span>
                </h3>

                <div className="space-y-2.5 text-xs text-slate-600">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Penjualan Kasir Hari Ini (Tunai):</span>
                    <span className="font-semibold text-slate-800">{formatRupiah(todayCashCalculation.salesCash)}</span>
                  </div>
                  {todayCashCalculation.debtSettlementsCash > 0 && (
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span>(+) Penerimaan Pelunasan Kasbon (Tunai):</span>
                      <span className="font-semibold text-emerald-600">+{formatRupiah(todayCashCalculation.debtSettlementsCash)}</span>
                    </div>
                  )}
                  {todayCashCalculation.depositTopUpsCash > 0 && (
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span>(+) Top-Up Saldo Deposit (Tunai):</span>
                      <span className="font-semibold text-emerald-600">+{formatRupiah(todayCashCalculation.depositTopUpsCash)}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Kas Masuk Manual Hari Ini:</span>
                    <span className="font-semibold text-emerald-600">+{formatRupiah(todayCashCalculation.manualInCash)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Pengeluaran Kas Hari Ini:</span>
                    <span className="font-semibold text-rose-600">-{formatRupiah(todayCashCalculation.expensesCash + todayCashCalculation.manualOutCash)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b-2 border-slate-200 font-bold text-sm text-slate-800">
                    <span>Saldo Kas Sistem Tercatat:</span>
                    <span>{formatRupiah(todayCashCalculation.expectedCash)}</span>
                  </div>
                  <div className="flex justify-between py-2 font-extrabold text-sm text-slate-900 bg-slate-50 px-3 rounded-lg">
                    <span>Total Uang Fisik Dihitung:</span>
                    <span className="text-amber-600">{formatRupiah(todayCashCalculation.physicalTotal)}</span>
                  </div>
                </div>

                {/* Status Match Box */}
                <div
                  className={`p-4 rounded-xl border flex items-start gap-3 ${
                    todayCashCalculation.difference === 0
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : todayCashCalculation.difference > 0
                      ? 'bg-blue-50 border-blue-200 text-blue-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {todayCashCalculation.difference === 0 ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-bold text-sm">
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
                        : 'Uang fisik di laci kasir kurang dari catatan sistem. Harap periksa kembali uang kembalian atau pengeluaran.'}
                    </p>
                  </div>
                </div>
              </div>

              <button
                id="btn-save-cash-closing"
                onClick={handleSaveCashClosing}
                className="w-full py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Simpan Rekap Tutup Kas</span>
              </button>
            </div>
          </div>

          {/* History of Cash Closings */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-slate-500" />
                <h3 className="font-bold text-slate-800 text-sm">Riwayat Rekap Tutup Kas Harian</h3>
              </div>
              <span className="text-xs text-slate-400">{cashClosings.length} rekaman tersimpan</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Tanggal & Jam</th>
                    <th className="py-3 px-4">Kasir Bertugas</th>
                    <th className="py-3 px-4 text-right">Kas Sistem</th>
                    <th className="py-3 px-4 text-right">Uang Fisik Laci</th>
                    <th className="py-3 px-4 text-center">Status Selisih</th>
                    <th className="py-3 px-4">Catatan</th>
                    <th className="py-3 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cashClosings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Belum ada riwayat tutup kas yang tersimpan.
                      </td>
                    </tr>
                  ) : (
                    cashClosings.map(c => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700">
                          {formatDate(c.timestamp)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800">{c.cashierName}</td>
                        <td className="py-3 px-4 text-right font-medium text-slate-600">
                          {formatRupiah(c.systemCashExpected)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900">
                          {formatRupiah(c.physicalCashActual)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                              c.difference === 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : c.difference > 0
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {c.difference === 0
                              ? 'PAS (COCOK)'
                              : c.difference > 0
                              ? `+${formatRupiah(c.difference)}`
                              : `${formatRupiah(c.difference)}`}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{c.notes || '-'}</td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => exportCashClosingToPDF(c, storeSettings)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 rounded-md hover:bg-blue-50"
                              title="Cetak Berita Acara PDF"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm('Hapus arsip rekap tutup kas ini?')) {
                                  deleteCashClosingRecord(c.id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50"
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
        <div className="space-y-6">
          {/* Controls */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['today', '7days', 'this_month', 'last_month', 'custom'] as PeriodOption[]).map(opt => (
                  <button
                    key={opt}
                    onClick={() => setPeriodOption(opt)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      periodOption === opt
                        ? 'bg-amber-600 text-white shadow-2xs font-bold'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
                onClick={() => exportCashFlowToPDF(cashFlowData, storeSettings)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold shadow-2xs cursor-pointer self-start md:self-auto"
              >
                <Printer className="w-3.5 h-3.5 text-blue-600" />
                <span>Cetak Laporan Arus Kas (PDF)</span>
              </button>
            </div>

            {/* Custom Date Picker Section for Cash Flow */}
            {periodOption === 'custom' && (
              <div className="pt-3 border-t border-slate-100 space-y-2.5 bg-slate-50/80 p-3.5 rounded-xl border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-700 font-bold flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>Dari Tanggal:</span>
                      </label>
                      <input
                        type="date"
                        value={customStartDate}
                        onChange={e => setCustomStartDate(e.target.value)}
                        className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500 shadow-2xs cursor-pointer"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-700 font-bold flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>Sampai Tanggal:</span>
                      </label>
                      <input
                        type="date"
                        value={customEndDate}
                        onChange={e => setCustomEndDate(e.target.value)}
                        className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500 shadow-2xs cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 font-medium flex items-center gap-1.5">
                    <span>Periode Arus Kas:</span>
                    <span className="font-bold text-amber-900 bg-amber-100/80 px-2.5 py-0.5 rounded-md border border-amber-300 font-mono">
                      {formatDateOnly(startDate.toISOString())} s/d {formatDateOnly(endDate.toISOString())}
                    </span>
                  </div>
                </div>

                {/* Quick Presets for Custom Date Range */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/60">
                  <span className="text-[11px] text-slate-500 font-semibold mr-1">Pintasan Periode:</span>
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
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200 shadow-2xs transition cursor-pointer"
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
                    className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold border border-amber-300 shadow-2xs transition cursor-pointer"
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
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200 shadow-2xs transition cursor-pointer"
                  >
                    Tahun {new Date().getFullYear()} Penuh
                  </button>
                </div>
              </div>
            )}
          </div>

          {syncNotice && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{syncNotice}</span>
            </div>
          )}

          {unrecordedHistoryCount > 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <span className="p-2 rounded-lg bg-amber-500 text-white shrink-0">
                  <DollarSign size={16} />
                </span>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    Ada {unrecordedHistoryCount} Barang Belanja di Riwayat Belanja yang Belum Masuk Kas
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Klik tombol untuk memasukkan semua riwayat belanja ke pengeluaran kas (Belanja Bahan Baku) agar muncul di Laporan Arus Kas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const res = recordAllHistoryShoppingItemsToExpenses();
                  setSyncNotice(`✅ Berhasil memasukkan ${res.count} barang riwayat belanja ke Pengeluaran Kas (Total: ${formatRupiah(res.totalAmount)})!`);
                  setTimeout(() => setSyncNotice(null), 5000);
                }}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer shrink-0"
              >
                <DollarSign size={14} />
                <span>Masukkan ke Kas Sekarang</span>
              </button>
            </div>
          )}

          {/* Cash Flow Statement Sheet */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-base font-bold text-slate-800">Laporan Arus Kas (Cash Flow Statement)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Standar Akuntansi Keuangan EMKM - Periode: {cashFlowData.periodLabel} ({formatDateOnly(cashFlowData.startDate)} s/d {formatDateOnly(cashFlowData.endDate)})
              </p>
            </div>

            <div className="p-5 space-y-6 text-xs text-slate-700">
              {/* Saldo Awal */}
              <div className="flex justify-between items-center py-2.5 px-3 bg-slate-100/70 rounded-xl font-bold text-slate-800">
                <span className="uppercase tracking-wide text-[11px]">Saldo Kas Awal Periode</span>
                <span className="text-sm">{formatRupiah(cashFlowData.initialCashBalance)}</span>
              </div>

              {/* A. Aktivitas Operasional */}
              <div className="space-y-2">
                <div className="flex justify-between items-center pb-1 border-b border-slate-200 font-bold text-slate-900 text-xs">
                  <span>A. ARUS KAS DARI AKTIVITAS OPERASIONAL</span>
                </div>
                <div className="pl-3 space-y-1.5 text-slate-600">
                  <div className="flex justify-between">
                    <span>(+) Penerimaan Penjualan Kasir (Tunai)</span>
                    <span className="font-semibold text-slate-800">{formatRupiah(cashFlowData.operatingInflows.salesCash)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>(+) Penerimaan Penjualan Kasir (Non-Tunai / QRIS / Transfer)</span>
                    <span className="font-semibold text-slate-800">{formatRupiah(cashFlowData.operatingInflows.salesNonCash)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>(+) Penerimaan Pelunasan Kasbon Pelanggan</span>
                    <span className="font-semibold text-slate-800">{formatRupiah(cashFlowData.operatingInflows.debtSettlements)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>(+) Penerimaan Top-Up Saldo Deposit Pelanggan</span>
                    <span className="font-semibold text-slate-800">{formatRupiah(cashFlowData.operatingInflows.depositTopUps)}</span>
                  </div>
                  {cashFlowData.operatingInflows.otherOperating > 0 && (
                    <div className="flex justify-between">
                      <span>(+) Pendapatan Operasional Lainnya</span>
                      <span className="font-semibold text-slate-800">{formatRupiah(cashFlowData.operatingInflows.otherOperating)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 border-t border-slate-100 font-semibold text-emerald-700">
                    <span>Total Penerimaan Kas Operasional</span>
                    <span>{formatRupiah(cashFlowData.operatingInflows.total)}</span>
                  </div>

                  <div className="pt-2 space-y-1.5">
                    <div className="flex justify-between text-slate-600">
                      <span>(-) Pembayaran Belanja Bahan Baku</span>
                      <span className="font-semibold text-rose-600">({formatRupiah(cashFlowData.operatingOutflows.materials)})</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>(-) Pembayaran Beban Operasional, Gas & Listrik</span>
                      <span className="font-semibold text-rose-600">({formatRupiah(cashFlowData.operatingOutflows.operationalUtilities)})</span>
                    </div>
                    {cashFlowData.operatingOutflows.salaries > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>(-) Pembayaran Gaji & Upah Karyawan</span>
                        <span className="font-semibold text-rose-600">({formatRupiah(cashFlowData.operatingOutflows.salaries)})</span>
                      </div>
                    )}
                    {cashFlowData.operatingOutflows.rent > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>(-) Pembayaran Sewa Tempat & Bangunan</span>
                        <span className="font-semibold text-rose-600">({formatRupiah(cashFlowData.operatingOutflows.rent)})</span>
                      </div>
                    )}
                    {cashFlowData.operatingOutflows.packaging > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>(-) Pembelian Kemasan & Peralatan Habis Pakai</span>
                        <span className="font-semibold text-rose-600">({formatRupiah(cashFlowData.operatingOutflows.packaging)})</span>
                      </div>
                    )}
                    {cashFlowData.operatingOutflows.otherExpenses > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>(-) Beban Pengeluaran Lainnya</span>
                        <span className="font-semibold text-rose-600">({formatRupiah(cashFlowData.operatingOutflows.otherExpenses)})</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-1 border-t border-slate-100 font-semibold text-rose-700">
                      <span>Total Pengeluaran Kas Operasional</span>
                      <span>({formatRupiah(cashFlowData.operatingOutflows.total)})</span>
                    </div>

                    {cashFlowData.operatingOutflows.total === 0 && (
                      <div className="mt-2.5 p-3.5 bg-amber-50/80 border border-amber-200/90 rounded-xl text-xs text-amber-950 space-y-2">
                        <div className="flex items-center gap-1.5 font-bold text-amber-800">
                          <Info className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>Kenapa Pengeluaran Masih Kosong (Rp 0)?</span>
                        </div>
                        <p className="text-slate-600 text-[11px] leading-relaxed">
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
                                setSyncNotice(`✅ Berhasil memasukkan ${res.count} barang riwayat belanja ke Pengeluaran Kas (Total: ${formatRupiah(res.totalAmount)})! Laporan Arus Kas kini terisi.`);
                                setTimeout(() => setSyncNotice(null), 5000);
                              }}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>Masukkan {unrecordedHistoryCount} Barang Belanja ke Kas Sekarang</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEntryType('KAS_KELUAR');
                              const firstCat = bookkeepingCategories.find(c => c.type === 'KAS_KELUAR');
                              setEntryCategory(firstCat ? firstCat.name : 'Belanja Bahan Baku');
                              const now = new Date();
                              setEntryDate(now.toISOString().slice(0, 10));
                              setEntryTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
                              setIsEntryModalOpen(true);
                            }}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shadow-2xs transition flex items-center gap-1 cursor-pointer"
                          >
                            <MinusCircle className="w-3.5 h-3.5" />
                            <span>Catat Kas Keluar Langsung</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-between items-center py-2 px-3 bg-slate-50 rounded-lg font-bold text-slate-800 mt-2">
                  <span>Arus Kas Bersih dari Aktivitas Operasional</span>
                  <span className={cashFlowData.netOperatingCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                    {formatRupiah(cashFlowData.netOperatingCashFlow)}
                  </span>
                </div>
              </div>

              {/* B. Aktivitas Investasi */}
              <div className="space-y-2">
                <div className="flex justify-between items-center pb-1 border-b border-slate-200 font-bold text-slate-900 text-xs">
                  <span>B. ARUS KAS DARI AKTIVITAS INVESTASI</span>
                </div>
                <div className="pl-3 space-y-1.5 text-slate-600">
                  <div className="flex justify-between">
                    <span>(-) Pembelian Peralatan & Aset Warung Jangka Panjang</span>
                    <span className="font-semibold text-rose-600">
                      {cashFlowData.investingOutflows.assetsAndEquipment > 0
                        ? `(${formatRupiah(cashFlowData.investingOutflows.assetsAndEquipment)})`
                        : 'Rp 0'}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center py-2 px-3 bg-slate-50 rounded-lg font-bold text-slate-800">
                  <span>Arus Kas Bersih dari Aktivitas Investasi</span>
                  <span className={cashFlowData.netInvestingCashFlow >= 0 ? 'text-slate-800' : 'text-rose-700'}>
                    {formatRupiah(cashFlowData.netInvestingCashFlow)}
                  </span>
                </div>
              </div>

              {/* C. Aktivitas Pendanaan */}
              <div className="space-y-2">
                <div className="flex justify-between items-center pb-1 border-b border-slate-200 font-bold text-slate-900 text-xs">
                  <span>C. ARUS KAS DARI AKTIVITAS PENDANAAN</span>
                </div>
                <div className="pl-3 space-y-1.5 text-slate-600">
                  <div className="flex justify-between">
                    <span>(+) Setoran Modal Usaha Pemilik</span>
                    <span className="font-semibold text-emerald-600">{formatRupiah(cashFlowData.financingInflows.capitalInjections)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>(-) Prive / Penarikan Kas Pemilik</span>
                    <span className="font-semibold text-rose-600">
                      {cashFlowData.financingOutflows.ownerDrawingsPrive > 0
                        ? `(${formatRupiah(cashFlowData.financingOutflows.ownerDrawingsPrive)})`
                        : 'Rp 0'}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center py-2 px-3 bg-slate-50 rounded-lg font-bold text-slate-800">
                  <span>Arus Kas Bersih dari Aktivitas Pendanaan</span>
                  <span className={cashFlowData.netFinancingCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                    {formatRupiah(cashFlowData.netFinancingCashFlow)}
                  </span>
                </div>
              </div>

              {/* D. Rekapitulasi Akhir */}
              <div className="space-y-2 pt-3 border-t-2 border-slate-200">
                <div className="flex justify-between items-center py-2 px-3 bg-slate-100 rounded-lg font-bold text-slate-800">
                  <span>Kenaikan / (Penurunan) Kas Bersih Periode Ini</span>
                  <span className={cashFlowData.netCashChange >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                    {formatRupiah(cashFlowData.netCashChange)}
                  </span>
                </div>

                <div className="flex justify-between items-center py-3 px-4 bg-slate-900 text-white rounded-xl font-extrabold text-sm shadow-xs">
                  <span className="tracking-wide">SALDO KAS AKHIR PERIODE</span>
                  <span className="text-amber-300 text-base">{formatRupiah(cashFlowData.endingCashBalance)}</span>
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
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setIsEntryModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in duration-150 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                    entryType === 'KAS_MASUK' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {entryType === 'KAS_MASUK' ? <PlusCircle className="w-5 h-5" /> : <MinusCircle className="w-5 h-5" />}
                </div>
                <h3 className="font-bold text-slate-800 text-base">
                  {entryType === 'KAS_MASUK' ? 'Catat Kas Masuk (Pemasukan)' : 'Catat Kas Keluar (Pengeluaran)'}
                </h3>
              </div>
              <button onClick={() => setIsEntryModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManualEntry} className="space-y-4 overflow-y-auto pr-1">
              {/* Type Switcher */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('KAS_MASUK');
                    const available = bookkeepingCategories.filter(c => c.type === 'KAS_MASUK');
                    if (!available.some(c => c.name === entryCategory)) {
                      setEntryCategory(available[0]?.name || 'Modal Awal / Tambahan Modal');
                    }
                  }}
                  className={`py-2 text-xs font-bold rounded-lg transition-all ${
                    entryType === 'KAS_MASUK' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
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
                  className={`py-2 text-xs font-bold rounded-lg transition-all ${
                    entryType === 'KAS_KELUAR' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  - Kas Keluar
                </button>
              </div>

              {/* Tanggal & Waktu Transaksi */}
              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-600" />
                    <span>Tanggal & Waktu Transaksi *</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const todayStr = new Date().toISOString().slice(0, 10);
                        setEntryDate(todayStr);
                      }}
                      className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition ${
                        entryDate === new Date().toISOString().slice(0, 10)
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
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
                      className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                    >
                      Kemarin
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <input
                      type="date"
                      required
                      value={entryDate}
                      onChange={e => setEntryDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold text-slate-800 rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500 shadow-2xs"
                    />
                  </div>
                  <div>
                    <input
                      type="time"
                      value={entryTime}
                      onChange={e => setEntryTime(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold text-slate-800 rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500 shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              {/* Category */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">Kategori Pembukuan</label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsInlineAddingCategory(prev => !prev);
                        setInlineCategoryName('');
                      }}
                      className="text-[11px] font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1 hover:underline"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>{isInlineAddingCategory ? 'Batal Tambah' : '+ Kategori Baru'}</span>
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCatFeedback(null);
                        setIsCategoryModalOpen(true);
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 flex items-center gap-1 hover:underline"
                    >
                      <Tag className="w-3 h-3" />
                      <span>Kelola</span>
                    </button>
                  </div>
                </div>

                {/* Inline Add Category Form */}
                {isInlineAddingCategory && (
                  <div className="mb-2 p-2.5 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        Tambah Kategori {entryType === 'KAS_MASUK' ? 'Kas Masuk' : 'Kas Keluar'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsInlineAddingCategory(false);
                          setInlineCategoryName('');
                        }}
                        className="text-slate-400 hover:text-slate-600"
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
                                alert(res.message);
                              }
                            }
                          }
                        }}
                        className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-500"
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
                            alert(res.message);
                          }
                        }}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shrink-0 transition shadow-2xs"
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
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500 font-medium"
                >
                  {bookkeepingCategories
                    .filter(c => c.type === entryType)
                    .map(cat => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name} {!cat.isSystem ? '(Kustom)' : ''}
                      </option>
                    ))}
                  <option value="__NEW__" className="text-amber-600 font-bold">
                    + Tambah Kategori Baru...
                  </option>
                </select>
              </div>

              {/* Account / Channel */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Saluran Kas / Akun</label>
                <select
                  value={entryAccount}
                  onChange={e => setEntryAccount(e.target.value as CashAccountType)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  <option value="KAS_TUNAI">Kas Tunai (Laci Kasir)</option>
                  <option value="BANK_TRANSFER">Rekening Bank</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>

              {/* Nominal Amount */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (Rp)</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 500000"
                  value={entryAmount}
                  onChange={e => {
                    const clean = e.target.value.replace(/\D/g, '');
                    setEntryAmount(clean ? parseInt(clean).toLocaleString('id-ID') : '');
                  }}
                  className="w-full px-3 py-2 text-base font-bold text-slate-800 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {/* Title / Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan / Judul Transaksi</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tambah modal kas awal laci"
                  value={entryTitle}
                  onChange={e => setEntryTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEntryModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 rounded-xl text-xs font-bold text-white shadow-xs ${
                    entryType === 'KAS_MASUK' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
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
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in duration-150 my-auto max-h-[90vh] overflow-y-auto">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-bold text-slate-800 text-base">Rekap Tutup Kas Berhasil Disimpan</h3>
              <p className="text-xs text-slate-500">
                Berita acara opname laci kasir per tanggal {formatDateOnly(closingSuccessDialog.timestamp)} telah tercatat dalam riwayat pembukuan.
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs text-slate-700 border border-slate-200">
              <div className="flex justify-between">
                <span>Kasir Bertugas:</span>
                <span className="font-semibold">{closingSuccessDialog.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span>Kas Sistem:</span>
                <span className="font-semibold">{formatRupiah(closingSuccessDialog.systemCashExpected)}</span>
              </div>
              <div className="flex justify-between">
                <span>Uang Fisik Dihitung:</span>
                <span className="font-bold text-slate-900">{formatRupiah(closingSuccessDialog.physicalCashActual)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200 font-bold">
                <span>Selisih Kas:</span>
                <span className={closingSuccessDialog.difference === 0 ? 'text-emerald-600' : 'text-rose-600'}>
                  {closingSuccessDialog.difference >= 0 ? '+' : ''}
                  {formatRupiah(closingSuccessDialog.difference)} ({closingSuccessDialog.difference === 0 ? 'COCOK' : 'SELISIH'})
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => {
                  exportCashClosingToPDF(closingSuccessDialog, storeSettings);
                  setClosingSuccessDialog(null);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Berita Acara (PDF)</span>
              </button>
              <button
                onClick={() => setClosingSuccessDialog(null)}
                className="w-full py-2 px-4 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold text-xs"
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
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setIsAutoJournalSettingsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in duration-150 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Pengaturan Auto-Jurnal Kasir POS</h3>
                  <p className="text-xs text-slate-400">Konfigurasi otomatisasi pencatatan dari kasir ke buku kas</p>
                </div>
              </div>
              <button
                onClick={() => setIsAutoJournalSettingsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs overflow-y-auto flex-1 pr-1">
              {/* Toggle Aktif */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <p className="font-bold text-slate-800">Aktifkan Auto-Jurnal Penjualan</p>
                  <p className="text-slate-500 text-[11px] mt-0.5">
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
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                </label>
              </div>

              {/* Mode Selection */}
              <div className="space-y-2">
                <label className="font-bold text-slate-800 block">Metode Klasifikasi Jurnal</label>

                <div
                  onClick={() => updateStoreSettings({ autoJournalMode: 'DETAILED_PER_CATEGORY' })}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    storeSettings.autoJournalMode !== 'SIMPLE_PER_INVOICE'
                      ? 'bg-amber-50/70 border-amber-300 shadow-2xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">Rinci per Kategori Menu (Direkomendasikan)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      Presisi
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px] mt-1">
                    Jika 1 nota berisi Makanan (Rp 30.000) dan Minuman (Rp 15.000), buku kas mencatat 2 baris terpisah sesuai kategori untuk analisis laba yang akurat.
                  </p>
                </div>

                <div
                  onClick={() => updateStoreSettings({ autoJournalMode: 'SIMPLE_PER_INVOICE' })}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    storeSettings.autoJournalMode === 'SIMPLE_PER_INVOICE'
                      ? 'bg-amber-50/70 border-amber-300 shadow-2xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="font-bold text-slate-800">Ringkas per Nota Kasir (1 Baris per Transaksi)</span>
                  <p className="text-slate-500 text-[11px] mt-1">
                    Setiap transaksi dicatat sebagai 1 baris akumulatif 'Penjualan Kasir POS' tanpa memecah kategori menu.
                  </p>
                </div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  Perubahan pengaturan berlaku seketika secara real-time pada seluruh tampilan mutasi, laporan laba rugi, dan rekap tutup kas.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsAutoJournalSettingsOpen(false)}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs transition-colors"
              >
                Selesai & Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* POS TRANSACTION RECEIPT MODAL */}
      {/* ========================================================================= */}
      {selectedAutoJournalTrx && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in duration-150 my-auto max-h-[90vh] flex flex-col">
            <div className="flex items-center gap-2.5 justify-between border-b border-slate-100 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Rincian Nota Transaksi POS</h3>
                  <p className="text-xs text-slate-400">Invoice: {selectedAutoJournalTrx.invoiceNumber || selectedAutoJournalTrx.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedAutoJournalTrx(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs overflow-y-auto flex-1 pr-1">
              {/* Meta Info */}
              <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 border border-slate-200">
                <div className="flex justify-between text-slate-600">
                  <span>Waktu Transaksi:</span>
                  <span className="font-semibold text-slate-800">{formatDate(selectedAutoJournalTrx.timestamp)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Kasir Bertugas:</span>
                  <span className="font-semibold text-slate-800">{selectedAutoJournalTrx.cashierName || 'Kasir'}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Metode Pembayaran:</span>
                  <span className="font-bold text-amber-700">
                    {selectedAutoJournalTrx.paymentMethod === 'TUNAI' && 'Kas Tunai'}
                    {selectedAutoJournalTrx.paymentMethod === 'BANK_TRANSFER' && 'Bank Transfer'}
                    {selectedAutoJournalTrx.paymentMethod === 'QRIS' && 'QRIS'}
                    {selectedAutoJournalTrx.paymentMethod === 'SALDO_DEPOSIT' && 'Saldo Deposit'}
                    {selectedAutoJournalTrx.paymentMethod === 'KASBON' && 'Kasbon / Hutang'}
                  </span>
                </div>
                {selectedAutoJournalTrx.customerName && (
                  <div className="flex justify-between text-slate-600">
                    <span>Pelanggan:</span>
                    <span className="font-semibold text-slate-800">{selectedAutoJournalTrx.customerName}</span>
                  </div>
                )}
              </div>

              {/* Items List */}
              <div>
                <p className="font-bold text-slate-800 mb-2">Daftar Item Belanja ({selectedAutoJournalTrx.items?.length || 0})</p>
                <div className="space-y-1.5 divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {selectedAutoJournalTrx.items?.map((item: any, idx: number) => (
                    <div key={idx} className="pt-1.5 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-800">{item.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {item.quantity} x {formatRupiah(item.price)} • Kategori: <span className="font-medium text-slate-600">{item.category || 'Umum'}</span>
                        </p>
                      </div>
                      <span className="font-bold text-slate-800">{formatRupiah(item.subtotal || item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total Calculation */}
              <div className="p-3 bg-slate-50 rounded-xl space-y-1 border border-slate-200">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span className="font-medium">{formatRupiah(selectedAutoJournalTrx.subtotal || selectedAutoJournalTrx.total)}</span>
                </div>
                {selectedAutoJournalTrx.discountAmount ? (
                  <div className="flex justify-between text-rose-600">
                    <span>Diskon:</span>
                    <span className="font-semibold">-{formatRupiah(selectedAutoJournalTrx.discountAmount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                  <span>Total Transaksi:</span>
                  <span className="text-emerald-600">{formatRupiah(selectedAutoJournalTrx.total)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedAutoJournalTrx(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Kelola Kategori Pembukuan Kas */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 my-auto max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Kelola Kategori Pembukuan Kas</h3>
                  <p className="text-xs text-slate-500">
                    Atur kategori kas masuk (+ Debit) & kas keluar (- Kredit) warung Anda
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto flex-1 pr-1">
              {/* Notification Feedback */}
              {catFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center justify-between ${
                    catFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border border-rose-200'
                  }`}
                >
                  <span>{catFeedback.message}</span>
                  <button onClick={() => setCatFeedback(null)} className="text-slate-400 hover:text-slate-600 ml-2">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

            {/* Form Tambah Kategori Baru */}
            <div className="bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-amber-600" />
                Tambah Kategori Pembukuan Baru
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                {/* Type Selection */}
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Jenis Kas</label>
                  <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setNewCatType('KAS_MASUK')}
                      className={`py-1.5 text-[11px] font-bold rounded-md transition ${
                        newCatType === 'KAS_MASUK'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      + Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewCatType('KAS_KELUAR')}
                      className={`py-1.5 text-[11px] font-bold rounded-md transition ${
                        newCatType === 'KAS_KELUAR'
                          ? 'bg-rose-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      - Keluar
                    </button>
                  </div>
                </div>

                {/* Name Input */}
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nama Kategori</label>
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
                    className="w-full px-3 py-1.5 text-xs bg-white rounded-lg border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>

                {/* Submit Button */}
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
                    className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Tambah</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Filter Tabs & Category List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setCategoryModalTab('ALL')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      categoryModalTab === 'ALL'
                        ? 'bg-white text-slate-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua ({bookkeepingCategories.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryModalTab('KAS_MASUK')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                      categoryModalTab === 'KAS_MASUK'
                        ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>Kas Masuk</span>
                    <span className="text-[10px] px-1.5 py-0.2 bg-emerald-700/50 rounded-full">
                      {bookkeepingCategories.filter(c => c.type === 'KAS_MASUK').length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryModalTab('KAS_KELUAR')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                      categoryModalTab === 'KAS_KELUAR'
                        ? 'bg-rose-600 text-white shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>Kas Keluar</span>
                    <span className="text-[10px] px-1.5 py-0.2 bg-rose-700/50 rounded-full">
                      {bookkeepingCategories.filter(c => c.type === 'KAS_KELUAR').length}
                    </span>
                  </button>
                </div>
              </div>

              {/* List */}
              <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
                {bookkeepingCategories
                  .filter(c => (categoryModalTab === 'ALL' ? true : c.type === categoryModalTab))
                  .map(cat => (
                    <div
                      key={cat.id}
                      className="p-2.5 sm:px-3.5 flex items-center justify-between hover:bg-slate-50 transition gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                            cat.type === 'KAS_MASUK' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {cat.type === 'KAS_MASUK' ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-bold text-slate-800 truncate">{cat.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {cat.type === 'KAS_MASUK' ? 'Kas Masuk (+)' : 'Kas Keluar (-)'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {cat.isSystem ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-500 rounded-md">
                            Bawaan
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md">
                            Kustom
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Hapus kategori "${cat.name}"?`)) {
                              const res = deleteBookkeepingCategory(cat.id);
                              setCatFeedback({
                                type: res.success ? 'success' : 'error',
                                message: res.message,
                              });
                            }
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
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

            {/* Footer */}
            <div className="flex justify-end pt-2 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition"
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
