import React, { useState, useMemo } from 'react';
import { useRegisterModal } from '../context/ModalContext';
import { useWarung } from '../context/WarungContext';
import { Product, ProductVariant } from '../types';
import { formatRupiah } from '../utils/format';
import { exportProductsToExcel } from '../utils/exportData';
import {
  Plus,
  Search,
  FileSpreadsheet,
  Edit2,
  Trash2,
  Layers,
  X,
  Package,
  AlertTriangle,
  TrendingUp,
  Archive,
  ArchiveRestore,
  FolderArchive,
  FolderTree,
  ArrowUpDown,
} from 'lucide-react';
import { CategoryManagementView } from './CategoryManagementView';

export type ProductStatusTab = 'ALL_ACTIVE' | 'AVAILABLE' | 'UNAVAILABLE' | 'ARCHIVED';
export type MenuSortBy = 'BESTSELLER' | 'LOW_STOCK' | 'NAME_ASC' | 'PRICE_ASC' | 'PRICE_DESC';

export const MenuManagementView: React.FC = () => {
  const {
    products,
    categories,
    transactions,
    addProduct,
    updateProduct,
    deleteProduct,
    updateStock,
    toggleArchiveProduct,
    storeSettings,
    addCategory,
  } = useWarung();

  const [activeSubTab, setActiveSubTab] = useState<'CATALOG' | 'CATEGORIES'>('CATALOG');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | string>('ALL');
  const [statusFilter, setStatusFilter] = useState<ProductStatusTab>('ALL_ACTIVE');
  const [sortBy, setSortBy] = useState<MenuSortBy>('BESTSELLER');

  // Inline card action confirmation (replaces native browser confirm)
  const [confirmAction, setConfirmAction] = useState<{
    productId: string;
    type: 'archive' | 'delete';
  } | null>(null);

  // Modal Product State
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Makanan');
  const [basePrice, setBasePrice] = useState<number | ''>('');
  const [baseCost, setBaseCost] = useState<number | ''>('');
  const [stock, setStock] = useState<number | ''>(50);
  const [unit, setUnit] = useState('porsi');
  const [emoji, setEmoji] = useState('🍽️');
  const [isAvailable, setIsAvailable] = useState(true);
  const [isArchived, setIsArchived] = useState(false);

  // Quick Category creation
  const [showQuickAddCat, setShowQuickAddCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatIcon, setQuickCatIcon] = useState('🍽️');
  const [quickCatError, setQuickCatError] = useState<string | null>(null);

  // Register popups for back navigation
  useRegisterModal(showModal, () => setShowModal(false), 'menu-product-modal');
  useRegisterModal(showQuickAddCat, () => setShowQuickAddCat(false), 'menu-quick-cat-modal');

  // Dynamic Variants Builder
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [newVarName, setNewVarName] = useState('');
  const [newVarPrice, setNewVarPrice] = useState<number | ''>('');
  const [newVarCost, setNewVarCost] = useState<number | ''>('');

  // Sales analytics from real transactions (weekly & today)
  const salesAnalytics = useMemo(() => {
    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();
    const todayDate = now.getDate();
    const weekAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    const weeklyQtyByProduct = new Map<string, number>();
    const todayQtyByProduct = new Map<string, { name: string; qty: number; productId: string }>();

    (transactions || []).forEach(tx => {
      if (!tx || tx.status === 'BATAL' || !tx.timestamp) return;
      const txDateObj = new Date(tx.timestamp);
      const txMs = txDateObj.getTime();
      if (Number.isNaN(txMs)) return;

      const isToday =
        txDateObj.getFullYear() === todayYear &&
        txDateObj.getMonth() === todayMonth &&
        txDateObj.getDate() === todayDate;

      (tx.items || []).forEach(item => {
        if (txMs >= weekAgoMs) {
          weeklyQtyByProduct.set(
            item.productId,
            (weeklyQtyByProduct.get(item.productId) || 0) + item.quantity
          );
        }
        if (isToday) {
          const existing = todayQtyByProduct.get(item.productId);
          todayQtyByProduct.set(item.productId, {
            productId: item.productId,
            name: item.productName,
            qty: (existing?.qty || 0) + item.quantity,
          });
        }
      });
    });

    let todayChampion: { name: string; qty: number; unit: string } | null = null;
    todayQtyByProduct.forEach(entry => {
      if (!todayChampion || entry.qty > todayChampion.qty) {
        const prod = products.find(p => p.id === entry.productId);
        todayChampion = {
          name: entry.name,
          qty: entry.qty,
          unit: prod?.unit || 'porsi',
        };
      }
    });

    return { weeklyQtyByProduct, todayChampion };
  }, [transactions, products]);

  // Operational metrics & tab counts
  const activeProducts = useMemo(() => products.filter(p => !p.isArchived), [products]);
  const availableProducts = useMemo(
    () => products.filter(p => !p.isArchived && p.isAvailable),
    [products]
  );
  const unavailableProducts = useMemo(
    () => products.filter(p => !p.isArchived && !p.isAvailable),
    [products]
  );
  const archivedProducts = useMemo(() => products.filter(p => p.isArchived), [products]);

  const lowStockProducts = useMemo(
    () => activeProducts.filter(p => p.stock <= 5 || !p.isAvailable),
    [activeProducts]
  );

  const variantProductsCount = useMemo(
    () => activeProducts.filter(p => p.variants && p.variants.length > 0).length,
    [activeProducts]
  );

  const avgMarginPercent = useMemo(() => {
    if (activeProducts.length === 0) return 0;
    const totalPct = activeProducts.reduce((sum, p) => {
      if (p.basePrice <= 0) return sum;
      return sum + ((p.basePrice - p.baseCost) / p.basePrice) * 100;
    }, 0);
    return Math.round(totalPct / activeProducts.length);
  }, [activeProducts]);

  const topCategoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    activeProducts.forEach(p => {
      counts.set(p.category, (counts.get(p.category) || 0) + 1);
    });
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2);
    if (sorted.length === 0) return 'Belum ada menu aktif';
    return sorted.map(([cat, count]) => `${cat} ${count}`).join(' · ');
  }, [activeProducts]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    const baseList = statusFilter === 'ARCHIVED' ? archivedProducts : activeProducts;
    baseList.forEach(p => {
      map.set(p.category, (map.get(p.category) || 0) + 1);
    });
    return map;
  }, [activeProducts, archivedProducts, statusFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter(p => {
      if (statusFilter === 'ALL_ACTIVE' && p.isArchived) return false;
      if (statusFilter === 'AVAILABLE' && (p.isArchived || !p.isAvailable)) return false;
      if (statusFilter === 'UNAVAILABLE' && (p.isArchived || p.isAvailable)) return false;
      if (statusFilter === 'ARCHIVED' && !p.isArchived) return false;

      const matchCat = selectedCategory === 'ALL' || p.category === selectedCategory;
      if (!matchCat) return false;

      if (!q) return true;
      const matchName = p.name.toLowerCase().includes(q);
      const matchCategory = p.category.toLowerCase().includes(q);
      const matchVariant = (p.variants || []).some(v => v.name.toLowerCase().includes(q));
      return matchName || matchCategory || matchVariant;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'BESTSELLER') {
        const qa = salesAnalytics.weeklyQtyByProduct.get(a.id) || 0;
        const qb = salesAnalytics.weeklyQtyByProduct.get(b.id) || 0;
        if (qb !== qa) return qb - qa;
        return a.name.localeCompare(b.name, 'id');
      }
      if (sortBy === 'LOW_STOCK') {
        if (a.stock !== b.stock) return a.stock - b.stock;
        return a.name.localeCompare(b.name, 'id');
      }
      if (sortBy === 'NAME_ASC') {
        return a.name.localeCompare(b.name, 'id');
      }
      if (sortBy === 'PRICE_ASC') {
        return a.basePrice - b.basePrice;
      }
      return b.basePrice - a.basePrice;
    });
  }, [products, searchQuery, selectedCategory, statusFilter, sortBy, salesAnalytics]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setCategory(categories[0]?.name || 'Makanan');
    setBasePrice('');
    setBaseCost('');
    setStock(50);
    setUnit('porsi');
    setEmoji('🍽️');
    setIsAvailable(true);
    setIsArchived(false);
    setVariants([]);
    setShowModal(true);
  };

  const handleCreateQuickCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setQuickCatError(null);
    const trimmed = quickCatName.trim();
    if (!trimmed) {
      setQuickCatError('Nama kategori wajib diisi.');
      return;
    }
    const res = addCategory({
      name: trimmed,
      icon: quickCatIcon,
      color: 'amber',
    });
    if (!res.success) {
      setQuickCatError(res.message || 'Gagal membuat kategori.');
      return;
    }
    if (res.category) {
      setCategory(res.category.name);
      if (!showModal) {
        setSelectedCategory(res.category.name);
      }
    }
    setShowQuickAddCat(false);
    setQuickCatName('');
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setCategory(p.category);
    setBasePrice(p.basePrice);
    setBaseCost(p.baseCost);
    setStock(p.stock);
    setUnit(p.unit);
    setEmoji(p.emoji || '🍽️');
    setIsAvailable(p.isAvailable);
    setIsArchived(!!p.isArchived);
    setVariants(p.variants || []);
    setShowModal(true);
  };

  const handleAddVariant = () => {
    if (!newVarName.trim()) return;
    const newVariant: ProductVariant = {
      id: 'var-' + Date.now(),
      name: newVarName.trim(),
      priceAdjustment: Number(newVarPrice) || 0,
      costAdjustment: Number(newVarCost) || 0,
    };
    setVariants([...variants, newVariant]);
    setNewVarName('');
    setNewVarPrice('');
    setNewVarCost('');
  };

  const handleRemoveVariant = (id: string) => {
    setVariants(variants.filter(v => v.id !== id));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || basePrice === '' || baseCost === '') return;

    const productPayload = {
      name: name.trim(),
      category,
      basePrice: Number(basePrice),
      baseCost: Number(baseCost),
      stock: Number(stock) || 0,
      unit,
      emoji: emoji || '🍽️',
      isAvailable: isArchived ? false : isAvailable,
      isArchived,
      variants,
    };

    if (editingId) {
      updateProduct(editingId, productPayload);
    } else {
      addProduct(productPayload);
    }

    setShowModal(false);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
      {activeSubTab === 'CATEGORIES' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 bg-white rounded-xl p-3.5 shadow-[0_1px_8px_rgba(0,0,0,0.04)] border border-[#c4c5d7]/30">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#eaedff] text-[#0037b0] flex items-center justify-center">
                <FolderTree size={18} />
              </div>
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-[#131b2e]">
                  Kelola Kategori Menu &amp; Barang
                </h2>
                <p className="text-[11px] text-[#434655]">
                  Atur ikon, urutan, dan pengelompokan menu yang tampil di kasir.
                </p>
              </div>
            </div>

            <button
              id="btn-subtab-catalog"
              type="button"
              onClick={() => setActiveSubTab('CATALOG')}
              className="px-3.5 py-2 bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Package size={15} />
              <span>Kembali ke Daftar Menu ({products.length})</span>
            </button>
          </div>

          <CategoryManagementView onBackToMenu={() => setActiveSubTab('CATALOG')} />
        </div>
      ) : (
        <>
          {/* Top Command Bar (Search, Sort & Primary Actions) */}
          <div className="bg-white rounded-xl p-4 shadow-[0_1px_8px_rgba(0,0,0,0.04)] border border-[#c4c5d7]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-3">
              {/* Search */}
              <div className="relative flex-1 min-w-0">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#434655]"
                  size={17}
                />
                <input
                  id="menu-search-input"
                  type="text"
                  placeholder="Cari menu, kategori, atau varian..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 h-11 bg-[#f2f3ff] border border-[#c4c5d7]/40 rounded-lg text-sm text-[#131b2e] placeholder:text-[#747686] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]/30 focus:border-[#1d4ed8]"
                />
              </div>

              {/* Sort Dropdown */}
              <div className="relative w-full sm:w-56 shrink-0">
                <ArrowUpDown
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#434655] pointer-events-none"
                  size={15}
                />
                <select
                  id="menu-sort-select"
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as MenuSortBy)}
                  className="w-full pl-9 pr-3 h-11 bg-[#f2f3ff] border border-[#c4c5d7]/40 rounded-lg text-xs font-semibold text-[#131b2e] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]/30 cursor-pointer"
                >
                  <option value="BESTSELLER">Urutan: Terlaris Mingguan</option>
                  <option value="LOW_STOCK">Urutan: Stok Terendah</option>
                  <option value="NAME_ASC">Urutan: Alfabet (A-Z)</option>
                  <option value="PRICE_ASC">Urutan: Harga Termurah</option>
                  <option value="PRICE_DESC">Urutan: Harga Tertinggi</option>
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                id="export-menu-excel-btn"
                type="button"
                onClick={() => exportProductsToExcel(filteredProducts, storeSettings)}
                className="h-11 px-3.5 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                title="Ekspor Daftar Menu ke Excel"
              >
                <FileSpreadsheet size={16} className="text-[#004f35]" />
                <span className="hidden sm:inline">Ekspor</span>
              </button>

              <button
                id="btn-switch-to-categories"
                type="button"
                onClick={() => setActiveSubTab('CATEGORIES')}
                className="h-11 px-3.5 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <FolderTree size={16} className="text-[#0037b0]" />
                <span>Kelola Kategori ({categories.length})</span>
              </button>

              <button
                id="open-add-product-modal-btn"
                type="button"
                onClick={openAddModal}
                className="h-11 px-4 bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <Plus size={17} />
                <span>Tambah Menu</span>
              </button>
            </div>
          </div>

          {/* 4 Operational Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Total Menu Aktif */}
            <div className="bg-white rounded-xl p-4 shadow-[0_1px_8px_rgba(0,0,0,0.04)] border border-[#c4c5d7]/30 flex flex-col justify-between gap-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[#434655] block">Total Menu Aktif</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-display text-2xl font-bold text-[#131b2e] tabular-nums">
                      {activeProducts.length}
                    </span>
                    <span className="text-xs font-medium text-[#004f35]">
                      {availableProducts.length} Tersedia
                    </span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#eaedff] text-[#0037b0] flex items-center justify-center shrink-0">
                  <Package size={19} />
                </div>
              </div>
              <span className="text-[11px] text-[#434655] truncate">{topCategoryBreakdown}</span>
            </div>

            {/* KPI 2: Perlu Restok */}
            <div className="bg-white rounded-xl p-4 shadow-[0_1px_8px_rgba(0,0,0,0.04)] border border-[#c4c5d7]/30 flex flex-col justify-between gap-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[#434655] block">Perlu Restok</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span
                      className={`font-display text-2xl font-bold tabular-nums ${
                        lowStockProducts.length > 0 ? 'text-[#ba1a1a]' : 'text-[#004f35]'
                      }`}
                    >
                      {lowStockProducts.length}
                    </span>
                    <span className="text-xs text-[#434655]">Stok ≤ 5 / Habis</span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#ffdad6] text-[#93000a] flex items-center justify-center shrink-0">
                  <AlertTriangle size={19} />
                </div>
              </div>
              <span className="text-[11px] text-[#ba1a1a] truncate">
                {lowStockProducts.length > 0
                  ? lowStockProducts
                      .slice(0, 2)
                      .map(p => p.name)
                      .join(', ')
                  : 'Semua stok dalam batas aman'}
              </span>
            </div>

            {/* KPI 3: Menu Bervarian */}
            <div className="bg-white rounded-xl p-4 shadow-[0_1px_8px_rgba(0,0,0,0.04)] border border-[#c4c5d7]/30 flex flex-col justify-between gap-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[#434655] block">Menu Bervarian</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-display text-2xl font-bold text-[#131b2e] tabular-nums">
                      {variantProductsCount}
                    </span>
                    <span className="text-xs text-[#434655]">Opsi Tambahan</span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#ffddb8] text-[#855300] flex items-center justify-center shrink-0">
                  <Layers size={19} />
                </div>
              </div>
              <span className="text-[11px] text-[#434655]">
                Rata-rata margin laba{' '}
                <b className="text-[#004f35] tabular-nums">{avgMarginPercent}%</b>
              </span>
            </div>

            {/* KPI 4: Juara Penjualan Hari Ini */}
            <div className="bg-white rounded-xl p-4 shadow-[0_1px_8px_rgba(0,0,0,0.04)] border border-[#c4c5d7]/30 flex flex-col justify-between gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-medium text-[#434655] block">
                    Juara Penjualan Hari Ini
                  </span>
                  <div className="mt-1">
                    <span className="font-display text-lg font-bold text-[#004f35] truncate block">
                      {salesAnalytics.todayChampion
                        ? salesAnalytics.todayChampion.name
                        : 'Belum Ada Transaksi'}
                    </span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-[#006a48]/15 text-[#004f35] flex items-center justify-center shrink-0">
                  <TrendingUp size={19} />
                </div>
              </div>
              <span className="text-[11px] text-[#434655] truncate">
                {salesAnalytics.todayChampion
                  ? `Terjual ${salesAnalytics.todayChampion.qty} ${salesAnalytics.todayChampion.unit} hari ini`
                  : 'Menunggu transaksi pertama hari ini'}
              </span>
            </div>
          </div>

          {/* Category Pills + Status Tabs */}
          <div className="space-y-2.5">
            {/* Category Filter Pills Row */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition shrink-0 cursor-pointer ${
                  selectedCategory === 'ALL'
                    ? 'bg-[#1d4ed8] text-white shadow-xs'
                    : 'bg-[#f2f3ff] hover:bg-[#e2e7ff] text-[#131b2e]'
                }`}
              >
                <span>Semua</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                    selectedCategory === 'ALL'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#eaedff] text-[#434655]'
                  }`}
                >
                  {statusFilter === 'ARCHIVED' ? archivedProducts.length : activeProducts.length}
                </span>
              </button>

              {categories.map(cat => {
                const count = categoryCounts.get(cat.name) || 0;
                const isSelected = selectedCategory === cat.name;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#1d4ed8] text-white shadow-xs'
                        : 'bg-[#f2f3ff] hover:bg-[#e2e7ff] text-[#131b2e]'
                    }`}
                  >
                    <span>{cat.icon || '🏷️'}</span>
                    <span>{cat.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-[#eaedff] text-[#434655]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setQuickCatName('');
                  setQuickCatError(null);
                  setShowQuickAddCat(true);
                }}
                className="px-3.5 py-2 rounded-full bg-white border border-dashed border-[#c4c5d7] text-[#0037b0] hover:bg-[#eaedff] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition cursor-pointer"
              >
                <Plus size={14} />
                <span>Kategori Baru</span>
              </button>
            </div>

            {/* Compact Status Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setStatusFilter('ALL_ACTIVE')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                  statusFilter === 'ALL_ACTIVE'
                    ? 'bg-[#0037b0] text-white shadow-2xs'
                    : 'bg-white text-[#434655] hover:bg-[#eaedff] border border-[#c4c5d7]/40'
                }`}
              >
                <span>Semua Menu Aktif</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    statusFilter === 'ALL_ACTIVE'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#f2f3ff] text-[#131b2e]'
                  }`}
                >
                  {activeProducts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('AVAILABLE')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                  statusFilter === 'AVAILABLE'
                    ? 'bg-[#006a48] text-white shadow-2xs'
                    : 'bg-white text-[#434655] hover:bg-[#eaedff] border border-[#c4c5d7]/40'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#4edea3]" />
                <span>Tersedia di Kasir</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    statusFilter === 'AVAILABLE'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#006a48]/15 text-[#004f35]'
                  }`}
                >
                  {availableProducts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('UNAVAILABLE')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                  statusFilter === 'UNAVAILABLE'
                    ? 'bg-[#855300] text-white shadow-2xs'
                    : 'bg-white text-[#434655] hover:bg-[#eaedff] border border-[#c4c5d7]/40'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#fea619]" />
                <span>Habis / Kosong</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    statusFilter === 'UNAVAILABLE'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#ffddb8] text-[#2a1700]'
                  }`}
                >
                  {unavailableProducts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('ARCHIVED')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                  statusFilter === 'ARCHIVED'
                    ? 'bg-[#1d4ed8] text-white shadow-2xs'
                    : 'bg-white text-[#0037b0] hover:bg-[#eaedff] border border-[#c4c5d7]/40'
                }`}
              >
                <FolderArchive size={13} />
                <span>Diarsipkan</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    statusFilter === 'ARCHIVED'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#dce1ff] text-[#0037b0]'
                  }`}
                >
                  {archivedProducts.length}
                </span>
              </button>
            </div>
          </div>

          {/* Products Grid & Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map(product => {
              const estimatedMargin = product.basePrice - product.baseCost;
              const marginPercent =
                product.basePrice > 0 ? (estimatedMargin / product.basePrice) * 100 : 0;
              const isProdArchived = !!product.isArchived;
              const isLowStock = !isProdArchived && product.stock <= 5;
              const weeklySold = salesAnalytics.weeklyQtyByProduct.get(product.id) || 0;
              const isConfirmingThis = confirmAction?.productId === product.id;

              return (
                <div
                  key={product.id}
                  className={`rounded-xl border p-4 shadow-[0_1px_8px_rgba(0,0,0,0.03)] flex flex-col justify-between transition ${
                    isProdArchived
                      ? 'bg-[#f2f3ff]/80 border-dashed border-[#c4c5d7] opacity-90'
                      : product.isAvailable
                      ? 'bg-white border-[#c4c5d7]/35 hover:border-[#1d4ed8]/30'
                      : 'bg-white border-[#ffb95f] ring-1 ring-[#ffddb8]'
                  }`}
                >
                  <div>
                    {/* Top badges & Emoji Banner */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 ${
                            isProdArchived
                              ? 'bg-[#eaedff] text-[#434655]'
                              : 'bg-[#ffddb8]/70 text-[#2a1700]'
                          }`}
                        >
                          {product.emoji || '🍽️'}
                        </div>
                        <div className="min-w-0">
                          <h4
                            className={`font-display font-bold text-sm leading-snug truncate ${
                              isProdArchived ? 'text-[#434655] line-through' : 'text-[#131b2e]'
                            }`}
                          >
                            {product.name}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[11px] font-semibold text-[#434655] uppercase tracking-wide">
                              {product.category}
                            </span>
                            {weeklySold > 0 && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#eaedff] text-[#0037b0] tabular-nums">
                                {weeklySold}x / 7hr
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isProdArchived ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 bg-[#dce1ff] text-[#0037b0] flex items-center gap-1">
                          <FolderArchive size={11} />
                          Diarsipkan
                        </span>
                      ) : product.isAvailable ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 bg-[#006a48]/15 text-[#004f35]">
                          Tersedia
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 bg-[#ffdad6] text-[#93000a]">
                          Habis
                        </span>
                      )}
                    </div>

                    {/* Pricing & HPP details */}
                    <div className="grid grid-cols-2 gap-2 my-3 p-3 rounded-xl bg-[#f2f3ff] border border-[#c4c5d7]/25 text-xs">
                      <div>
                        <span className="text-[10px] text-[#434655] font-semibold uppercase tracking-wide block">
                          Harga Jual
                        </span>
                        <span className="font-bold text-[#131b2e] tabular-nums text-sm">
                          {formatRupiah(product.basePrice)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#434655] font-semibold uppercase tracking-wide block">
                          HPP (Modal)
                        </span>
                        <span className="font-semibold text-[#434655] tabular-nums text-sm">
                          {formatRupiah(product.baseCost)}
                        </span>
                      </div>
                      <div className="col-span-2 pt-1.5 border-t border-[#c4c5d7]/35 flex justify-between items-center text-[11px]">
                        <span className="text-[#434655]">Estimasi Laba / {product.unit}:</span>
                        <span className="font-bold text-[#004f35] tabular-nums">
                          {formatRupiah(estimatedMargin)} ({marginPercent.toFixed(0)}%)
                        </span>
                      </div>
                    </div>

                    {/* Stock Controls */}
                    <div className="flex items-center justify-between text-xs text-[#434655] mb-3">
                      <span className="flex items-center gap-1.5">
                        <span>Stok:</span>
                        <b
                          className={`tabular-nums ${
                            isLowStock ? 'text-[#ba1a1a]' : 'text-[#131b2e]'
                          }`}
                        >
                          {product.stock} {product.unit}
                        </b>
                        {isLowStock && (
                          <span className="px-1.5 py-0.5 rounded bg-[#ffdad6] text-[#93000a] text-[10px] font-bold">
                            Menipis
                          </span>
                        )}
                      </span>
                      {!isProdArchived && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateStock(product.id, Math.max(0, product.stock - 5))}
                            className="px-2.5 py-1 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] rounded-lg text-[11px] font-bold transition cursor-pointer"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStock(product.id, product.stock + 10)}
                            className="px-2.5 py-1 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] rounded-lg text-[11px] font-bold transition cursor-pointer"
                          >
                            +10
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Variants List Pill */}
                    {product.variants && product.variants.length > 0 && (
                      <div className="space-y-1.5 mb-3 pt-2.5 border-t border-[#c4c5d7]/25">
                        <span className="text-[10px] font-bold text-[#434655] uppercase tracking-wider flex items-center gap-1">
                          <Layers size={11} className="text-[#0037b0]" /> {product.variants.length}{' '}
                          Varian Tambahan Harga:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {product.variants.map(v => (
                            <span
                              key={v.id}
                              className="bg-[#dce1ff]/70 text-[#0037b0] text-[10px] font-semibold px-2 py-0.5 rounded-full"
                            >
                              {v.name} (+{formatRupiah(v.priceAdjustment)})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Inline confirmation bar or normal Card Actions */}
                  {isConfirmingThis && confirmAction ? (
                    <div className="pt-2.5 border-t border-[#c4c5d7]/30 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#93000a]">
                        {confirmAction.type === 'delete'
                          ? 'Hapus permanen menu ini?'
                          : 'Sembunyikan dari kasir?'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] text-[11px] font-semibold cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmAction.type === 'delete') {
                              deleteProduct(product.id);
                            } else {
                              toggleArchiveProduct(product.id);
                            }
                            setConfirmAction(null);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer ${
                            confirmAction.type === 'delete'
                              ? 'bg-[#ba1a1a] hover:bg-[#93000a]'
                              : 'bg-[#0037b0] hover:bg-[#1d4ed8]'
                          }`}
                        >
                          Ya, Lanjut
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2.5 border-t border-[#c4c5d7]/30 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          id={`edit-prod-${product.id}`}
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="px-3 py-1.5 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                        >
                          <Edit2 size={13} /> Edit
                        </button>

                        {isProdArchived ? (
                          <button
                            id={`unarchive-prod-${product.id}`}
                            type="button"
                            onClick={() => toggleArchiveProduct(product.id)}
                            className="px-2.5 py-1.5 bg-[#dce1ff] hover:bg-[#b7c4ff]/50 text-[#0037b0] rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                            title="Pulihkan dan aktifkan kembali menu ini"
                          >
                            <ArchiveRestore size={13} />
                            <span>Buka Arsip</span>
                          </button>
                        ) : (
                          <button
                            id={`archive-prod-${product.id}`}
                            type="button"
                            onClick={() =>
                              setConfirmAction({ productId: product.id, type: 'archive' })
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
                              !product.isAvailable
                                ? 'bg-[#ffddb8]/80 hover:bg-[#ffddb8] text-[#2a1700]'
                                : 'bg-[#f2f3ff] hover:bg-[#e2e7ff] text-[#434655]'
                            }`}
                            title="Arsipkan menu (sembunyikan dari kasir)"
                          >
                            <Archive size={13} />
                            <span>Arsipkan</span>
                          </button>
                        )}
                      </div>

                      <button
                        id={`delete-prod-${product.id}`}
                        type="button"
                        onClick={() => setConfirmAction({ productId: product.id, type: 'delete' })}
                        className="p-1.5 text-[#747686] hover:text-[#ba1a1a] rounded-lg hover:bg-[#ffdad6] transition cursor-pointer"
                        title="Hapus Produk Permanen"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {filteredProducts.length === 0 && (
            <div className="bg-white rounded-xl p-10 text-center border border-[#c4c5d7]/35 space-y-3 shadow-[0_1px_8px_rgba(0,0,0,0.03)]">
              <FolderArchive size={36} className="text-[#747686] mx-auto" />
              <p className="text-sm font-semibold text-[#131b2e]">
                {statusFilter === 'ARCHIVED'
                  ? 'Tidak ada menu yang sedang diarsipkan.'
                  : 'Tidak ada produk yang sesuai dengan filter atau pencarian.'}
              </p>
              <p className="text-xs text-[#434655]">
                {statusFilter === 'ARCHIVED'
                  ? 'Menu yang tidak tersedia atau sudah tidak dijual dapat diarsipkan agar tidak memenuhi kasir.'
                  : 'Coba ubah kata kunci pencarian atau pilih kategori lain di atas.'}
              </p>
            </div>
          )}

          {/* Add / Edit Product Modal */}
          {showModal && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#131b2e]/50 backdrop-blur-xs p-4 overflow-y-auto cursor-pointer"
              onClick={() => setShowModal(false)}
            >
              <div
                className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden border border-[#c4c5d7]/40 max-h-[90vh] flex flex-col cursor-default"
                onClick={e => e.stopPropagation()}
              >
                <div className="p-4 bg-[#0037b0] text-white flex justify-between items-center shrink-0">
                  <h3 className="font-display font-bold text-sm">
                    {editingId ? 'Edit Menu & Produk' : 'Tambah Menu / Produk Baru'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="text-white/80 hover:text-white cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form
                  onSubmit={handleFormSubmit}
                  className="p-5 space-y-4 overflow-y-auto flex-1 text-xs"
                >
                  {/* Product Basic Info */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block font-semibold text-[#131b2e] mb-1">
                        Nama Produk / Menu *
                      </label>
                      <input
                        id="product-name-input"
                        type="text"
                        required
                        placeholder="Contoh: Nasi Goreng Spesial"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        className="w-full px-3 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8] text-[#131b2e] font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#131b2e] mb-1">Icon Emoji</label>
                      <input
                        type="text"
                        maxLength={3}
                        value={emoji}
                        onChange={e => setEmoji(e.target.value)}
                        className="w-full px-3 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-center text-lg focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block font-semibold text-[#131b2e]">Kategori *</label>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickCatName('');
                            setQuickCatError(null);
                            setShowQuickAddCat(true);
                          }}
                          className="text-[11px] font-bold text-[#0037b0] hover:text-[#1d4ed8] flex items-center gap-0.5 cursor-pointer"
                        >
                          <Plus size={12} />
                          <span>Kategori Baru</span>
                        </button>
                      </div>
                      <select
                        id="product-category-select"
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-[#131b2e] font-medium focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                      >
                        {categories.map(cat => (
                          <option key={cat.id} value={cat.name}>
                            {cat.icon || '🏷️'} {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#131b2e] mb-1">Satuan</label>
                      <input
                        type="text"
                        placeholder="porsi, pcs, gelas, kg, bungkus"
                        value={unit}
                        onChange={e => setUnit(e.target.value)}
                        className="w-full px-3 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-[#131b2e] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                      />
                    </div>
                  </div>

                  {/* Price & Cost */}
                  <div className="grid grid-cols-2 gap-3 p-3 bg-[#f2f3ff] rounded-xl border border-[#c4c5d7]/35">
                    <div>
                      <label className="block font-semibold text-[#131b2e] mb-1">
                        Harga Jual Dasar (Rp) *
                      </label>
                      <input
                        id="product-price-input"
                        type="number"
                        required
                        min="0"
                        step="500"
                        placeholder="15000"
                        value={basePrice}
                        onChange={e => setBasePrice(Number(e.target.value) || '')}
                        className="w-full px-3 py-2 bg-white border border-[#c4c5d7]/50 rounded-xl tabular-nums font-bold text-[#0037b0] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#131b2e] mb-1">
                        HPP Modal Dasar (Rp) *
                      </label>
                      <input
                        id="product-cost-input"
                        type="number"
                        required
                        min="0"
                        step="500"
                        placeholder="8000"
                        value={baseCost}
                        onChange={e => setBaseCost(Number(e.target.value) || '')}
                        className="w-full px-3 py-2 bg-white border border-[#c4c5d7]/50 rounded-xl tabular-nums font-bold text-[#434655] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                      />
                    </div>
                  </div>

                  {/* Stock, Availability and Archive Status */}
                  <div className="p-3 bg-[#f2f3ff] rounded-xl border border-[#c4c5d7]/35 space-y-3">
                    <div className="grid grid-cols-2 gap-3 items-center">
                      <div>
                        <label className="block font-semibold text-[#131b2e] mb-1">Stok Awal</label>
                        <input
                          type="number"
                          min="0"
                          value={stock}
                          onChange={e => setStock(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 bg-white border border-[#c4c5d7]/50 rounded-xl tabular-nums text-[#131b2e] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                        />
                      </div>

                      <div className="pt-4 flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="is-avail-check"
                          checked={isAvailable}
                          disabled={isArchived}
                          onChange={e => setIsAvailable(e.target.checked)}
                          className="w-4 h-4 accent-[#1d4ed8] rounded"
                        />
                        <label
                          htmlFor="is-avail-check"
                          className={`font-semibold ${
                            isArchived ? 'text-[#747686] line-through' : 'text-[#131b2e]'
                          }`}
                        >
                          Status Menu Tersedia
                        </label>
                      </div>
                    </div>

                    {/* Archive Toggle in Modal */}
                    <div className="pt-2 border-t border-[#c4c5d7]/35 flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        id="is-archived-check"
                        checked={isArchived}
                        onChange={e => {
                          setIsArchived(e.target.checked);
                          if (e.target.checked) {
                            setIsAvailable(false);
                          }
                        }}
                        className="w-4 h-4 accent-[#0037b0] rounded mt-0.5"
                      />
                      <div>
                        <label
                          htmlFor="is-archived-check"
                          className="font-semibold text-[#0037b0] flex items-center gap-1 cursor-pointer"
                        >
                          <FolderArchive size={13} />
                          <span>Arsipkan Menu Ini (Sembunyikan dari Layar Kasir)</span>
                        </label>
                        <p className="text-[10px] text-[#434655] mt-0.5">
                          Gunakan ini untuk menu yang sudah tidak dijual / musiman agar tidak
                          memenuhi daftar kasir, tanpa menghapus riwayat transaksi lama.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic Variants Builder */}
                  <div className="p-3.5 bg-[#eaedff]/60 rounded-xl border border-[#b7c4ff]/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[#001551] flex items-center gap-1.5">
                        <Layers size={14} className="text-[#0037b0]" />
                        Manajemen Varian &amp; Opsi Tambahan Harga
                      </span>
                      <span className="text-[10px] text-[#0037b0] font-semibold">
                        {variants.length} Varian Dibuat
                      </span>
                    </div>

                    {/* Add Variant Form */}
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-5">
                        <input
                          type="text"
                          placeholder="Nama Varian (misal: Telur Ceplok)"
                          value={newVarName}
                          onChange={e => setNewVarName(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-[#c4c5d7]/50 rounded-lg text-xs text-[#131b2e]"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          placeholder="+Harga (Rp)"
                          value={newVarPrice}
                          onChange={e => setNewVarPrice(Number(e.target.value) || '')}
                          className="w-full px-2 py-1.5 bg-white border border-[#c4c5d7]/50 rounded-lg text-xs tabular-nums"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          placeholder="+Modal (Rp)"
                          value={newVarCost}
                          onChange={e => setNewVarCost(Number(e.target.value) || '')}
                          className="w-full px-2 py-1.5 bg-white border border-[#c4c5d7]/50 rounded-lg text-xs tabular-nums"
                        />
                      </div>
                      <div className="col-span-1">
                        <button
                          type="button"
                          onClick={handleAddVariant}
                          className="w-full h-full bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-lg flex items-center justify-center font-bold cursor-pointer"
                          title="Tambah Varian"
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                    </div>

                    {/* Existing variants list */}
                    {variants.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[#b7c4ff]/40">
                        {variants.map(v => (
                          <div
                            key={v.id}
                            className="flex items-center justify-between p-2 bg-white rounded-lg border border-[#c4c5d7]/35"
                          >
                            <span className="font-semibold text-[#131b2e]">{v.name}</span>
                            <div className="flex items-center gap-3">
                              <span className="tabular-nums font-semibold text-[#004f35]">
                                +{formatRupiah(v.priceAdjustment)}
                              </span>
                              <span className="tabular-nums text-[#434655] text-[10px]">
                                HPP: +{formatRupiah(v.costAdjustment)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveVariant(v.id)}
                                className="text-[#747686] hover:text-[#ba1a1a] cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Modal Buttons */}
                  <div className="pt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="flex-1 px-4 py-2.5 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#131b2e] rounded-xl font-semibold transition cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      id="save-product-btn"
                      type="submit"
                      className="flex-1 px-4 py-2.5 bg-[#1d4ed8] hover:bg-[#0037b0] text-white font-semibold rounded-xl shadow-xs transition cursor-pointer"
                    >
                      {editingId ? 'Simpan Perubahan' : 'Simpan Produk Baru'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* QUICK ADD CATEGORY MODAL */}
          {showQuickAddCat && (
            <div
              className="fixed inset-0 z-60 bg-[#131b2e]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 cursor-pointer overflow-y-auto"
              onClick={() => setShowQuickAddCat(false)}
            >
              <div
                className="bg-white rounded-2xl max-w-sm w-full shadow-2xl overflow-hidden border border-[#c4c5d7]/40 cursor-default my-auto max-h-[90vh] flex flex-col"
                onClick={e => e.stopPropagation()}
              >
                <div className="p-4 bg-[#0037b0] text-white flex items-center justify-between shrink-0">
                  <h3 className="font-display font-bold text-sm flex items-center gap-1.5">
                    <span>🏷️</span>
                    <span>Tambah Kategori Baru</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowQuickAddCat(false)}
                    className="text-white/80 hover:text-white p-1 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form
                  onSubmit={handleCreateQuickCategory}
                  className="p-5 space-y-3 overflow-y-auto"
                >
                  {quickCatError && (
                    <p className="text-[11px] text-[#93000a] font-medium bg-[#ffdad6] p-2.5 rounded-lg">
                      {quickCatError}
                    </p>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#131b2e] mb-1">
                      Nama Kategori *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Misal: Minuman Dingin, Gorengan..."
                      value={quickCatName}
                      onChange={e => setQuickCatName(e.target.value)}
                      className="w-full px-3 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-xs text-[#131b2e] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#131b2e] mb-1">
                      Emoji / Icon
                    </label>
                    <div className="flex gap-2 items-center">
                      <span className="text-xl w-10 h-10 flex items-center justify-center bg-[#eaedff] rounded-lg shrink-0">
                        {quickCatIcon}
                      </span>
                      <input
                        type="text"
                        maxLength={4}
                        value={quickCatIcon}
                        onChange={e => setQuickCatIcon(e.target.value)}
                        className="w-full px-3 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-xs text-[#131b2e] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuickAddCat(false)}
                      className="px-3.5 py-2 text-xs text-[#131b2e] bg-[#eaedff] hover:bg-[#e2e7ff] font-semibold rounded-xl cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-bold bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-xl shadow-xs cursor-pointer"
                    >
                      Simpan &amp; Pilih
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
