import React, { useState, useMemo } from 'react';
import { useRegisterModal } from '../context/ModalContext';
import { useWarung } from '../context/WarungContext';
import { Customer, CustomerType, DiscountType, Transaction, DepositRecord } from '../types';
import { SettleInvoiceDebtModal } from './SettleInvoiceDebtModal';
import {
  formatRupiah,
  formatDateOnly,
  formatDate,
  generateBillWhatsAppText,
  generatePromoWhatsAppText,
  generateTopUpReceiptWhatsAppText,
  generateCancelDepositReceiptWhatsAppText,
  openWhatsApp,
  getTransactionRemainingDebt,
  calculateCustomerTotalDebt,
} from '../utils/format';
import { exportCustomersToExcel } from '../utils/exportData';
import { pickContactFromPhone, isContactPickerSupported } from '../utils/contactPicker';
import {
  Users,
  UserPlus,
  User,
  Search,
  FileSpreadsheet,
  MessageCircle,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Edit2,
  Send,
  Sparkles,
  X,
  CreditCard,
  Phone,
  Wallet,
  History,
  ArrowDownRight,
  ArrowUpRight,
  PlusCircle,
  RotateCcw,
  Receipt,
  Store,
  Tag,
  Percent,
  Award,
  Contact,
} from 'lucide-react';

