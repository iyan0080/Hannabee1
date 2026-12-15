import React, { useState, useMemo } from 'react';
import { useWarung } from '../context/WarungContext';
import { ExpenseCategory } from '../types';
import { formatRupiah, formatDate } from '../utils/format';
import { exportExpensesToExcel } from '../utils/exportData';
import {
  Plus,
  Search,
  FileSpreadsheet,
  Trash2,
  Calendar,
  X,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Belanja Bahan Baku',
  'Operasional & Listrik',
  'Sewa Tempat & Bangunan',
  'Gaji & Uang Makan Karyawan',
  'Peralatan & Kemasan',
  'Transportasi & Logistik',
  'Perawatan & Perbaikan',
  'Lain-lain',
];

function normalizeExpenseTitle(title: string): string {
  return String(title || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export const ExpensesView: React.FC = () => {
  const { expenses, addExpense, markExpensesAsNotDuplicate, deleteExpense, storeSettings } = useWarung();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ExpenseCategory>('ALL');
  const [duplicateFilter, setDuplicateFilter] = useState<'ALL' | 'NOT_DUPLICATE' | 'POTENTIAL_DUPLICATE'>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [expenseDate, setExpenseDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [expenseTime, setExpenseTime] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Belanja Bahan Baku');
  const [amount, setAmount] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<'TUNAI' | 'TRANSFER' | 'LAINNYA'>('TUNAI');
  const [recipient, setRecipient] = useState('');
  const [notes, setNotes] = useState('');

  // Deteksi pasangan pengeluaran mirip di tanggal & nominal yang sama
  const { potentialDuplicateIds, verifiedNotDuplicateCount } = useMemo(() => {
    const groups = new Map<string, typeof expenses>();
    let verifiedCount = 0;

    for (const exp of expenses) {
      if (exp.isNotDuplicate) verifiedCount++;
      const day = String(exp.timestamp || '').slice(0, 10);
      const key = `${day}|${normalizeExpenseTitle(exp.title)}|${Number(exp.amount || 0)}`;
      const list = groups.get(key) || [];
      list.push(exp);
      groups.set(key, list);
    }

    const potIds = new Set<string>();
    for (const group of groups.values()) {
      if (group.length > 1) {
        const hasUnverified = group.some(item => !item.isNotDuplicate);
        if (hasUnverified) {
          for (const item of group) {
            if (!item.isNotDuplicate) {
              potIds.add(item.id);
            }
          }
        }
      }
    }

    return {
      potentialDuplicateIds: potIds,
      verifiedNotDuplicateCount: verifiedCount,
    };
  }, [expenses]);

  // Filtered expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      const matchSearch =
        e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (e.recipient && e.recipient.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (e.notes && e.notes.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchCat = selectedCategory === 'ALL' || e.category === selectedCategory;
      const matchDup =
        duplicateFilter === 'ALL' ||
        (duplicateFilter === 'NOT_DUPLICATE' && Boolean(e.isNotDuplicate)) ||
        (duplicateFilter === 'POTENTIAL_DUPLICATE' && potentialDuplicateIds.has(e.id));
      return matchSearch && matchCat && matchDup;
    });
  }, [expenses, searchQuery, selectedCategory, duplicateFilter, potentialDuplicateIds]);

  const totalExpense = filteredExpenses.reduce((s, e) => s + e.amount, 0);

  // Category breakdown calculation
  const categoryTotals = useMemo(() => {
    const map: { [key in ExpenseCategory]?: number } = {};
    expenses.forEach(e => {
      map[e.category] = (map[e.category] || 0) + e.amount;
    });
    return map;
  }, [expenses]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount || Number(amount) <= 0) return;

    let finalTimestamp = new Date().toISOString();
    if (expenseDate) {
      const [year, month, day] = expenseDate.split('-').map(Number);
      const [hours, minutes] = (expenseTime || '12:00').split(':').map(Number);
      const targetDate = new Date(year, month - 1, day, hours || 0, minutes || 0, 0);
      finalTimestamp = isNaN(targetDate.getTime()) ? new Date().toISOString() : targetDate.toISOString();
    }

    addExpense({
      title: title.trim(),
      category,
      amount: Number(amount),
      paymentMethod,
      recipient: recipient.trim() || undefined,
      notes: notes.trim() || undefined,
      timestamp: finalTimestamp,
      cashierName: storeSettings.cashierName,
    });

    setShowAddModal(false);
    setTitle('');
    setAmount('');
    setRecipient('');
    setNotes('');
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setExpenseTime(() => {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-5">
      
      {/* Header */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#c4c5d7]/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[#ffdad6] text-[#93000a] flex items-center justify-center font-bold">
              💸
            </span>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#131b2e]">
              Pencatatan Pengeluaran &amp; Beban Warung
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
            <p className="text-xs text-[#434655]">
              Total Pengeluaran: <span className="font-bold text-[#ba1a1a] tabular-nums">{formatRupiah(totalExpense)}</span>
            </p>
            {verifiedNotDuplicateCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#004f35] bg-[#6ffbbe]/40 px-2 py-0.5 rounded-md">
                <CheckCircle2 size={12} />
                {verifiedNotDuplicateCount} data terverifikasi bukan duplikat
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="export-expenses-excel-btn"
            onClick={() => exportExpensesToExcel(filteredExpenses, storeSettings)}
            className="px-3.5 py-2 bg-[#f2f3ff] text-[#131b2e] hover:bg-[#e2e7ff] rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <FileSpreadsheet size={15} className="text-[#004f35]" />
            <span>Ekspor Excel</span>
          </button>

          <button
            id="open-add-expense-modal-btn"
            onClick={() => {
              const now = new Date();
              setExpenseDate(now.toISOString().slice(0, 10));
              setExpenseTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
              setShowAddModal(true);
            }}
            className="px-4 py-2 bg-[#ba1a1a] hover:bg-[#93000a] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Plus size={16} />
            <span>Catat Pengeluaran Baru</span>
          </button>
        </div>
      </div>

      {/* Category Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {EXPENSE_CATEGORIES.slice(0, 4).map(cat => (
          <div key={cat} className="bg-white p-3.5 rounded-2xl border border-[#c4c5d7]/30 shadow-sm">
            <span className="text-[11px] text-[#434655] font-medium line-clamp-1">{cat}</span>
            <h4 className="text-sm font-bold text-[#131b2e] tabular-nums mt-1">
              {formatRupiah(categoryTotals[cat] || 0)}
            </h4>
          </div>
        ))}
      </div>

      {/* Banner jika ada catatan mirip baru yang belum ditandai bukan duplikat */}
      {potentialDuplicateIds.size > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-amber-900">
                Terdeteksi {potentialDuplicateIds.size} catatan dengan tanggal, item, dan nominal mirip
              </p>
              <p className="text-[11px] text-amber-800">
                Jika transaksi tersebut memang sah dan bukan duplikat, tandai agar tetap dihitung sebagai pengeluaran valid.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => markExpensesAsNotDuplicate(Array.from(potentialDuplicateIds), true)}
            className="px-3.5 py-2 bg-[#004f35] hover:bg-[#003b27] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition"
          >
            <ShieldCheck size={14} />
            <span>Tandai Semua Bukan Duplikat</span>
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-[#c4c5d7]/30 shadow-sm flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#747686]" size={16} />
          <input
            id="expense-search-input"
            type="text"
            placeholder="Cari pengeluaran, toko tujuan, catatan..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-xs text-[#131b2e] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
          />
        </div>

        <select
          id="expense-category-filter"
          value={selectedCategory}
          onChange={e => setSelectedCategory(e.target.value as 'ALL' | ExpenseCategory)}
          className="w-full sm:w-56 px-3 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-xs text-[#131b2e] font-medium focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
        >
          <option value="ALL">Semua Kategori Pengeluaran</option>
          {EXPENSE_CATEGORIES.map(cat => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          id="expense-duplicate-filter"
          value={duplicateFilter}
          onChange={e => setDuplicateFilter(e.target.value as 'ALL' | 'NOT_DUPLICATE' | 'POTENTIAL_DUPLICATE')}
          className="w-full sm:w-56 px-3 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-xs text-[#131b2e] font-medium focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
        >
          <option value="ALL">Semua Status Verifikasi</option>
          <option value="NOT_DUPLICATE">Bukan Duplikat ({verifiedNotDuplicateCount})</option>
          <option value="POTENTIAL_DUPLICATE">Perlu Cek Duplikat ({potentialDuplicateIds.size})</option>
        </select>
      </div>

      {/* Expenses Table */}
      <div className="bg-white rounded-2xl border border-[#c4c5d7]/30 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f2f3ff] border-b border-[#c4c5d7]/40 text-[#434655] uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">Tanggal &amp; Waktu</th>
                <th className="px-4 py-3">Keperluan / Judul</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Penerima / Toko</th>
                <th className="px-4 py-3 text-right">Jumlah (Rp)</th>
                <th className="px-4 py-3 text-center">Metode</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#c4c5d7]/25">
              {filteredExpenses.map(exp => {
                const isPotDup = !exp.isNotDuplicate && potentialDuplicateIds.has(exp.id);
                return (
                  <tr key={exp.id} className="hover:bg-[#f2f3ff]/60 transition">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500 font-mono">
                      {formatDate(exp.timestamp)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{exp.title}</span>
                        {exp.isNotDuplicate && (
                          <span
                            title={
                              exp.verifiedNotDuplicateAt
                                ? `Terverifikasi bukan duplikat pada ${formatDate(exp.verifiedNotDuplicateAt)}`
                                : 'Terverifikasi bukan duplikat'
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#6ffbbe]/40 text-[#004f35] border border-[#4edea3]/60"
                          >
                            <CheckCircle2 size={11} />
                            Bukan Duplikat
                          </span>
                        )}
                        {isPotDup && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            <AlertTriangle size={11} />
                            Potensi Duplikat?
                          </span>
                        )}
                      </div>
                      {exp.notes && <div className="text-[11px] text-slate-400 italic mt-0.5">{exp.notes}</div>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
                        {exp.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      {exp.recipient || '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-red-700 font-mono whitespace-nowrap">
                      {formatRupiah(exp.amount)}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap text-slate-600 font-medium">
                      {exp.paymentMethod}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1">
                        <button
                          type="button"
                          id={`toggle-not-dup-${exp.id}`}
                          onClick={() => markExpensesAsNotDuplicate([exp.id], !exp.isNotDuplicate)}
                          title={
                            exp.isNotDuplicate
                              ? 'Batalkan tanda Bukan Duplikat'
                              : 'Tandai sebagai Bukan Duplikat'
                          }
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            exp.isNotDuplicate
                              ? 'text-[#004f35] bg-[#6ffbbe]/35 hover:bg-[#6ffbbe]/60'
                              : isPotDup
                              ? 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                              : 'text-slate-400 hover:text-[#004f35] hover:bg-[#6ffbbe]/25'
                          }`}
                        >
                          <ShieldCheck size={15} />
                        </button>

                        {confirmDeleteId === exp.id ? (
                          <div className="inline-flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={() => {
                                deleteExpense(exp.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 bg-red-600 text-white rounded-md text-[10px] font-semibold hover:bg-red-700 cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 bg-slate-100 text-slate-600 rounded-md text-[10px] font-medium hover:bg-slate-200 cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            id={`delete-expense-${exp.id}`}
                            onClick={() => setConfirmDeleteId(exp.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition cursor-pointer"
                            title="Hapus Pengeluaran"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredExpenses.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Belum ada data pengeluaran yang sesuai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Expense Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#131b2e]/50 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-[#c4c5d7]/40 my-auto max-h-[90vh] flex flex-col">
            <div className="p-4 bg-[#0037b0] text-white flex justify-between items-center shrink-0">
              <h3 className="font-display font-bold text-sm">Catat Pengeluaran Baru</h3>
              <button onClick={() => setShowAddModal(false)} className="text-white/80 hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 space-y-3.5 text-xs overflow-y-auto pr-1">
              {/* Tanggal & Waktu Pengeluaran */}
              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-red-600" />
                    <span>Tanggal & Waktu Transaksi *</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const todayStr = new Date().toISOString().slice(0, 10);
                        setExpenseDate(todayStr);
                      }}
                      className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition ${
                        expenseDate === new Date().toISOString().slice(0, 10)
                          ? 'bg-red-600 text-white shadow-xs'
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
                        setExpenseDate(yesterday.toISOString().slice(0, 10));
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
                      value={expenseDate}
                      onChange={e => setExpenseDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold text-slate-800 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-red-500 shadow-2xs"
                    />
                  </div>
                  <div>
                    <input
                      type="time"
                      value={expenseTime}
                      onChange={e => setExpenseTime(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold text-slate-800 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-red-500 shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Keperluan / Judul Pengeluaran *
                </label>
                <input
                  id="expense-title-input"
                  type="text"
                  required
                  placeholder="Contoh: Belanja Ayam 5kg & Bumbu Pasar Pagi"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Kategori Beban *
                  </label>
                  <select
                    id="expense-category-select"
                    value={category}
                    onChange={e => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  >
                    {EXPENSE_CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Nominal Biaya (Rp) *
                  </label>
                  <input
                    id="expense-amount-input"
                    type="number"
                    required
                    min="100"
                    step="500"
                    placeholder="Contoh: 150000"
                    value={amount}
                    onChange={e => setAmount(Number(e.target.value) || '')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Metode Bayar
                  </label>
                  <select
                    id="expense-method-select"
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  >
                    <option value="TUNAI">💵 Tunai (Kas Warung)</option>
                    <option value="TRANSFER">🏦 Transfer Bank</option>
                    <option value="LAINNYA">Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Penerima / Nama Toko
                  </label>
                  <input
                    id="expense-recipient-input"
                    type="text"
                    placeholder="Contoh: Agen Telur Barokah"
                    value={recipient}
                    onChange={e => setRecipient(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Catatan / Keterangan Tambahan
                </label>
                <input
                  id="expense-notes-input"
                  type="text"
                  placeholder="Contoh: Termasuk ongkos antar Rp 5.000"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium"
                >
                  Batal
                </button>
                <button
                  id="save-expense-btn"
                  type="submit"
                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl"
                >
                  Simpan Pengeluaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