export const CustomersView: React.FC = () => {
  const {
    customers,
    transactions,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    settleCustomerDebt,
    settleTransactionDebt,
    syncCustomerDebt,
    syncAllCustomerDebts,
    topUpCustomerDeposit,
    cancelCustomerDeposit,
    storeSettings,
  } = useWarung();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'RESELLER' | 'UMUM'>('ALL');
  const [filterDebtOnly, setFilterDebtOnly] = useState(false);
  const [filterDepositOnly, setFilterDepositOnly] = useState(false);

  // Add / Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customerType, setCustomerType] = useState<CustomerType>('UMUM');
  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [resellerDiscountType, setResellerDiscountType] = useState<DiscountType>('PERCENTAGE');
  const [resellerDiscountValue, setResellerDiscountValue] = useState<number | ''>(10);
  const [initialDeposit, setInitialDeposit] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [contactPickerStatus, setContactPickerStatus] = useState<string | null>(null);

  // Handle Pick Contact from Phone
  const handlePickPhoneContact = async () => {
    setContactPickerStatus(null);
    const res = await pickContactFromPhone();
    if (res.success) {
      if (res.phone) {
        setPhone(res.phone);
      }
      if (res.name && !name.trim()) {
        setName(res.name);
      }
    } else if (res.message) {
      setContactPickerStatus(res.message);
      setTimeout(() => setContactPickerStatus(null), 6000);
    }
  };

  // Top Up Deposit Modal
  const [topUpCustomer, setTopUpCustomer] = useState<Customer | null>(null);
  const [topUpAmount, setTopUpAmount] = useState<number | ''>('');
  const [topUpMethod, setTopUpMethod] = useState<'TUNAI' | 'QRIS' | 'TRANSFER'>('TUNAI');
  const [topUpNotes, setTopUpNotes] = useState('');
  const [sendWaAfterTopUp, setSendWaAfterTopUp] = useState(true);

  // Deposit History Modal
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);

  // WhatsApp Bill Modal
  const [billCustomer, setBillCustomer] = useState<Customer | null>(null);

  // WhatsApp Promo Modal
  const [promoCustomer, setPromoCustomer] = useState<Customer | null>(null);
  const [promoText, setPromoText] = useState(
    '🔥 Ada DISKON SPESIAL & MENU BARU di HannaBee hari ini!\nNikmati hidangan lezat dan segar dengan harga hemat. Yuk mampir atau pesan langsung via WA ini!'
  );
  const [promoAiLoading, setPromoAiLoading] = useState(false);

  // Settle Debt Modal
  const [settlingCustomer, setSettlingCustomer] = useState<Customer | null>(null);
  const [settleAmount, setSettleAmount] = useState<number | ''>('');
  const [settleNotes, setSettleNotes] = useState('');
  const [settlingInvoiceTrx, setSettlingInvoiceTrx] = useState<Transaction | null>(null);

  // Cancel Deposit Modal State
  const [cancelCustomer, setCancelCustomer] = useState<Customer | null>(null);
  const [cancelTargetRecord, setCancelTargetRecord] = useState<DepositRecord | null>(null);
  const [cancelAmount, setCancelAmount] = useState<number | ''>('');
  const [cancelRefundMethod, setCancelRefundMethod] = useState<'TUNAI' | 'TRANSFER' | 'QRIS'>('TUNAI');
  const [cancelReason, setCancelReason] = useState('Salah Input Nominal Top-Up');
  const [cancelNotes, setCancelNotes] = useState('');
  const [sendWaAfterCancel, setSendWaAfterCancel] = useState(true);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Sync notice state
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Calculate actual debt from transactions
  const getCustomerCalculatedDebt = (customerId: string) => {
    return calculateCustomerTotalDebt(customerId, transactions);
  };

  const handleSyncAllDebts = () => {
    const res = syncAllCustomerDebts();
    if (res.fixedCount > 0) {
      setSyncNotice(`Berhasil menyinkronkan data kasbon! ${res.fixedCount} data pelanggan disesuaikan agar cocok 100% dengan riwayat nota transaksi.`);
    } else {
      setSyncNotice('Semua saldo kasbon pelanggan sudah cocok 100% dengan riwayat nota transaksi.');
    }
    setTimeout(() => setSyncNotice(null), 5000);
  };

  // Register all modals to back button and escape navigation
  useRegisterModal(showModal, () => setShowModal(false), 'cust-add-edit-modal');
  useRegisterModal(Boolean(topUpCustomer), () => setTopUpCustomer(null), 'cust-topup-modal');
  useRegisterModal(Boolean(historyCustomer), () => setHistoryCustomer(null), 'cust-history-modal');
  useRegisterModal(Boolean(cancelCustomer), () => setCancelCustomer(null), 'cust-cancel-deposit-modal');
  useRegisterModal(Boolean(billCustomer), () => setBillCustomer(null), 'cust-bill-modal');
  useRegisterModal(Boolean(promoCustomer), () => setPromoCustomer(null), 'cust-promo-modal');
  useRegisterModal(Boolean(settlingCustomer), () => setSettlingCustomer(null), 'cust-settle-modal');
  useRegisterModal(Boolean(settlingInvoiceTrx), () => setSettlingInvoiceTrx(null), 'cust-settle-invoice-modal');

  // Reactively track the current customer for deposit history modal
  const activeHistoryCust = useMemo(() => {
    if (!historyCustomer) return null;
    return customers.find(c => c.id === historyCustomer.id) || historyCustomer;
  }, [customers, historyCustomer]);

  const filteredCustomers = useMemo(() => {
    return customers.filter(c => {
      const matchSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery) ||
        (c.storeName && c.storeName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (c.address && c.address.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchType = 
        typeFilter === 'ALL' ||
        (typeFilter === 'RESELLER' && c.customerType === 'RESELLER') ||
        (typeFilter === 'UMUM' && c.customerType !== 'RESELLER');

      const matchDebt = !filterDebtOnly || c.totalDebt > 0;
      const matchDeposit = !filterDepositOnly || (c.customerType !== 'RESELLER' && (c.depositBalance || 0) > 0);
      return matchSearch && matchType && matchDebt && matchDeposit;
    });
  }, [customers, searchQuery, typeFilter, filterDebtOnly, filterDepositOnly]);

  const resellerCount = customers.filter(c => c.customerType === 'RESELLER').length;
  const umumCount = customers.filter(c => c.customerType !== 'RESELLER').length;
  const totalActiveDebt = customers.reduce((s, c) => s + (c.totalDebt || 0), 0);
  const totalDepositBalance = customers
    .filter(c => c.customerType !== 'RESELLER')
    .reduce((s, c) => s + (c.depositBalance || 0), 0);
  const umumWithDepositCount = customers.filter(
    c => c.customerType !== 'RESELLER' && (c.depositBalance || 0) > 0
  ).length;

  const openAddModal = () => {
    setEditingId(null);
    setCustomerType('UMUM');
    setName('');
    setStoreName('');
    setPhone('');
    setAddress('');
    setResellerDiscountType('PERCENTAGE');
    setResellerDiscountValue(10);
    setInitialDeposit('');
    setNotes('');
    setShowModal(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingId(c.id);
    setCustomerType(c.customerType || 'UMUM');
    setName(c.name);
    setStoreName(c.storeName || '');
    setPhone(c.phone);
    setAddress(c.address || '');
    setResellerDiscountType(c.resellerDiscountType || 'PERCENTAGE');
    setResellerDiscountValue(c.resellerDiscountValue ?? 10);
    setInitialDeposit('');
    setNotes(c.notes || '');
    setShowModal(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingId) {
      updateCustomer(editingId, {
        customerType,
        name: name.trim(),
        storeName: customerType === 'RESELLER' ? storeName.trim() || undefined : undefined,
        phone: phone.trim(),
        address: address.trim() || undefined,
        resellerDiscountType: customerType === 'RESELLER' ? resellerDiscountType : undefined,
        resellerDiscountValue: customerType === 'RESELLER' ? Number(resellerDiscountValue) || 0 : undefined,
        depositBalance: customerType === 'RESELLER' ? 0 : undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      addCustomer({
        customerType,
        name: name.trim(),
        storeName: customerType === 'RESELLER' ? storeName.trim() || undefined : undefined,
        phone: phone.trim(),
        address: address.trim() || undefined,
        resellerDiscountType: customerType === 'RESELLER' ? resellerDiscountType : undefined,
        resellerDiscountValue: customerType === 'RESELLER' ? Number(resellerDiscountValue) || 0 : undefined,
        depositBalance: customerType === 'UMUM' && Number(initialDeposit) > 0 ? Number(initialDeposit) : 0,
        notes: notes.trim() || undefined,
      });
    }

    setShowModal(false);
  };

  // Top-Up Submit
  const handleTopUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topUpCustomer || !topUpAmount || Number(topUpAmount) <= 0) return;

    const amount = Number(topUpAmount);
    const newBal = (topUpCustomer.depositBalance || 0) + amount;

    topUpCustomerDeposit(topUpCustomer.id, amount, topUpMethod, topUpNotes);

    if (sendWaAfterTopUp) {
      const msg = generateTopUpReceiptWhatsAppText(topUpCustomer, amount, newBal, topUpMethod, storeSettings);
      openWhatsApp(topUpCustomer.phone, msg);
    }

    setTopUpCustomer(null);
    setTopUpAmount('');
    setTopUpNotes('');
  };

  // Open Cancel Deposit Modal
  const openCancelDepositModal = (customer: Customer, targetRecord?: DepositRecord) => {
    setCancelCustomer(customer);
    setCancelError(null);
    if (targetRecord) {
      setCancelTargetRecord(targetRecord);
      const maxAmt = Math.min(targetRecord.amount, customer.depositBalance || 0);
      setCancelAmount(maxAmt > 0 ? maxAmt : '');
      setCancelReason('Salah Input Nominal Top-Up');
      setCancelRefundMethod((targetRecord.paymentMethod as any) || 'TUNAI');
    } else {
      setCancelTargetRecord(null);
      setCancelAmount(customer.depositBalance || '');
      setCancelReason('Pelanggan Ingin Tarik Sisa Saldo');
      setCancelRefundMethod('TUNAI');
    }
    setCancelNotes('');
    setSendWaAfterCancel(true);
  };

  // Cancel Deposit Submit
  const handleCancelDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelCustomer || !cancelAmount || Number(cancelAmount) <= 0) return;

    const amt = Number(cancelAmount);
    const currentBal = cancelCustomer.depositBalance || 0;

    if (amt > currentBal) {
      setCancelError(`Nominal pembatalan (${formatRupiah(amt)}) melebihi saldo aktif saat ini (${formatRupiah(currentBal)}).`);
      return;
    }

    const res = cancelCustomerDeposit({
      customerId: cancelCustomer.id,
      amount: amt,
      depositRecordId: cancelTargetRecord?.id,
      reason: cancelReason,
      refundMethod: cancelRefundMethod,
      notes: cancelNotes,
    });

    if (res.success) {
      if (sendWaAfterCancel) {
        const fullReason = cancelReason + (cancelNotes ? ` - ${cancelNotes}` : '');
        const msg = generateCancelDepositReceiptWhatsAppText(
          cancelCustomer,
          amt,
          res.remainingDeposit,
          fullReason,
          cancelRefundMethod,
          storeSettings
        );
        openWhatsApp(cancelCustomer.phone, msg);
      }

      setCancelCustomer(null);
      setCancelTargetRecord(null);
      setCancelAmount('');
      setCancelNotes('');
      setCancelError(null);
    } else {
      setCancelError(res.message);
    }
  };

  // Re-send WA for cancelled deposit record
  const handleResendCancelDepositReceipt = (customer: Customer, record: DepositRecord) => {
    const fullReason = record.cancelReason || record.notes || 'Pembatalan deposit';
    const balAfter = record.balanceAfter ?? record.remainingBalance ?? 0;
    const msg = generateCancelDepositReceiptWhatsAppText(
      customer,
      record.amount,
      balAfter,
      fullReason,
      record.paymentMethod || 'TUNAI',
      storeSettings
    );
    openWhatsApp(customer.phone, msg);
  };

  // Generate AI promo text
  const handleGenerateAiPromo = async () => {
    setPromoAiLoading(true);
    try {
      const res = await fetch('/api/ai/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'promo',
          summary: { storeName: storeSettings.storeName },
          prompt: 'Buat pesan promosi diskon akhir pekan dan menu terlaris untuk pelanggan setia warung.',
        }),
      });
      const json = await res.json();
      if (json.content) {
        setPromoText(json.content);
      }
    } catch {
      setPromoText('🌟 Promo Spesial HannaBee!\nDapatkan diskon dan menu favorit hari ini. Pesan sekarang ya kak!');
    } finally {
      setPromoAiLoading(false);
    }
  };

  const handleSendBill = (c: Customer) => {
    const unpaidTrx = transactions.filter(t => t.customerId === c.id && t.status === 'BELUM_LUNAS');
    const msg = generateBillWhatsAppText(c, unpaidTrx, storeSettings);
    openWhatsApp(c.phone, msg);
    setBillCustomer(null);
  };

  const handleSendPromo = (c: Customer) => {
    const msg = generatePromoWhatsAppText(c.name, promoText, storeSettings);
    openWhatsApp(c.phone, msg);
    setPromoCustomer(null);
  };

  const handleSettleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingCustomer || !settleAmount || Number(settleAmount) <= 0) return;
    settleCustomerDebt(settlingCustomer.id, Number(settleAmount), settleNotes);
    setSettlingCustomer(null);
    setSettleAmount('');
    setSettleNotes('');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-5">
      {/* Header */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#c4c5d7]/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[#dce1ff] text-[#0037b0] flex items-center justify-center font-bold">
              👥
            </span>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#131b2e]">
              Database Pelanggan &amp; Reseller
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#434655] mt-1.5 tabular-nums">
            <span>Total <b className="text-[#131b2e]">{customers.length}</b> Pelanggan</span>
            <span className="text-[#c4c5d7]">•</span>
            <span className="text-[#855300] font-semibold">⭐ <b>{resellerCount}</b> Reseller</span>
            <span className="text-[#c4c5d7]">•</span>
            <span className="text-[#131b2e] font-semibold">👤 <b>{umumCount}</b> Umum</span>
            <span className="text-[#c4c5d7]">•</span>
            <span>
              Titipan Saldo (Umum):{' '}
              <span className="font-bold text-[#004f35]">{formatRupiah(totalDepositBalance)}</span>
            </span>
            <span className="text-[#c4c5d7]">•</span>
            <span>
              Kasbon:{' '}
              <span className="font-bold text-[#855300]">{formatRupiah(totalActiveDebt)}</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSyncAllDebts}
            className="px-3.5 py-2 bg-[#ffddb8]/70 text-[#2a1700] hover:bg-[#ffddb8] rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            title="Sinkronkan saldo kasbon seluruh pelanggan dengan riwayat transaksi nyata"
          >
            <RotateCcw size={14} className="text-[#855300]" />
            <span>Sinkronkan Kasbon</span>
          </button>

          <button
            id="export-customers-excel-btn"
            onClick={() => exportCustomersToExcel(filteredCustomers, storeSettings)}
            className="px-3.5 py-2 bg-[#eaedff] text-[#131b2e] hover:bg-[#e2e7ff] rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <FileSpreadsheet size={15} className="text-[#004f35]" />
            <span>Ekspor Excel</span>
          </button>

          <button
            id="open-add-customer-modal-btn"
            onClick={openAddModal}
            className="px-4 py-2 bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <UserPlus size={16} />
            <span>+ Tambah Pelanggan</span>
          </button>
        </div>
      </div>

      {/* Sync Notice Toast Banner */}
      {syncNotice && (
        <div className="p-3 bg-[#006a48]/10 border border-[#006a48]/30 text-[#004f35] rounded-2xl text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-[#004f35] shrink-0" />
            <span className="font-medium">{syncNotice}</span>
          </div>
          <button onClick={() => setSyncNotice(null)} className="text-[#004f35] hover:opacity-70 p-1">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-[#c4c5d7]/30 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#747686]" size={16} />
            <input
              id="customer-search-input"
              type="text"
              placeholder="Cari nama pelanggan, toko reseller, nomor WA, alamat..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-xs text-[#131b2e] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setFilterDepositOnly(!filterDepositOnly)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                filterDepositOnly
                  ? 'bg-[#006a48] text-white shadow-xs'
                  : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#e2e7ff]'
              }`}
            >
              <Wallet size={14} />
              <span>Ada Saldo Deposit ({umumWithDepositCount})</span>
            </button>

            <button
              onClick={() => setFilterDebtOnly(!filterDebtOnly)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                filterDebtOnly
                  ? 'bg-[#855300] text-white shadow-xs'
                  : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#e2e7ff]'
              }`}
            >
              <AlertCircle size={14} />
              <span>Ada Kasbon ({customers.filter(c => c.totalDebt > 0).length})</span>
            </button>
          </div>
        </div>

        {/* Customer Type Category Tabs */}
        <div className="flex items-center gap-2 border-t border-[#c4c5d7]/30 pt-2.5 overflow-x-auto">
          <span className="text-xs font-semibold text-[#434655] whitespace-nowrap">Kategori:</span>
          <button
            onClick={() => setTypeFilter('ALL')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              typeFilter === 'ALL'
                ? 'bg-[#1d4ed8] text-white shadow-2xs'
                : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#e2e7ff]'
            }`}
          >
            Semua ({customers.length})
          </button>
          <button
            onClick={() => setTypeFilter('RESELLER')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap flex items-center gap-1 cursor-pointer ${
              typeFilter === 'RESELLER'
                ? 'bg-[#855300] text-white shadow-2xs'
                : 'bg-[#ffddb8]/60 text-[#2a1700] hover:bg-[#ffddb8]'
            }`}
          >
            <Store size={13} />
            <span>⭐ Pelanggan Reseller ({resellerCount})</span>
          </button>
          <button
            onClick={() => setTypeFilter('UMUM')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap flex items-center gap-1 cursor-pointer ${
              typeFilter === 'UMUM'
                ? 'bg-[#0037b0] text-white shadow-2xs'
                : 'bg-[#f2f3ff] text-[#434655] hover:bg-[#e2e7ff]'
            }`}
          >
            <User size={13} />
            <span>👤 Pelanggan Umum ({umumCount})</span>
          </button>
        </div>
      </div>

      {/* Customers Cards & Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCustomers.map(customer => {
          const hasDebt = customer.totalDebt > 0;
          const depositBal = customer.depositBalance || 0;
          const isReseller = customer.customerType === 'RESELLER';

          return (
            <div
              key={customer.id}
              className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col justify-between transition ${
                isReseller
                  ? 'border-amber-300 ring-1 ring-amber-200/50 bg-linear-to-b from-amber-50/20 to-white'
                  : hasDebt
                  ? 'border-red-300'
                  : 'border-slate-200'
              }`}
            >
              <div>
                {/* Header Profile & Badge */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-bold text-sm text-slate-900">{customer.name}</h4>
                      {isReseller ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                          <Store size={11} className="text-amber-700" /> RESELLER
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                          UMUM
                        </span>
                      )}
                    </div>

                    {customer.storeName && (
                      <p className="text-xs text-amber-900 font-semibold flex items-center gap-1 mt-0.5">
                        <Store size={12} className="text-amber-700" />
                        <span>{customer.storeName}</span>
                      </p>
                    )}

                    <p className="text-xs text-blue-600 font-mono flex items-center gap-1 mt-0.5">
                      <Phone size={11} />
                      {customer.phone}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    {(() => {
                      const calculatedDebt = getCustomerCalculatedDebt(customer.id);
                      const hasDiscrepancy = calculatedDebt !== (customer.totalDebt || 0);

                      return (
                        <div className="flex flex-col items-end gap-1">
                          {hasDebt && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
                              Bon: {formatRupiah(customer.totalDebt)}
                            </span>
                          )}
                          {hasDiscrepancy && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                syncCustomerDebt(customer.id);
                              }}
                              className="px-1.5 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded text-[9px] font-semibold flex items-center gap-1 transition shadow-2xs"
                              title={`Riwayat nota menunjukkan sisa Rp ${formatRupiah(calculatedDebt)}. Klik untuk sinkronkan.`}
                            >
                              <RotateCcw size={9} />
                              <span>Sinkronkan ({formatRupiah(calculatedDebt)})</span>
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Reseller Discount Rule Banner */}
                {isReseller && (
                  <div className="mb-2 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-between text-xs text-amber-950">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-amber-800">
                      <Tag size={12} className="text-amber-600" /> Diskon Reseller:
                    </span>
                    <span className="font-bold font-mono text-amber-900 bg-amber-200/70 px-2 py-0.5 rounded-lg text-[11px]">
                      {customer.resellerDiscountType === 'PERCENTAGE'
                        ? `${customer.resellerDiscountValue || 0}% Persen`
                        : `${formatRupiah(customer.resellerDiscountValue || 0)} Nominal`}
                    </span>
                  </div>
                )}

                {customer.address && (
                  <p className="text-[11px] text-slate-500 mb-2 line-clamp-1">📍 {customer.address}</p>
                )}

                {/* Saldo Deposit (Khusus Pelanggan Umum) & Spending Card */}
                <div className="my-2 space-y-1.5">
                  {/* Deposit Balance Box - Khusus Pelanggan Umum */}
                  {!isReseller && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-emerald-800 font-semibold flex items-center gap-1">
                          <Wallet size={12} className="text-emerald-600" /> SALDO DEPOSIT
                        </span>
                        <span className="text-sm font-bold text-emerald-950 font-mono">
                          {formatRupiah(depositBal)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setTopUpCustomer(customer);
                            setTopUpAmount('');
                          }}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold flex items-center gap-1 shadow-xs transition"
                          title="Top-Up Saldo Pelanggan Umum"
                        >
                          <PlusCircle size={12} />
                          <span>Top-Up</span>
                        </button>

                        {depositBal > 0 && (
                          <button
                            onClick={() => openCancelDepositModal(customer)}
                            className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition"
                            title="Batalkan / Tarik Saldo Deposit"
                          >
                            <RotateCcw size={11} />
                            <span>Batal</span>
                          </button>
                        )}

                        <button
                          onClick={() => setHistoryCustomer(customer)}
                          className="p-1 text-emerald-800 hover:bg-emerald-100 rounded-lg transition"
                          title="Lihat Riwayat Mutasi Saldo"
                        >
                          <History size={14} />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Spending stats */}
                  <div className="grid grid-cols-2 gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-semibold block">TOTAL TRANSAKSI</span>
                      <span className="font-bold text-slate-800">{customer.totalTransactions} Kali</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-semibold block">TOTAL BELANJA</span>
                      <span className="font-bold text-slate-900 font-mono">{formatRupiah(customer.totalSpent)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* WhatsApp Quick Actions */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center gap-1.5">
                  {/* WhatsApp Tagihan Bon */}
                  {hasDebt && (
                    <button
                      id={`tagih-wa-${customer.id}`}
                      onClick={() => handleSendBill(customer)}
                      className="flex-1 px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1 shadow-xs transition"
                      title="Kirim Rincian Tagihan Kasbon ke WhatsApp"
                    >
                      <MessageCircle size={13} />
                      <span>Tagih Bon</span>
                    </button>
                  )}

                  {/* WhatsApp Promosi */}
                  <button
                    id={`promo-wa-${customer.id}`}
                    onClick={() => setPromoCustomer(customer)}
                    className="flex-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1 shadow-xs transition"
                    title="Kirim Pesan Promo WhatsApp"
                  >
                    <Send size={13} />
                    <span>Kirim Promo WA</span>
                  </button>
                </div>

                {/* Secondary tools */}
                <div className="flex items-center justify-between pt-1">
                  {hasDebt ? (
                    <button
                      onClick={() => {
                        setSettlingCustomer(customer);
                        setSettleAmount(customer.totalDebt);
                      }}
                      className="text-xs text-amber-700 hover:text-amber-900 font-semibold"
                    >
                      + Bayar Kasbon
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">Status rapi</span>
                  )}

                  <div className="flex items-center gap-1 ml-auto">
                    <button
                      onClick={() => openEditModal(customer)}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
                      title="Edit Data"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Hapus data pelanggan "${customer.name}"?`)) {
                          deleteCustomer(customer.id);
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                      title="Hapus Pelanggan"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredCustomers.length === 0 && (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 shadow-xs">
          <p className="text-sm text-slate-500">Tidak ada pelanggan yang cocok dengan filter atau kata kunci.</p>
        </div>
      )}

      {/* 1. TOP-UP DEPOSIT MODAL */}
      {topUpCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setTopUpCustomer(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full overflow-hidden border border-slate-200 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="p-1 bg-emerald-500/20 text-emerald-400 rounded-lg">
                  <Wallet size={16} />
                </span>
                <div>
                  <h3 className="font-bold text-sm">Top-Up Saldo Pelanggan</h3>
                  <p className="text-[11px] text-slate-300">{topUpCustomer.name} ({topUpCustomer.phone})</p>
                </div>
              </div>
              <button onClick={() => setTopUpCustomer(null)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleTopUpSubmit} className="p-4 space-y-3.5 text-xs overflow-y-auto">
              {/* Current balance display */}
              <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 flex justify-between items-center">
                <span className="text-slate-700 font-medium">Saldo Saat Ini:</span>
                <span className="font-bold text-sm text-emerald-900 font-mono">
                  {formatRupiah(topUpCustomer.depositBalance || 0)}
                </span>
              </div>

              {/* Fast amount buttons */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Pilihan Cepat Nominal:</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[20000, 50000, 100000, 150000, 200000, 500000].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setTopUpAmount(amt)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition ${
                        topUpAmount === amt
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {formatRupiah(amt)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Input */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nominal Top-Up (Rp) *
                </label>
                <input
                  id="topup-amount-input"
                  type="number"
                  required
                  min="1000"
                  step="1000"
                  placeholder="Contoh: 50000"
                  value={topUpAmount}
                  onChange={e => setTopUpAmount(Number(e.target.value) || '')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Payment Method for Top-Up */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Metode Penerimaan Uang:
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['TUNAI', 'QRIS', 'TRANSFER'] as ('TUNAI' | 'QRIS' | 'TRANSFER')[]).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTopUpMethod(m)}
                      className={`py-1.5 rounded-lg text-xs font-semibold border transition ${
                        topUpMethod === m
                          ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Top-up notes */}
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Catatan / Keterangan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Titip uang mingguan untuk jajan anak"
                  value={topUpNotes}
                  onChange={e => setTopUpNotes(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              {/* WA Send Checkbox */}
              <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendWaAfterTopUp}
                  onChange={e => setSendWaAfterTopUp(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs text-slate-700 font-medium">
                  Kirim Bukti Struk Top-Up via WhatsApp otomatis
                </span>
              </label>

              {/* Result Preview */}
              {Number(topUpAmount) > 0 && (
                <div className="p-2 rounded-lg bg-emerald-50/50 border border-emerald-100 flex justify-between text-xs">
                  <span className="text-emerald-900">Total Saldo Setelah Top-Up:</span>
                  <span className="font-bold font-mono text-emerald-800">
                    {formatRupiah((topUpCustomer.depositBalance || 0) + Number(topUpAmount))}
                  </span>
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setTopUpCustomer(null)}
                  className="flex-1 px-3 py-2 border border-slate-200 text-slate-600 rounded-xl font-medium"
                >
                  Batal
                </button>
                <button
                  id="confirm-topup-btn"
                  type="submit"
                  className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <CheckCircle2 size={15} />
                  <span>Simpan Top-Up</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. DEPOSIT HISTORY MODAL */}
      {activeHistoryCust && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setHistoryCustomer(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden border border-slate-200 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <History size={16} className="text-emerald-400" />
                  Riwayat Mutasi Saldo Deposit
                </h3>
                <p className="text-xs text-slate-400">{activeHistoryCust.name} ({activeHistoryCust.phone})</p>
              </div>
              <button onClick={() => setHistoryCustomer(null)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs max-h-[70vh] overflow-y-auto">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 font-semibold block">SALDO AKTIF SAAT INI</span>
                  <span className="text-base font-bold text-emerald-800 font-mono">
                    {formatRupiah(activeHistoryCust.depositBalance || 0)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {(activeHistoryCust.depositBalance || 0) > 0 && (
                    <button
                      onClick={() => openCancelDepositModal(activeHistoryCust)}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg text-xs font-semibold flex items-center gap-1 transition"
                      title="Batalkan atau Tarik Saldo Deposit"
                    >
                      <RotateCcw size={13} />
                      <span>Batal / Tarik Saldo</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      const cust = activeHistoryCust;
                      setHistoryCustomer(null);
                      setTopUpCustomer(cust);
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shadow-xs transition"
                  >
                    <PlusCircle size={13} />
                    <span>+ Top Up Saldo</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <h5 className="font-semibold text-slate-700 text-[11px] uppercase tracking-wider">
                  Log Transaksi Saldo ({activeHistoryCust.depositHistory?.length || 0})
                </h5>

                {!activeHistoryCust.depositHistory || activeHistoryCust.depositHistory.length === 0 ? (
                  <div className="text-center py-6 text-slate-400">
                    <p>Belum ada riwayat transaksi deposit untuk pelanggan ini.</p>
                  </div>
                ) : (
                  [...activeHistoryCust.depositHistory].reverse().map(record => {
                    const isTopUp = record.type === 'TOP_UP' || record.type === 'TOPUP';
                    const isCancel = record.type === 'CANCEL_TOPUP';
                    const isRefund = record.type === 'REFUND';

                    if (isCancel) {
                      return (
                        <div
                          key={record.id}
                          className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 flex flex-col gap-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <div className="w-7 h-7 rounded-lg flex items-center justify-center mt-0.5 bg-rose-100 text-rose-700 shrink-0">
                                <RotateCcw size={15} />
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="font-bold text-rose-900">Pembatalan Saldo Deposit</p>
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                    DIBATALKAN / DITARIK
                                  </span>
                                </div>
                                <p className="text-[10px] text-slate-400 mt-0.5">{formatDate(record.timestamp)}</p>
                                {record.cancelReason && (
                                  <p className="text-[11px] text-rose-800 font-medium mt-1">
                                    Alasan: <span className="font-normal text-slate-700">{record.cancelReason}</span>
                                  </p>
                                )}
                                {record.notes && record.notes !== record.cancelReason && (
                                  <p className="text-[10px] text-slate-500 italic mt-0.5">{record.notes}</p>
                                )}
                                <p className="text-[10px] text-slate-500 mt-1">
                                  Kasir: <span className="font-semibold text-slate-700">{record.cancelledBy || 'Kasir'}</span>
                                  {' • '}Sisa Saldo: <span className="font-mono font-bold text-slate-800">{formatRupiah(record.balanceAfter ?? record.remainingBalance)}</span>
                                </p>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="font-mono font-bold text-sm block text-rose-600">
                                -{formatRupiah(record.amount)}
                              </span>
                              {record.paymentMethod && (
                                <span className="text-[10px] text-slate-500 uppercase block">
                                  Kembali: {record.paymentMethod}
                                </span>
                              )}
                              <button
                                onClick={() => handleResendCancelDepositReceipt(activeHistoryCust, record)}
                                className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[10px] font-medium transition"
                                title="Kirim Ulang Bukti Pembatalan ke WhatsApp"
                              >
                                <MessageCircle size={10} />
                                <span>Kirim WA</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={record.id}
                        className={`p-3 rounded-xl border flex flex-col gap-1.5 ${
                          record.isCancelled
                            ? 'bg-slate-50 border-slate-200 opacity-80'
                            : isTopUp
                            ? 'bg-emerald-50/40 border-emerald-100'
                            : isRefund
                            ? 'bg-blue-50/40 border-blue-100'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center mt-0.5 shrink-0 ${
                                record.isCancelled
                                  ? 'bg-slate-200 text-slate-500'
                                  : isTopUp
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isRefund
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {isTopUp ? <ArrowDownRight size={15} /> : isRefund ? <RotateCcw size={14} /> : <ArrowUpRight size={15} />}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className={`font-semibold ${record.isCancelled ? 'line-through text-slate-500' : 'text-slate-800'}`}>
                                  {isTopUp
                                    ? 'Top-Up Saldo'
                                    : isRefund
                                    ? 'Refund Pesanan ke Saldo'
                                    : 'Pembayaran Pesanan (POS)'}
                                </p>
                                {record.isCancelled && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                    DIBATALKAN
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400">{formatDate(record.timestamp)}</p>
                              {record.invoiceNumber && (
                                <p className="text-[10px] text-blue-600 font-mono">Nota: {record.invoiceNumber}</p>
                              )}
                              {record.notes && (
                                <p className="text-[11px] text-slate-500 italic mt-0.5">{record.notes}</p>
                              )}
                              {record.isCancelled && record.cancelReason && (
                                <p className="text-[10px] text-rose-600 mt-0.5">
                                  Dibatalkan: {record.cancelReason} {record.cancelledBy ? `oleh ${record.cancelledBy}` : ''}
                                </p>
                              )}
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                Sisa Saldo: <span className="font-mono font-bold text-slate-700">{formatRupiah(record.balanceAfter ?? record.remainingBalance)}</span>
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={`font-mono font-bold text-sm block ${
                                record.isCancelled
                                  ? 'line-through text-slate-400'
                                  : isTopUp || isRefund
                                  ? 'text-emerald-700'
                                  : 'text-red-600'
                              }`}
                            >
                              {isTopUp || isRefund ? `+${formatRupiah(record.amount)}` : `-${formatRupiah(record.amount)}`}
                            </span>
                            {record.paymentMethod && (
                              <span className="text-[10px] text-slate-400 uppercase block">
                                via {record.paymentMethod}
                              </span>
                            )}
                            {/* Tombol Batalkan Top-Up Tertentu */}
                            {isTopUp && !record.isCancelled && (activeHistoryCust.depositBalance || 0) > 0 && (
                              <button
                                onClick={() => openCancelDepositModal(activeHistoryCust, record)}
                                className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-[10px] font-medium transition"
                                title="Batalkan transaksi top-up deposit ini"
                              >
                                <RotateCcw size={10} />
                                <span>Batalkan Top-Up Ini</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setHistoryCustomer(null)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-semibold transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2.5. MODAL BATALKAN / TARIK SALDO DEPOSIT */}
      {cancelCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setCancelCustomer(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200 cursor-default my-auto max-h-[92vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 bg-rose-500/20 text-rose-400 rounded-xl border border-rose-500/30">
                  <RotateCcw size={18} />
                </span>
                <div>
                  <h3 className="font-bold text-sm">Batalkan / Tarik Saldo Deposit</h3>
                  <p className="text-[11px] text-slate-300">
                    {cancelCustomer.name} ({cancelCustomer.phone})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCancelCustomer(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCancelDepositSubmit} className="p-4 space-y-3.5 text-xs overflow-y-auto max-h-[80vh]">
              {/* Notice Banner */}
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 flex items-start gap-2">
                <AlertCircle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed">
                  Fitur ini membatalkan atau mengembalikan saldo deposit pelanggan. Uang pengembalian akan otomatis dicatat sebagai <strong>Kas Keluar</strong> dalam buku kas operasional.
                </p>
              </div>

              {/* If cancelling a specific top-up */}
              {cancelTargetRecord && (
                <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 text-rose-950">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider flex items-center gap-1">
                      <Tag size={11} /> Mutasi Top-Up Yang Dipilih
                    </span>
                    <span className="text-[10px] text-slate-500">{formatDate(cancelTargetRecord.timestamp)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs">Nominal Mutasi:</span>
                    <span className="font-mono font-bold text-sm text-rose-700">
                      +{formatRupiah(cancelTargetRecord.amount)}
                    </span>
                  </div>
                  {cancelTargetRecord.paymentMethod && (
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Metode bayar saat top up: {cancelTargetRecord.paymentMethod}
                    </p>
                  )}
                </div>
              )}

              {/* Saldo Aktif Saat Ini */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <span className="text-[10px] text-slate-500 font-semibold block uppercase">Saldo Deposit Aktif Saat Ini</span>
                  <span className="font-bold text-base text-emerald-800 font-mono">
                    {formatRupiah(cancelCustomer.depositBalance || 0)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelAmount(cancelCustomer.depositBalance || 0)}
                  className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-semibold transition"
                >
                  Tarik Semua
                </button>
              </div>

              {/* Nominal Pembatalan Input */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="font-semibold text-slate-700">Nominal Pembatalan (Rp) *</label>
                  {cancelCustomer.depositBalance && cancelCustomer.depositBalance > 0 && (
                    <span className="text-[10px] text-slate-500">
                      Maksimal: {formatRupiah(cancelCustomer.depositBalance)}
                    </span>
                  )}
                </div>

                <div className="relative">
                  <span className="absolute left-3 top-2.5 font-bold text-slate-400">Rp</span>
                  <input
                    type="number"
                    required
                    min={1}
                    max={cancelCustomer.depositBalance || 0}
                    placeholder="Contoh: 50000"
                    value={cancelAmount}
                    onChange={e => {
                      setCancelError(null);
                      setCancelAmount(Number(e.target.value) || '');
                    }}
                    className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-hidden font-mono font-bold text-sm"
                  />
                </div>

                {/* Quick Chips */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {cancelTargetRecord && cancelTargetRecord.amount <= (cancelCustomer.depositBalance || 0) && (
                    <button
                      type="button"
                      onClick={() => setCancelAmount(cancelTargetRecord.amount)}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition ${
                        cancelAmount === cancelTargetRecord.amount
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Top-Up Ini ({formatRupiah(cancelTargetRecord.amount)})
                    </button>
                  )}
                  {cancelCustomer.depositBalance && cancelCustomer.depositBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => setCancelAmount(cancelCustomer.depositBalance || 0)}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition ${
                        cancelAmount === cancelCustomer.depositBalance
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Semua Saldo
                    </button>
                  )}
                  {[10000, 20000, 50000, 100000]
                    .filter(v => v <= (cancelCustomer.depositBalance || 0))
                    .map(v => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setCancelAmount(v)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-mono transition ${
                          cancelAmount === v
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {formatRupiah(v)}
                      </button>
                    ))}
                </div>

                {/* Live validation feedback */}
                {Number(cancelAmount) > (cancelCustomer.depositBalance || 0) && (
                  <p className="text-red-600 font-semibold text-[11px] mt-1.5 flex items-center gap-1">
                    <AlertCircle size={12} />
                    Nominal melebihi saldo deposit pelanggan saat ini!
                  </p>
                )}

                {Number(cancelAmount) > 0 && Number(cancelAmount) <= (cancelCustomer.depositBalance || 0) && (
                  <div className="mt-2 p-2 bg-emerald-50 rounded-xl border border-emerald-200 flex justify-between items-center text-[11px]">
                    <span className="text-emerald-800 font-medium">Sisa Saldo Setelah Pembatalan:</span>
                    <span className="font-mono font-bold text-emerald-900">
                      {formatRupiah(Math.max(0, (cancelCustomer.depositBalance || 0) - Number(cancelAmount)))}
                    </span>
                  </div>
                )}
              </div>

              {/* Metode Pengembalian Dana */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Metode Pengembalian Uang (Kas Keluar) *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['TUNAI', 'TRANSFER', 'QRIS'] as const).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCancelRefundMethod(m)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition flex flex-col items-center justify-center gap-1 ${
                        cancelRefundMethod === m
                          ? 'bg-rose-50 border-rose-500 text-rose-800 ring-2 ring-rose-400/20'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span>{m === 'TUNAI' ? '💵 Tunai' : m === 'TRANSFER' ? '🏦 Transfer' : '📱 QRIS'}</span>
                      <span className="text-[10px] text-slate-400 font-normal">
                        {m === 'TUNAI' ? 'Kas Laci' : m === 'TRANSFER' ? 'Rek Bank' : 'Non-Tunai'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Alasan Pembatalan */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alasan Pembatalan / Penarikan *</label>
                <div className="grid grid-cols-2 gap-1.5 mb-2">
                  {[
                    'Salah Input Nominal Top-Up',
                    'Pelanggan Ingin Tarik Sisa Saldo',
                    'Salah Pilih Nama Pelanggan',
                    'Pembatalan Pesanan / Transaksi',
                  ].map(reasonOption => (
                    <button
                      key={reasonOption}
                      type="button"
                      onClick={() => setCancelReason(reasonOption)}
                      className={`p-1.5 rounded-lg border text-[10px] text-left transition ${
                        cancelReason === reasonOption
                          ? 'bg-slate-800 text-white border-slate-800 font-semibold'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {reasonOption}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  placeholder="Ketik alasan pembatalan..."
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-hidden text-xs"
                />
              </div>

              {/* Catatan Tambahan (Opsional) */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Catatan Tambahan (Opsional)</label>
                <input
                  type="text"
                  placeholder="Misal: Dikembalikan via transfer BCA, dll."
                  value={cancelNotes}
                  onChange={e => setCancelNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-hidden text-xs"
                />
              </div>

              {/* Checkbox Kirim WA */}
              <label className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-100/70 transition">
                <input
                  type="checkbox"
                  checked={sendWaAfterCancel}
                  onChange={e => setSendWaAfterCancel(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded-sm focus:ring-emerald-500"
                />
                <div className="flex-1">
                  <span className="font-semibold text-slate-800 block text-[11px] flex items-center gap-1">
                    <MessageCircle size={13} className="text-emerald-600" />
                    Kirim Bukti Pembatalan ke WhatsApp Pelanggan
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    Buka WhatsApp otomatis dengan rincian pengembalian dana & sisa saldo aktif.
                  </span>
                </div>
              </label>

              {/* Error Alert */}
              {cancelError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-1.5">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span className="text-[11px] leading-tight">{cancelError}</span>
                </div>
              )}

              {/* Buttons */}
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setCancelCustomer(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={
                    !cancelAmount ||
                    Number(cancelAmount) <= 0 ||
                    Number(cancelAmount) > (cancelCustomer.depositBalance || 0)
                  }
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold flex items-center justify-center gap-1.5 shadow-md shadow-rose-200 transition"
                >
                  <RotateCcw size={14} />
                  <span>Batalkan Deposit</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Add / Edit Customer Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <UserPlus size={16} className="text-blue-400" />
                {editingId ? 'Edit Data Pelanggan / Reseller' : 'Tambah Pelanggan / Reseller Baru'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-4 space-y-3 text-xs max-h-[80vh] overflow-y-auto">
              {/* Customer Type Selector */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kelompok Jenis Pelanggan *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomerType('UMUM')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      customerType === 'UMUM'
                        ? 'bg-blue-50 border-blue-500 text-blue-800 shadow-2xs'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <User size={14} />
                    Pelanggan Umum
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerType('RESELLER')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      customerType === 'RESELLER'
                        ? 'bg-amber-50 border-amber-500 text-amber-900 shadow-2xs'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Store size={14} className="text-amber-600" />
                    Reseller / Mitra
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Nama Pelanggan / PIC *
                </label>
                <input
                  id="cust-name-input"
                  type="text"
                  required
                  placeholder="Contoh: Bu Anita / Mas Dimas"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-semibold"
                />
              </div>

              {/* Reseller Extra Fields */}
              {customerType === 'RESELLER' && (
                <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2.5">
                  <div>
                    <label className="block font-semibold text-amber-950 mb-1">
                      Nama Toko / Usaha Reseller (Opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Warung Berkah Snack / Toko Bu Anita"
                      value={storeName}
                      onChange={e => setStoreName(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-amber-950 mb-1">
                      Potongan Diskon Otomatis Reseller
                    </label>
                    <div className="flex gap-2">
                      <div className="w-1/2">
                        <select
                          value={resellerDiscountType}
                          onChange={e => setResellerDiscountType(e.target.value as DiscountType)}
                          className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500"
                        >
                          <option value="PERCENTAGE">% Persentase</option>
                          <option value="NOMINAL">Rp Nominal</option>
                        </select>
                      </div>
                      <div className="w-1/2">
                        <input
                          type="number"
                          min="0"
                          step={resellerDiscountType === 'PERCENTAGE' ? '1' : '1000'}
                          value={resellerDiscountValue}
                          placeholder={resellerDiscountType === 'PERCENTAGE' ? '10%' : 'Rp 5.000'}
                          onChange={e => setResellerDiscountValue(Number(e.target.value) || '')}
                          className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-amber-800 mt-1">
                      * Diskon ini akan otomatis diterapkan saat pelanggan reseller dipilih di Kasir (POS).
                    </p>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-medium text-slate-700">
                    Nomor WhatsApp (Opsional)
                  </label>
                  <button
                    type="button"
                    onClick={handlePickPhoneContact}
                    className="text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200 flex items-center gap-1 font-semibold transition active:scale-95 shadow-2xs"
                    title="Buka daftar kontak buku telepon HP Anda"
                  >
                    <Contact size={14} className="text-blue-600" />
                    <span>Cari Kontak HP</span>
                  </button>
                </div>
                <input
                  id="cust-phone-input"
                  type="tel"
                  placeholder="Contoh: 081298765432 (Boleh kosong)"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
                {contactPickerStatus && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-1.5 mt-1">
                    ℹ️ {contactPickerStatus}
                  </p>
                )}
              </div>

              {!editingId && customerType === 'UMUM' && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Saldo Awal Titipan Deposit (Opsional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Contoh: 50000 (jika langsung titip deposit)"
                    value={initialDeposit}
                    onChange={e => setInitialDeposit(Number(e.target.value) || '')}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-xl font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Fitur titipan saldo deposit khusus untuk Pelanggan Umum.
                  </p>
                </div>
              )}

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Alamat / Patokan Rumah
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Jl. Melati No. 5 RT 02"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Catatan Khusus (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Pengambilan rutin tiap hari Senin & Kamis"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-3 py-2 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  id="save-customer-btn"
                  type="submit"
                  className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-xs"
                >
                  {editingId ? 'Simpan Perubahan' : 'Tambah Pelanggan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. WhatsApp Promo Modal */}
      {promoCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setPromoCustomer(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-sm">Kirim Promosi WhatsApp</h3>
                <p className="text-xs text-slate-400">Kepada: {promoCustomer.name} ({promoCustomer.phone})</p>
              </div>
              <button onClick={() => setPromoCustomer(null)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs overflow-y-auto">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700">Teks Isi Pesan Promosi:</label>
                <button
                  onClick={handleGenerateAiPromo}
                  disabled={promoAiLoading}
                  className="text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1"
                >
                  <Sparkles size={13} />
                  <span>{promoAiLoading ? 'Membuat...' : 'Buat dengan AI'}</span>
                </button>
              </div>

              <textarea
                rows={5}
                value={promoText}
                onChange={e => setPromoText(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-blue-500"
              />

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setPromoCustomer(null)}
                  className="flex-1 px-3 py-2 border border-slate-200 text-slate-600 rounded-xl font-medium"
                >
                  Batal
                </button>
                <button
                  onClick={() => handleSendPromo(promoCustomer)}
                  className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <MessageCircle size={15} />
                  <span>Buka WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Settle Debt Modal (Pilihan Per Nota Tagihan atau Kasbon Bebas) */}
      {settlingCustomer && (() => {
        const customerUnpaidTrx = transactions.filter(
          t => t.customerId === settlingCustomer.id && getTransactionRemainingDebt(t) > 0
        );

        const sumUnpaidRemaining = calculateCustomerTotalDebt(settlingCustomer.id, transactions);
        const hasDiscrepancy = (settlingCustomer.totalDebt || 0) !== sumUnpaidRemaining;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto cursor-pointer"
            onClick={() => setSettlingCustomer(null)}
          >
            <div
              className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 cursor-default my-auto max-h-[90vh] flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                    💳
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">Pelunasan Kasbon Pelanggan</h3>
                    <p className="text-[11px] text-slate-400">{settlingCustomer.name}</p>
                  </div>
                </div>
                <button onClick={() => setSettlingCustomer(null)} className="text-slate-400 hover:text-white">
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto flex-1">
                <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-600 block">Sisa Total Kasbon Pelanggan:</span>
                    <span className="font-mono text-base font-bold text-amber-900">
                      {formatRupiah(settlingCustomer.totalDebt)}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 bg-amber-200/70 text-amber-900 rounded-lg text-[11px] font-bold">
                    {customerUnpaidTrx.length} Nota Belum Lunas
                  </span>
                </div>

                {/* Discrepancy Alert & One-Click Sync */}
                {hasDiscrepancy && (
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-center justify-between gap-2 shadow-2xs">
                    <div className="flex items-start gap-2 text-xs">
                      <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-amber-950 text-xs">Penyesuaian Riwayat Kasbon:</p>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                          Total kasbon profil ({formatRupiah(settlingCustomer.totalDebt)}) berbeda dengan sisa di riwayat nota ({formatRupiah(sumUnpaidRemaining)}).
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        syncCustomerDebt(settlingCustomer.id);
                        setSettleAmount(sumUnpaidRemaining);
                      }}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shrink-0 transition flex items-center gap-1 shadow-xs"
                      title="Klik untuk menyamakan total kasbon pelanggan dengan sisa riwayat transaksi"
                    >
                      <RotateCcw size={12} />
                      <span>Sinkronkan ({formatRupiah(sumUnpaidRemaining)})</span>
                    </button>
                  </div>
                )}

                {/* Section 1: Bayar Per Nota Tagihan (Sebagian atau Seluruhnya) */}
                {customerUnpaidTrx.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <span>🧾</span>
                        <span>Bayar Per Nota Tagihan (Sebagian / Lunas):</span>
                      </span>
                      <span className="text-[10px] text-slate-500">Pilih salah satu nota</span>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {customerUnpaidTrx.map(trx => {
                        const netBill = Math.max(0, trx.finalAmount - (trx.totalReturnedAmount || 0));
                        const alreadyPaid = Math.max((trx.paymentHistory || []).reduce((s, p) => s + (p.amount || 0), 0), trx.amountPaid || 0);
                        const billRemaining = getTransactionRemainingDebt(trx);
                        const isPartial = alreadyPaid > 0 && billRemaining > 0;

                        return (
                          <div
                            key={trx.id}
                            className="p-3 bg-slate-50 hover:bg-amber-50/50 rounded-xl border border-slate-200 hover:border-amber-300 transition flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono font-bold text-xs text-slate-900">{trx.invoiceNumber}</span>
                                <span className="text-[10px] text-slate-400">• {formatDateOnly(trx.timestamp)}</span>
                                {isPartial && (
                                  <span className="px-1.5 py-0.2 bg-orange-100 text-orange-800 rounded text-[9px] font-bold">
                                    Dicicil
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Total Nota: <span className="font-mono font-semibold">{formatRupiah(netBill)}</span>
                                {alreadyPaid > 0 && (
                                  <span className="text-emerald-700 ml-1">
                                    (Sudah bayar: {formatRupiah(alreadyPaid)})
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-bold text-rose-700 font-mono mt-0.5">
                                Sisa Tagihan: {formatRupiah(billRemaining)}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setSettlingCustomer(null);
                                setSettlingInvoiceTrx(trx);
                              }}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shrink-0 shadow-xs transition"
                            >
                              Bayar Nota Ini
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section 2: Bayar Kasbon Bebas / Gabungan */}
                <form onSubmit={handleSettleSubmit} className="space-y-3 pt-3 border-t border-slate-200 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 text-xs flex items-center gap-1">
                      <span>💰</span>
                      <span>Atau Bayar Kasbon Bebas (Gabungan):</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSettleAmount(settlingCustomer.totalDebt)}
                      className="text-[10px] text-emerald-700 font-bold hover:underline"
                    >
                      Bayar Semua ({formatRupiah(settlingCustomer.totalDebt)})
                    </button>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nominal Pembayaran Kasbon (Rp) *
                    </label>
                    <input
                      type="number"
                      required
                      min="500"
                      step="500"
                      value={settleAmount}
                      onChange={e => setSettleAmount(Number(e.target.value) || '')}
                      placeholder="Masukkan nominal yang dibayar..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Catatan Pelunasan (Opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Diterima tunai di kasir"
                      value={settleNotes}
                      onChange={e => setSettleNotes(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-xl"
                    />
                  </div>

                  <div className="pt-1 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSettlingCustomer(null)}
                      className="flex-1 px-3 py-2 border border-slate-200 text-slate-600 rounded-xl font-bold"
                    >
                      Tutup
                    </button>
                    <button
                      type="submit"
                      disabled={!settleAmount || Number(settleAmount) <= 0}
                      className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold transition"
                    >
                      Simpan Pembayaran
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Settle Single Invoice Debt Modal */}
      {settlingInvoiceTrx && (
        <SettleInvoiceDebtModal
          transaction={settlingInvoiceTrx}
          onClose={() => setSettlingInvoiceTrx(null)}
        />
      )}

    </div>
  );
};
