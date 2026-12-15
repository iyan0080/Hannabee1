import React, { useState, useMemo } from 'react';
import { useRegisterModal } from '../context/ModalContext';
import { useWarung } from '../context/WarungContext';
import { Product, ProductCategory, ProductVariant, PaymentMethod, Customer, Transaction, CustomerType, DiscountType, CartItem } from '../types';
import { formatRupiah } from '../utils/format';
import { ReceiptModal } from './ReceiptModal';
import { CashCalculatorModal } from './CashCalculatorModal';
import { ItemDiscountModal } from './ItemDiscountModal';
import { RetroactiveSaleModal } from './RetroactiveSaleModal';
import { HannaBeeLogo } from './HannaBeeLogo';
import { calculateSmartCashSuggestions } from '../utils/cashSuggestions';
import { pickContactFromPhone, isContactPickerSupported } from '../utils/contactPicker';
import confetti from 'canvas-confetti';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  User,
  UserPlus,
  CreditCard,
  QrCode,
  Banknote,
  BookOpen,
  CheckCircle2,
  Percent,
  FileText,
  Layers,
  X,
  Sparkles,
  Wallet,
  AlertCircle,
  TrendingUp,
  Receipt,
  DollarSign,
  ArrowUpRight,
  Store,
  Tag,
  ShieldCheck,
  Calculator,
  Coins,
  Contact,
  Phone,
} from 'lucide-react';

export const POSView: React.FC = () => {
  const {
    products,
    categories,
    customers,
    transactions,
    cart,
    selectedCustomer,
    paymentMethod,
    cashGiven,
    discountType,
    discountInput,
    discountAmount,
    cartNotes,
    storeSettings,
    currentUser,
    addToCart,
    updateCartItemQuantity,
    setCartItemQuantity,
    setCartItemDiscount,
    removeFromCart,
    clearCart,
    setSelectedCustomer,
    setPaymentMethod,
    setCashGiven,
    setDiscountType,
    setDiscountInput,
    setDiscountAmount,
    applyResellerDiscount,
    setCartNotes,
    processCheckout,
    addCustomer,
  } = useWarung();

  // Search & Filter
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Today active transactions count for dashboard badge
  const todayTransactionsCount = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    return transactions.filter(t => t.timestamp.startsWith(todayStr) && t.status !== 'BATAL').length;
  }, [transactions]);

  // Variant Modal State
  const [variantModalProduct, setVariantModalProduct] = useState<Product | null>(null);
  const [selectedVariants, setSelectedVariants] = useState<ProductVariant[]>([]);
  const [variantNotes, setVariantNotes] = useState('');
  const [variantQuantity, setVariantQuantity] = useState(1);

  // Quick Customer Modal
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustType, setNewCustType] = useState<CustomerType>('UMUM');
  const [newCustName, setNewCustName] = useState('');
  const [newCustStoreName, setNewCustStoreName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustDiscountType, setNewCustDiscountType] = useState<DiscountType>('PERCENTAGE');
  const [newCustDiscountValue, setNewCustDiscountValue] = useState<number>(10);
  const [contactPickerStatus, setContactPickerStatus] = useState<string | null>(null);

  // Handle Pick Contact from Phone
  const handlePickPhoneContact = async () => {
    setContactPickerStatus(null);
    const res = await pickContactFromPhone();
    if (res.success) {
      if (res.phone) {
        setNewCustPhone(res.phone);
      }
      if (res.name && !newCustName.trim()) {
        setNewCustName(res.name);
      }
    } else if (res.message) {
      setContactPickerStatus(res.message);
      setTimeout(() => setContactPickerStatus(null), 6000);
    }
  };

  // Completed Receipt Modal State
  const [completedTransaction, setCompletedTransaction] = useState<Transaction | null>(null);

  // Cash Calculator Modal State
  const [showCashCalcModal, setShowCashCalcModal] = useState(false);

  // Item Discount Modal State
  const [discountModalItem, setDiscountModalItem] = useState<CartItem | null>(null);

  // Retroactive Sale Modal State
  const [showRetroactiveModal, setShowRetroactiveModal] = useState<boolean>(false);

  // Register popups for back navigation
  useRegisterModal(Boolean(variantModalProduct), () => setVariantModalProduct(null), 'pos-variant-modal');
  useRegisterModal(showAddCustomerModal, () => setShowAddCustomerModal(false), 'pos-add-customer-modal');

  // Filtered Products (Exclude archived products)
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      if (p.isArchived) return false;
      const matchCategory = selectedCategory === 'Semua' || p.category === selectedCategory;
      const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.barcode && p.barcode.includes(searchQuery));
      return matchCategory && matchSearch && p.isAvailable;
    });
  }, [products, selectedCategory, searchQuery]);

  // Cart Calculations
  const cartItemQuantityMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
    }
    return map;
  }, [cart]);

  const cartSubtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const taxAmount = storeSettings.enableTax ? (cartSubtotal * storeSettings.taxRate) / 100 : 0;
  const cartFinalTotal = Math.max(0, cartSubtotal - discountAmount + taxAmount);
  const changeAmount = (paymentMethod === 'TUNAI' && cashGiven > cartFinalTotal) ? cashGiven - cartFinalTotal : 0;

  // Handle Product Click
  const handleProductClick = (product: Product) => {
    if (product.variants && product.variants.length > 0) {
      setVariantModalProduct(product);
      setSelectedVariants([]);
      setVariantNotes('');
      setVariantQuantity(1);
    } else {
      addToCart(product, [], 1);
    }
  };

  // Add Product with chosen variants
  const handleConfirmVariants = () => {
    if (!variantModalProduct) return;
    addToCart(variantModalProduct, selectedVariants, variantQuantity, variantNotes);
    setVariantModalProduct(null);
  };

  // Toggle Variant selection
  const toggleVariant = (variant: ProductVariant) => {
    if (selectedVariants.some(v => v.id === variant.id)) {
      setSelectedVariants(prev => prev.filter(v => v.id !== variant.id));
    } else {
      setSelectedVariants(prev => [...prev, variant]);
    }
  };

  // Smart Cash Suggestions (Indonesian customer cash habits)
  const smartCashSuggestions = useMemo(() => {
    return calculateSmartCashSuggestions(cartFinalTotal);
  }, [cartFinalTotal]);

  // Handle Fast Checkout
  const handleCheckout = (customCashAmount?: number) => {
    if (cart.length === 0) return;

    const showErr = (msg: string) => {
      setCheckoutError(msg);
      setTimeout(() => setCheckoutError(null), 5000);
    };

    const hasCustomCash = typeof customCashAmount === 'number' && !isNaN(customCashAmount);
    const finalCash = hasCustomCash ? customCashAmount : cashGiven;

    if (paymentMethod === 'KASBON' && !selectedCustomer) {
      showErr('Untuk metode KASBON (Hutang), silakan pilih data Pelanggan terlebih dahulu agar tercatat rapi.');
      return;
    }

    if (paymentMethod === 'SALDO_DEPOSIT') {
      if (!selectedCustomer) {
        showErr('Untuk metode Saldo Deposit, silakan pilih data Pelanggan terlebih dahulu.');
        return;
      }
      if (selectedCustomer.customerType === 'RESELLER') {
        showErr('Fitur Saldo Deposit hanya berlaku untuk Pelanggan Umum. Pelanggan Reseller tidak menggunakan fitur deposit.');
        return;
      }
      const custBalance = selectedCustomer.depositBalance || 0;
      if (custBalance < cartFinalTotal) {
        showErr(`Saldo deposit ${selectedCustomer.name} (${formatRupiah(custBalance)}) tidak mencukupi untuk total bayar ${formatRupiah(cartFinalTotal)}. Silakan Top-Up saldo terlebih dahulu.`);
        return;
      }
    }

    if (paymentMethod === 'TUNAI' && finalCash < cartFinalTotal) {
      showErr(`Uang tunai yang diterima (${formatRupiah(finalCash)}) kurang dari total belanja (${formatRupiah(cartFinalTotal)}).`);
      return;
    }

    setCheckoutError(null);
    if (hasCustomCash) {
      setCashGiven(customCashAmount);
    }

    const trx = processCheckout();
    if (trx) {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.7 },
      });
      setCompletedTransaction(trx);
      clearCart();
    }
  };

  const handleApplyCashFromCalc = (amount: number, andProcessCheckout?: boolean) => {
    setCashGiven(amount);
    if (andProcessCheckout) {
      handleCheckout(amount);
    }
  };

  // Handle Fast Add Customer
  const handleSaveQuickCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;

    const isReseller = newCustType === 'RESELLER';
    const created = addCustomer({
      customerType: newCustType,
      name: newCustName.trim(),
      storeName: isReseller ? newCustStoreName.trim() : undefined,
      phone: newCustPhone.trim(),
      address: newCustAddress.trim(),
      resellerDiscountType: isReseller ? newCustDiscountType : undefined,
      resellerDiscountValue: isReseller ? Number(newCustDiscountValue) || 0 : undefined,
    });

    setSelectedCustomer(created);
    setShowAddCustomerModal(false);
    setNewCustType('UMUM');
    setNewCustName('');
    setNewCustStoreName('');
    setNewCustPhone('');
    setNewCustAddress('');
    setNewCustDiscountType('PERCENTAGE');
    setNewCustDiscountValue(10);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-4">
      {/* Sleek Material Tonal Top Bar */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-[#c4c5d7]/30 p-3 sm:p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#ffddb8] border border-[#fea619]/30 text-[#855300] flex items-center justify-center shrink-0">
            <HannaBeeLogo size="xs" variant="compact" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-sm sm:text-base text-[#131b2e] truncate">
                {storeSettings.storeName || 'HannaBee POS'}
              </h3>
              <span className="text-[10px] bg-[#006a48]/10 text-[#004f35] border border-[#006a48]/25 font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#006a48]" />
                Kasir Siap
              </span>
            </div>
            <p className="text-xs text-[#434655] truncate">
              Petugas: <span className="font-semibold text-[#131b2e]">{currentUser?.name || storeSettings.cashierName || 'Kasir'}</span>
              {storeSettings.phone && <span className="hidden sm:inline text-[#747686]"> · WA: {storeSettings.phone}</span>}
            </p>
          </div>
        </div>

        {/* Quick Counters & Action Button */}
        <div className="flex items-center gap-2 sm:gap-3 self-end md:self-auto shrink-0">
          <div className="hidden sm:flex items-center gap-2.5 text-xs text-[#434655] bg-[#f2f3ff] px-3 py-1.5 rounded-xl border border-[#c4c5d7]/40 font-medium tabular-nums">
            <span><strong className="text-[#131b2e]">{products.filter(p => !p.isArchived).length}</strong> Menu</span>
            <span className="text-[#c4c5d7]">·</span>
            <span><strong className="text-[#004f35]">{todayTransactionsCount}</strong> Transaksi Hari Ini</span>
          </div>

          <button
            id="pos-open-retroactive-btn"
            type="button"
            onClick={() => setShowRetroactiveModal(true)}
            className="px-3 py-1.5 bg-[#eaedff] hover:bg-[#e2e7ff] text-[#0037b0] rounded-xl text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer"
            title="Input data penjualan kemarin yang belum tercatat"
          >
            <span>📅 Susulan Kemarin</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        
        {/* LEFT COLUMN: Products catalog & Category navigation */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col space-y-3.5">
          
          {/* Top Search Bar */}
          <div className="bg-white p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-[#c4c5d7]/30 shadow-sm flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#747686]" size={16} />
              <input
                id="pos-search-input"
                type="text"
                placeholder="Cari nama menu, varian, sembako, atau barcode..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-[#f2f3ff] border border-[#c4c5d7]/50 rounded-xl text-xs sm:text-sm text-[#131b2e] placeholder-[#747686] focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8] focus:bg-white transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#747686] hover:text-[#131b2e] p-0.5"
                  title="Hapus pencarian"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="text-xs text-[#434655] font-medium px-2 whitespace-nowrap hidden sm:block shrink-0 tabular-nums">
              {filteredProducts.length} hasil
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              id="cat-filter-semua"
              onClick={() => setSelectedCategory('Semua')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                selectedCategory === 'Semua'
                  ? 'bg-[#1d4ed8] text-white shadow-sm'
                  : 'bg-white text-[#434655] hover:bg-[#eaedff] hover:text-[#131b2e] border border-[#c4c5d7]/40'
              }`}
            >
              <span>Semua</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold tabular-nums ${selectedCategory === 'Semua' ? 'bg-white/20 text-white' : 'bg-[#f2f3ff] text-[#434655]'}`}>
                {products.filter(p => !p.isArchived).length}
              </span>
            </button>

            {categories.map(cat => {
              const count = products.filter(p => !p.isArchived && p.category === cat.name).length;
              return (
                <button
                  key={cat.id}
                  id={`cat-filter-${cat.name.replace(/\s+/g, '-').toLowerCase()}`}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                    selectedCategory === cat.name
                      ? 'bg-[#1d4ed8] text-white shadow-sm'
                      : 'bg-white text-[#434655] hover:bg-[#eaedff] hover:text-[#131b2e] border border-[#c4c5d7]/40'
                  }`}
                >
                  <span>{cat.icon || '🏷️'}</span>
                  <span>{cat.name}</span>
                  {count > 0 && (
                    <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold tabular-nums ${selectedCategory === cat.name ? 'bg-white/20 text-white' : 'bg-[#f2f3ff] text-[#434655]'}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Products Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredProducts.map(product => {
              const hasVariants = product.variants && product.variants.length > 0;
              const isLowStock = product.stock <= 5;
              const inCartQty = cartItemQuantityMap.get(product.id) || 0;

              return (
                <button
                  key={product.id}
                  id={`product-card-${product.id}`}
                  onClick={() => handleProductClick(product)}
                  className={`p-3.5 rounded-2xl border transition-all text-left flex flex-col justify-between group relative overflow-hidden active:scale-95 cursor-pointer ${
                    inCartQty > 0
                      ? 'bg-[#eaedff]/70 border-[#1d4ed8] shadow-sm ring-1 ring-[#1d4ed8]/30'
                      : 'bg-white border-[#c4c5d7]/40 hover:border-[#1d4ed8]/60 hover:shadow-md'
                  }`}
                >
                  {/* Badge: Variants or In-Cart Status */}
                  <div className="absolute top-2.5 right-2.5 z-10 flex flex-col items-end gap-1">
                    {hasVariants && (
                      <span className="bg-[#0037b0] text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5 shadow-2xs">
                        <Layers size={10} />
                        {product.variants.length} Varian
                      </span>
                    )}
                    {inCartQty > 0 && !hasVariants && (
                      <span className="bg-[#1d4ed8] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs tabular-nums">
                        {inCartQty} di keranjang
                      </span>
                    )}
                  </div>
                  
                  <div>
                    <div className="flex items-center gap-3 mb-2.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#ffddb8]/60 border border-[#fea619]/30 flex items-center justify-center text-2xl shrink-0 group-hover:scale-105 transition-transform">
                        {product.emoji || '🍽️'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] text-[#747686] font-medium block truncate">
                          {product.category}
                        </span>
                        <span className={`inline-block text-[10px] px-1.5 py-0.2 rounded-md font-semibold mt-0.5 tabular-nums ${
                          isLowStock 
                            ? 'bg-[#ffddb8] text-[#684000]' 
                            : 'bg-[#f2f3ff] text-[#434655]'
                        }`}>
                          Stok: {product.stock} {product.unit}
                        </span>
                      </div>
                    </div>

                    <h4 className="font-bold text-xs sm:text-sm text-[#131b2e] line-clamp-2 leading-snug">
                      {product.name}
                    </h4>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#c4c5d7]/30 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs sm:text-sm text-[#004f35] tabular-nums">
                        {formatRupiah(product.basePrice)}
                      </span>
                    </div>
                    <div className={`flex items-center justify-center font-bold text-xs transition rounded-xl ${
                      inCartQty > 0
                        ? 'px-2 py-1 bg-[#1d4ed8] text-white shadow-2xs gap-1 tabular-nums'
                        : 'w-7 h-7 bg-[#eaedff] group-hover:bg-[#1d4ed8] text-[#0037b0] group-hover:text-white shadow-2xs'
                    }`}>
                      {inCartQty > 0 ? (
                        <>
                          <span>{inCartQty}</span>
                          <Plus size={12} />
                        </>
                      ) : (
                        <Plus size={15} />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {filteredProducts.length === 0 && (
            <div className="bg-white rounded-2xl p-10 text-center border border-[#c4c5d7]/40">
              <p className="text-sm text-[#434655]">Tidak ada menu atau produk yang sesuai pencarian.</p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Interactive Cart & Fast Checkout */}
        <div id="cart-checkout-container" className="lg:col-span-5 xl:col-span-4 flex flex-col space-y-4">
          <div className="bg-white rounded-2xl border border-[#c4c5d7]/40 shadow-sm overflow-hidden flex flex-col h-full">
            
            {/* Cart Header & Customer selector */}
            <div className="p-4 border-b border-[#c4c5d7]/30 bg-[#f2f3ff]/80">
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <HannaBeeLogo size="xs" variant="badge" className="shrink-0" />
                  <h3 className="font-display font-bold text-sm text-[#131b2e] flex items-center gap-2">
                    <span>Pesanan Kasir</span>
                    {cart.length > 0 && (
                      <span className="bg-[#1d4ed8] text-white text-xs px-2 py-0.2 rounded-full font-bold tabular-nums">
                        {cart.reduce((s, i) => s + i.quantity, 0)} item
                      </span>
                    )}
                  </h3>
                </div>
                {cart.length > 0 && (
                  <button
                    id="clear-cart-btn"
                    onClick={clearCart}
                    className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-1"
                  >
                    <Trash2 size={13} />
                    Kosongkan
                  </button>
                )}
              </div>

              {/* Customer Selector */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                  <select
                    id="cart-customer-select"
                    value={selectedCustomer?.id || ''}
                    onChange={e => {
                      const found = customers.find(c => c.id === e.target.value);
                      setSelectedCustomer(found || null);
                      if (found?.customerType === 'RESELLER' && paymentMethod === 'SALDO_DEPOSIT') {
                        setPaymentMethod('TUNAI');
                      }
                    }}
                    className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  >
                    <option value="">Pelanggan Umum (Non-Member / Walk-in)</option>
                    
                    {/* Reseller Group */}
                    {customers.filter(c => c.customerType === 'RESELLER').length > 0 && (
                      <optgroup label="⭐ Pelanggan Reseller (Mitra Usaha)">
                        {customers
                          .filter(c => c.customerType === 'RESELLER')
                          .map(c => {
                            const discText = c.resellerDiscountValue
                              ? ` [Diskon: ${c.resellerDiscountType === 'PERCENTAGE' ? `${c.resellerDiscountValue}%` : formatRupiah(c.resellerDiscountValue)}]`
                              : '';
                            const storeTxt = c.storeName ? ` (${c.storeName})` : '';
                            return (
                              <option key={c.id} value={c.id}>
                                ⭐ {c.name}{storeTxt}{discText} - {c.phone}
                              </option>
                            );
                          })}
                      </optgroup>
                    )}

                    {/* Umum Group */}
                    <optgroup label="👤 Pelanggan Umum Terdaftar">
                      {customers
                        .filter(c => c.customerType !== 'RESELLER')
                        .map(c => {
                          const depositTxt = (c.depositBalance || 0) > 0 ? ` [Saldo: ${formatRupiah(c.depositBalance)}]` : '';
                          const debtTxt = c.totalDebt > 0 ? ` (Bon: ${formatRupiah(c.totalDebt)})` : '';
                          return (
                            <option key={c.id} value={c.id}>
                              {c.name}{depositTxt}{debtTxt} - {c.phone}
                            </option>
                          );
                        })}
                    </optgroup>
                  </select>
                </div>
                <button
                  id="add-customer-pos-btn"
                  onClick={() => setShowAddCustomerModal(true)}
                  className="p-2 bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 rounded-xl transition flex items-center gap-1 text-xs font-semibold"
                  title="Tambah Pelanggan / Reseller Baru"
                >
                  <UserPlus size={16} />
                </button>
              </div>

              {selectedCustomer && (
                <div className="mt-2 space-y-1.5">
                  {/* Reseller Active Banner */}
                  {selectedCustomer.customerType === 'RESELLER' ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between bg-amber-500/10 border border-amber-300/80 rounded-xl p-2 text-xs text-amber-900">
                        <div className="flex items-center gap-1.5">
                          <Store size={14} className="text-amber-700" />
                          <div>
                            <span className="font-bold text-amber-900">Pelanggan Reseller</span>
                            {selectedCustomer.storeName && (
                              <span className="text-[11px] text-amber-800 ml-1 font-medium">({selectedCustomer.storeName})</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                            {selectedCustomer.resellerDiscountType === 'PERCENTAGE' 
                              ? `Diskon ${selectedCustomer.resellerDiscountValue || 0}%` 
                              : `Diskon ${formatRupiah(selectedCustomer.resellerDiscountValue || 0)}`}
                          </span>
                        </div>
                      </div>

                      {/* Reseller Kasbon Stats without Deposit */}
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="flex items-center justify-between bg-amber-50/60 border border-amber-200/80 rounded-lg px-2.5 py-1 text-[11px] text-amber-900">
                          <span className="font-medium">Mitra:</span>
                          <span className="font-bold text-amber-800">Khusus Reseller</span>
                        </div>
                        {selectedCustomer.totalDebt > 0 ? (
                          <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-lg px-2.5 py-1 text-[11px] text-red-900">
                            <span>Kasbon:</span>
                            <span className="font-bold text-red-700 font-mono">{formatRupiah(selectedCustomer.totalDebt)}</span>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] text-slate-600">
                            <span>Kasbon:</span>
                            <span className="font-semibold text-slate-700 font-mono">Rp 0</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* Umum Customer Saldo & Kasbon Stats */
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 text-[11px] text-emerald-900">
                        <span className="flex items-center gap-1 font-medium">
                          <Wallet size={12} className="text-emerald-600" /> Saldo:
                        </span>
                        <span className="font-bold text-emerald-700 font-mono">
                          {formatRupiah(selectedCustomer.depositBalance || 0)}
                        </span>
                      </div>
                      {selectedCustomer.totalDebt > 0 ? (
                        <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 text-[11px] text-amber-900">
                          <span>Kasbon:</span>
                          <span className="font-bold text-amber-700 font-mono">{formatRupiah(selectedCustomer.totalDebt)}</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] text-slate-600">
                          <span>Kasbon:</span>
                          <span className="font-semibold text-slate-700 font-mono">Rp 0</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Cart Items List */}
            <div className="p-3 flex-1 overflow-y-auto max-h-[300px] min-h-[160px] space-y-2 divide-y divide-slate-100">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-2">
                    🛒
                  </div>
                  <p className="text-xs font-medium">Keranjang masih kosong</p>
                  <p className="text-[11px] text-slate-400">Pilih menu di samping untuk mulai transaksi</p>
                </div>
              ) : (
                cart.map(item => {
                  const grossItemTotal = item.finalPricePerUnit * item.quantity;
                  const hasItemDiscount = (item.discountAmount || 0) > 0;

                  return (
                    <div key={item.id} className="pt-2.5 pb-2 first:pt-0 border-b border-slate-100 last:border-b-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0 pr-1">
                          <h5 className="font-semibold text-xs text-slate-900 leading-tight">{item.productName}</h5>
                          {item.selectedVariants.length > 0 && (
                            <p className="text-[11px] text-emerald-700">
                              + {item.selectedVariants.map(v => `${v.name} (${formatRupiah(v.priceAdjustment)})`).join(', ')}
                            </p>
                          )}
                          {item.notes && (
                            <p className="text-[10px] text-slate-400 italic">Catatan: {item.notes}</p>
                          )}
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-slate-500 font-mono">
                              {formatRupiah(item.finalPricePerUnit)} / unit
                            </span>
                          </div>

                          {/* Item Discount Badge or Add Discount Button */}
                          <div className="mt-1.5">
                            {hasItemDiscount ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setDiscountModalItem(item)}
                                  className="px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold flex items-center gap-1 transition shadow-2xs"
                                  title="Klik untuk ubah diskon item"
                                >
                                  <Tag size={10} className="text-emerald-600" />
                                  <span>
                                    {item.discountType === 'PERCENTAGE'
                                      ? `Diskon ${item.discountValue}%`
                                      : `Diskon ${formatRupiah(item.discountValue || 0)}`}
                                    {' '}(-{formatRupiah(item.discountAmount || 0)})
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCartItemDiscount(item.id, undefined, undefined)}
                                  className="w-4 h-4 rounded-full bg-slate-200 hover:bg-red-100 hover:text-red-600 text-slate-500 flex items-center justify-center text-[10px] transition"
                                  title="Hapus diskon item ini"
                                >
                                  <X size={10} />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDiscountModalItem(item)}
                                className="text-[10px] text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-1.5 py-0.5 rounded border border-dashed border-blue-200 flex items-center gap-1 font-medium transition active:scale-95"
                                title="Beri diskon khusus untuk item ini (% atau Rp)"
                              >
                                <Tag size={10} />
                                <span>+ Diskon Item</span>
                              </button>
                            )}
                          </div>
                        </div>
                        
                        <div className="text-right shrink-0">
                          {hasItemDiscount ? (
                            <>
                              <span className="line-through text-slate-400 text-[10px] block font-mono">
                                {formatRupiah(grossItemTotal)}
                              </span>
                              <span className="font-bold text-xs text-emerald-700 block font-mono">
                                {formatRupiah(item.subtotal)}
                              </span>
                            </>
                          ) : (
                            <span className="font-bold text-xs text-slate-900 block font-mono">
                              {formatRupiah(item.subtotal)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quantity adjust & direct typing */}
                      <div className="flex items-center justify-between pt-0.5">
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="text-[11px] text-red-500 hover:text-red-700 flex items-center gap-0.5 font-medium"
                        >
                          <Trash2 size={12} /> Hapus
                        </button>

                        <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5 border border-slate-200">
                          <button
                            type="button"
                            onClick={() => updateCartItemQuantity(item.id, -1)}
                            className="w-6 h-6 rounded bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center font-bold text-xs shadow-2xs active:scale-95 transition"
                            title="Kurangi 1"
                          >
                            <Minus size={12} />
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={e => {
                              const val = parseInt(e.target.value, 10);
                              if (!isNaN(val) && val > 0) {
                                setCartItemQuantity(item.id, val);
                              }
                            }}
                            onFocus={e => e.target.select()}
                            className="w-12 h-6 text-center font-bold text-xs text-slate-900 bg-white rounded border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                            title="Ketik jumlah pesanan langsung"
                          />
                          <button
                            type="button"
                            onClick={() => updateCartItemQuantity(item.id, 1)}
                            className="w-6 h-6 rounded bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center font-bold text-xs shadow-2xs active:scale-95 transition"
                            title="Tambah 1"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Payment & Checkout Section */}
            {cart.length > 0 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50/50 space-y-3">
                {/* Discount Controller */}
                <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                      <Tag size={13} className="text-blue-600" /> Potongan / Diskon:
                    </span>
                    <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setDiscountType('PERCENTAGE')}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition ${
                          discountType === 'PERCENTAGE'
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        % Persen
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscountType('NOMINAL')}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition ${
                          discountType === 'NOMINAL'
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Rp Nominal
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                        {discountType === 'PERCENTAGE' ? '%' : 'Rp'}
                      </div>
                      <input
                        id="cart-discount-input"
                        type="number"
                        min="0"
                        max={discountType === 'PERCENTAGE' ? 100 : cartSubtotal}
                        step={discountType === 'PERCENTAGE' ? '1' : '1000'}
                        value={discountInput || ''}
                        placeholder="0"
                        onChange={e => setDiscountInput(Number(e.target.value) || 0)}
                        className="w-full pl-8 pr-3 py-1 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    {discountAmount > 0 && (
                      <div className="text-right whitespace-nowrap">
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200">
                          -{formatRupiah(discountAmount)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Preset quick buttons */}
                  <div className="flex items-center gap-1 overflow-x-auto pt-0.5 pb-0.5">
                    {discountType === 'PERCENTAGE' ? (
                      <>
                        {[5, 10, 15, 20, 25].map(pct => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setDiscountInput(pct)}
                            className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border transition ${
                              discountInput === pct
                                ? 'bg-blue-100 border-blue-400 text-blue-800'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </>
                    ) : (
                      <>
                        {[2000, 5000, 10000, 20000].map(nom => (
                          <button
                            key={nom}
                            type="button"
                            onClick={() => setDiscountInput(nom)}
                            className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold border transition ${
                              discountInput === nom
                                ? 'bg-blue-100 border-blue-400 text-blue-800'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {nom >= 1000 ? `${nom / 1000}rb` : nom}
                          </button>
                        ))}
                      </>
                    )}
                    {discountInput > 0 && (
                      <button
                        type="button"
                        onClick={() => setDiscountInput(0)}
                        className="text-[10px] px-1.5 py-0.5 rounded-md font-medium text-red-600 hover:bg-red-50 ml-auto"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {/* Calculations summary */}
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-semibold font-mono">{formatRupiah(cartSubtotal)}</span>
                  </div>

                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Potongan Diskon ({discountType === 'PERCENTAGE' ? `${discountInput}%` : 'Nominal'}):</span>
                      <span className="font-semibold font-mono">-{formatRupiah(discountAmount)}</span>
                    </div>
                  )}

                  {storeSettings.enableTax && (
                    <div className="flex justify-between text-slate-600">
                      <span>Pajak ({storeSettings.taxRate}%):</span>
                      <span className="font-semibold font-mono">+{formatRupiah(taxAmount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-base font-bold text-[#131b2e] pt-1 border-t border-[#c4c5d7]/40 tabular-nums">
                    <span>Total Bayar:</span>
                    <span className="text-[#0037b0]">{formatRupiah(cartFinalTotal)}</span>
                  </div>
                </div>

                {/* Payment Method Switcher */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-semibold text-[#434655]">
                      Metode Pembayaran:
                    </label>
                    {selectedCustomer?.customerType === 'RESELLER' && (
                      <span className="text-[10px] text-[#684000] bg-[#ffddb8] px-1.5 py-0.5 rounded font-semibold">
                        Reseller (Deposit dinonaktifkan)
                      </span>
                    )}
                  </div>
                  <div className={`grid gap-1.5 ${selectedCustomer?.customerType === 'RESELLER' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-5'}`}>
                    {(
                      [
                        { id: 'TUNAI', label: 'Tunai', icon: <Banknote size={14} /> },
                        { id: 'QRIS', label: 'QRIS', icon: <QrCode size={14} /> },
                        { id: 'TRANSFER', label: 'Transfer', icon: <CreditCard size={14} /> },
                        ...(selectedCustomer?.customerType !== 'RESELLER'
                          ? [{ id: 'SALDO_DEPOSIT', label: 'Deposit', icon: <Wallet size={14} /> }]
                          : []),
                        { id: 'KASBON', label: 'Kasbon', icon: <BookOpen size={14} /> },
                      ] as { id: PaymentMethod; label: string; icon: React.ReactNode }[]
                    ).map(m => (
                      <button
                        key={m.id}
                        id={`payment-method-${m.id.toLowerCase()}`}
                        onClick={() => {
                          setPaymentMethod(m.id);
                          if (m.id === 'TUNAI' && cashGiven === 0) {
                            setCashGiven(cartFinalTotal);
                          }
                        }}
                        className={`py-2 px-1 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border transition cursor-pointer ${
                          paymentMethod === m.id
                            ? m.id === 'KASBON'
                              ? 'bg-[#855300] border-[#855300] text-white shadow-xs'
                              : m.id === 'SALDO_DEPOSIT'
                              ? 'bg-[#006a48] border-[#006a48] text-white shadow-xs'
                              : 'bg-[#1d4ed8] border-[#1d4ed8] text-white shadow-xs'
                            : 'bg-white border-[#c4c5d7]/50 text-[#434655] hover:bg-[#eaedff] hover:text-[#131b2e]'
                        }`}
                      >
                        {m.icon}
                        <span className="truncate">{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tunai Cash input and fast pills */}
                {paymentMethod === 'TUNAI' && (
                  <div className="space-y-2 bg-[#f2f3ff] p-2.5 rounded-xl border border-[#c4c5d7]/40 shadow-2xs">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#131b2e] flex items-center gap-1">
                        <Banknote size={13} className="text-[#0037b0]" />
                        Uang Diterima:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <div className="relative">
                          <input
                            id="cash-given-input"
                            type="number"
                            min="0"
                            step="1000"
                            value={cashGiven || ''}
                            onChange={e => setCashGiven(Number(e.target.value) || 0)}
                            placeholder="0"
                            className="w-28 sm:w-32 px-2 py-1 text-right bg-white border border-[#c4c5d7] rounded-lg text-xs font-bold text-[#131b2e] tabular-nums focus:ring-2 focus:ring-[#1d4ed8] shadow-2xs"
                          />
                        </div>
                        <button
                          type="button"
                          id="open-cash-calculator-btn"
                          onClick={() => setShowCashCalcModal(true)}
                          title="Buka Kalkulator Kasir & Uang Cepat"
                          className="px-2 py-1 bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-2xs transition active:scale-95 cursor-pointer"
                        >
                          <Calculator size={13} />
                          <span className="text-[11px]">Kalkulator</span>
                        </button>
                      </div>
                    </div>

                    {/* Smart cash suggestions */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] text-blue-900 font-bold flex items-center gap-0.5">
                          <Sparkles size={11} className="text-amber-500" />
                          Saran Nominal Uang:
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowCashCalcModal(true)}
                          className="text-[10px] text-blue-700 hover:text-blue-900 underline font-medium"
                        >
                          Rincian Lembaran
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {smartCashSuggestions.slice(0, 6).map((sug, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setCashGiven(sug.amount)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition ${
                              cashGiven === sug.amount
                                ? 'bg-blue-700 text-white shadow-2xs'
                                : 'bg-white text-blue-800 border border-blue-200 hover:bg-blue-100'
                            }`}
                            title={sug.sublabel ? `${sug.label} (${sug.sublabel})` : sug.label}
                          >
                            {sug.isExact ? '⭐ Pas' : sug.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Quick Add Physical Notes Buttons (+5rb, +10rb, +20rb, +50rb, +100rb) */}
                    <div className="flex items-center gap-1 pt-0.5">
                      <span className="text-[9px] text-slate-500 font-medium whitespace-nowrap">+Lembar:</span>
                      <div className="flex flex-wrap gap-1">
                        {[5000, 10000, 20000, 50000, 100000].map(addAmt => (
                          <button
                            key={addAmt}
                            type="button"
                            onClick={() => setCashGiven(prev => (prev || 0) + addAmt)}
                            className="px-1.5 py-0.5 rounded bg-white hover:bg-blue-100 text-blue-900 border border-blue-200 text-[9px] font-bold font-mono transition active:scale-95"
                            title={`Tambah Rp ${addAmt.toLocaleString('id-ID')}`}
                          >
                            +{addAmt >= 1000 ? `${addAmt / 1000}rb` : addAmt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {cashGiven < cartFinalTotal && cashGiven > 0 && (
                      <div className="flex justify-between text-xs pt-1 border-t border-red-200 text-red-600 font-semibold">
                        <span>Uang Masih Kurang:</span>
                        <span className="font-mono">-{formatRupiah(cartFinalTotal - cashGiven)}</span>
                      </div>
                    )}

                    {cashGiven >= cartFinalTotal && (
                      <div className="flex justify-between text-xs pt-1 border-t border-blue-200/60 text-blue-950 font-bold">
                        <span>Kembalian:</span>
                        <span className="font-mono text-sm text-emerald-700 font-bold">{formatRupiah(changeAmount)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Saldo Deposit Panel */}
                {paymentMethod === 'SALDO_DEPOSIT' && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-xs text-emerald-950 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1 text-emerald-900">
                        <Wallet size={13} className="text-emerald-700" />
                        Pembayaran Saldo Deposit
                      </span>
                      {selectedCustomer && (
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-semibold">
                          {selectedCustomer.name}
                        </span>
                      )}
                    </div>

                    {!selectedCustomer ? (
                      <div className="flex items-center gap-1.5 text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200 text-[11px]">
                        <AlertCircle size={14} className="shrink-0" />
                        <span>Pilih nama pelanggan di atas yang memiliki saldo deposit untuk membayar.</span>
                      </div>
                    ) : (
                      <div className="space-y-1 bg-white/80 p-2 rounded-lg border border-emerald-100">
                        <div className="flex justify-between text-[11px] text-slate-600">
                          <span>Saldo Deposit Saat Ini:</span>
                          <span className="font-bold font-mono text-emerald-800">
                            {formatRupiah(selectedCustomer.depositBalance || 0)}
                          </span>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-600">
                          <span>Dipotong Belanja:</span>
                          <span className="font-bold font-mono text-red-600">
                            - {formatRupiah(cartFinalTotal)}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs font-bold pt-1 border-t border-slate-200 text-slate-800">
                          <span>Sisa Saldo Nanti:</span>
                          <span
                            className={`font-mono ${
                              (selectedCustomer.depositBalance || 0) >= cartFinalTotal
                                ? 'text-emerald-700'
                                : 'text-red-600'
                            }`}
                          >
                            {formatRupiah(
                              Math.max(0, (selectedCustomer.depositBalance || 0) - cartFinalTotal)
                            )}
                          </span>
                        </div>

                        {(selectedCustomer.depositBalance || 0) < cartFinalTotal && (
                          <div className="text-[10px] text-red-600 font-semibold mt-1">
                            ⚠️ Saldo tidak mencukupi (Kurang {formatRupiah(cartFinalTotal - (selectedCustomer.depositBalance || 0))}). Silakan Top-Up di menu Pelanggan.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Kasbon Warning */}
                {paymentMethod === 'KASBON' && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-xs text-amber-900 space-y-1">
                    <p className="font-semibold flex items-center gap-1">
                      <BookOpen size={13} />
                      Pencatatan Kasbon / Hutang
                    </p>
                    <p className="text-[11px] text-amber-800">
                      Total <b>{formatRupiah(cartFinalTotal)}</b> akan otomatis tercatat sebagai piutang di data pelanggan{' '}
                      <b>{selectedCustomer ? selectedCustomer.name : '(Pilih Pelanggan Dulu)'}</b>.
                    </p>
                  </div>
                )}

                {/* Notes Input */}
                <input
                  id="cart-notes-input"
                  type="text"
                  placeholder="Catatan transaksi (opsional)..."
                  value={cartNotes}
                  onChange={e => setCartNotes(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />

                {/* Inline Checkout Error Banner */}
                {checkoutError && (
                  <div className="p-2.5 rounded-xl bg-[#ffdad6] border border-[#ba1a1a]/30 text-[#93000a] text-xs font-semibold flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5">
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <span>{checkoutError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCheckoutError(null)}
                      className="text-[#93000a] hover:opacity-75 shrink-0 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Checkout Submit Button */}
                <button
                  id="submit-checkout-btn"
                  type="button"
                  onClick={() => handleCheckout()}
                  disabled={
                    paymentMethod === 'SALDO_DEPOSIT' &&
                    (!selectedCustomer || (selectedCustomer.depositBalance || 0) < cartFinalTotal)
                  }
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-white shadow-md flex items-center justify-center gap-2 transition active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                    paymentMethod === 'KASBON'
                      ? 'bg-[#855300] hover:bg-[#684000]'
                      : paymentMethod === 'SALDO_DEPOSIT'
                      ? 'bg-[#006a48] hover:bg-[#004f35]'
                      : 'bg-[#1d4ed8] hover:bg-[#0037b0]'
                  }`}
                >
                  <CheckCircle2 size={18} />
                  <span>
                    {paymentMethod === 'KASBON'
                      ? 'CATAT KASBON & SELESAI'
                      : paymentMethod === 'SALDO_DEPOSIT'
                      ? `POTONG SALDO (${formatRupiah(cartFinalTotal)})`
                      : `PROSES BAYAR (${formatRupiah(cartFinalTotal)})`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* 1. Modal Variant Selector */}
      {variantModalProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#131b2e]/50 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setVariantModalProduct(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-[#c4c5d7]/40 animate-in fade-in zoom-in-95 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 bg-[#0037b0] text-white flex justify-between items-center shrink-0">
              <div>
                <span className="text-xs text-[#4edea3] font-semibold uppercase tracking-wide">
                  Pilih Varian &amp; Tambahan
                </span>
                <h3 className="font-display font-bold text-base text-white">{variantModalProduct.name}</h3>
                <p className="text-xs text-[#cad3ff] tabular-nums">Harga Dasar: {formatRupiah(variantModalProduct.basePrice)}</p>
              </div>
              <button
                onClick={() => setVariantModalProduct(null)}
                className="text-white/80 hover:text-white p-1"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              <label className="block text-xs font-semibold text-slate-700">
                Pilih Varian / Topping / Level:
              </label>
              
              <div className="space-y-2">
                {variantModalProduct.variants.map(variant => {
                  const isChecked = selectedVariants.some(v => v.id === variant.id);
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => toggleVariant(variant)}
                      className={`w-full p-3 rounded-xl border flex items-center justify-between text-left transition ${
                        isChecked
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                            isChecked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isChecked && <CheckCircle2 size={13} />}
                        </div>
                        <span className="text-xs">{variant.name}</span>
                      </div>
                      <span className="text-xs font-mono text-emerald-700">
                        {variant.priceAdjustment > 0
                          ? `+${formatRupiah(variant.priceAdjustment)}`
                          : variant.priceAdjustment < 0
                          ? `-${formatRupiah(Math.abs(variant.priceAdjustment))}`
                          : 'Gratis'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Item notes */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Khusus (misal: pedas sedang, pisahkan kuah):
                </label>
                <input
                  type="text"
                  placeholder="Catatan pesanan ini..."
                  value={variantNotes}
                  onChange={e => setVariantNotes(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Quantity */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Jumlah Porsi / Pesanan:</span>
                  <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setVariantQuantity(Math.max(1, variantQuantity - 1))}
                      className="w-7 h-7 rounded-lg bg-white hover:bg-slate-200 flex items-center justify-center font-bold text-slate-700 shadow-2xs active:scale-95 transition"
                    >
                      <Minus size={13} />
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={variantQuantity}
                      onChange={e => {
                        const val = parseInt(e.target.value, 10);
                        if (!isNaN(val) && val > 0) {
                          setVariantQuantity(val);
                        }
                      }}
                      onFocus={e => e.target.select()}
                      className="w-14 h-7 text-center font-bold text-xs text-slate-900 bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                      title="Ketik jumlah porsi langsung"
                    />
                    <button
                      type="button"
                      onClick={() => setVariantQuantity(variantQuantity + 1)}
                      className="w-7 h-7 rounded-lg bg-white hover:bg-slate-200 flex items-center justify-center font-bold text-slate-700 shadow-2xs active:scale-95 transition"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>

                {/* Quick preset chips */}
                <div className="flex items-center gap-1.5 justify-end">
                  <span className="text-[10px] text-slate-400 mr-0.5">Pilihan Cepat:</span>
                  {[1, 2, 3, 5, 10, 20].map(qty => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setVariantQuantity(qty)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${
                        variantQuantity === qty
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {qty}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-500 uppercase">Total per item:</span>
                <p className="font-bold text-sm text-emerald-800 font-mono">
                  {formatRupiah(
                    (variantModalProduct.basePrice +
                      selectedVariants.reduce((s, v) => s + v.priceAdjustment, 0)) *
                      variantQuantity
                  )}
                </p>
              </div>
              <button
                id="confirm-variant-btn"
                onClick={handleConfirmVariants}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-xs transition"
              >
                Tambahkan ke Keranjang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Quick Customer Modal */}
      {showAddCustomerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#131b2e]/50 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto cursor-pointer"
          onClick={() => setShowAddCustomerModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full overflow-hidden border border-[#c4c5d7]/40 cursor-default my-auto max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 bg-[#0037b0] text-white flex justify-between items-center shrink-0">
              <h3 className="font-display font-bold text-sm flex items-center gap-1.5">
                <UserPlus size={16} className="text-[#ffddb8]" /> Tambah Data Pelanggan Baru
              </h3>
              <button
                onClick={() => setShowAddCustomerModal(false)}
                className="text-white/80 hover:text-white p-1"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveQuickCustomer} className="p-4 space-y-3 overflow-y-auto flex-1">
              {/* Customer Type Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kelompok Jenis Pelanggan *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewCustType('UMUM')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      newCustType === 'UMUM'
                        ? 'bg-blue-50 border-blue-500 text-blue-800 shadow-2xs'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <User size={14} />
                    Pelanggan Umum
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewCustType('RESELLER')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      newCustType === 'RESELLER'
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Pelanggan / PIC *
                </label>
                <input
                  id="new-customer-name-input"
                  type="text"
                  required
                  placeholder="Contoh: Mas Agus (RT 02)"
                  value={newCustName}
                  onChange={e => setNewCustName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Reseller Fields */}
              {newCustType === 'RESELLER' && (
                <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-amber-950 mb-1">
                      Nama Toko / Usaha Reseller (Opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Warung Berkah Snack"
                      value={newCustStoreName}
                      onChange={e => setNewCustStoreName(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-amber-950 mb-1">
                      Diskon Default Reseller
                    </label>
                    <div className="flex gap-2">
                      <div className="w-1/2">
                        <select
                          value={newCustDiscountType}
                          onChange={e => setNewCustDiscountType(e.target.value as DiscountType)}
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
                          step={newCustDiscountType === 'PERCENTAGE' ? '1' : '1000'}
                          value={newCustDiscountValue || ''}
                          placeholder={newCustDiscountType === 'PERCENTAGE' ? '10%' : 'Rp 5.000'}
                          onChange={e => setNewCustDiscountValue(Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Nomor WhatsApp (Opsional)
                  </label>
                  <button
                    type="button"
                    onClick={handlePickPhoneContact}
                    className="text-[11px] text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200 flex items-center gap-1 font-semibold transition active:scale-95 shadow-2xs"
                    title="Buka daftar kontak buku telepon HP Anda"
                  >
                    <Contact size={13} className="text-blue-600" />
                    <span>Cari Kontak HP</span>
                  </button>
                </div>
                <input
                  id="new-customer-phone-input"
                  type="tel"
                  placeholder="Contoh: 081298765432 (Boleh kosong)"
                  value={newCustPhone}
                  onChange={e => setNewCustPhone(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-blue-500"
                />
                {contactPickerStatus && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-1.5 mt-1">
                    ℹ️ {contactPickerStatus}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alamat / Catatan Rumah (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Rumah Biru Gang 3"
                  value={newCustAddress}
                  onChange={e => setNewCustAddress(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustomerModal(false)}
                  className="flex-1 px-3 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-medium hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  id="save-new-customer-btn"
                  type="submit"
                  className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700 shadow-xs"
                >
                  Simpan & Pilih
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Completed Transaction Receipt Modal */}
      {completedTransaction && (
        <ReceiptModal
          transaction={completedTransaction}
          storeSettings={storeSettings}
          onClose={() => setCompletedTransaction(null)}
        />
      )}

      {/* 4. Cash Calculator Modal */}
      {showCashCalcModal && (
        <CashCalculatorModal
          isOpen={showCashCalcModal}
          onClose={() => setShowCashCalcModal(false)}
          targetAmount={cartFinalTotal}
          currentCashGiven={cashGiven}
          onSelectAmount={handleApplyCashFromCalc}
        />
      )}

      {/* 5. Item Discount Modal */}
      {discountModalItem && (
        <ItemDiscountModal
          isOpen={!!discountModalItem}
          item={discountModalItem}
          onClose={() => setDiscountModalItem(null)}
          onApplyDiscount={(id, type, value) => {
            setCartItemDiscount(id, type, value);
          }}
        />
      )}

      {/* 6. Retroactive Sale Modal (Input Penjualan Kemarin) */}
      {showRetroactiveModal && (
        <RetroactiveSaleModal
          onClose={() => setShowRetroactiveModal(false)}
          onSuccess={(trx) => {
            setCompletedTransaction(trx);
          }}
        />
      )}

      {/* 7. Floating Mobile Cart Checkout Pill */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-16 md:bottom-4 left-3 right-3 z-30 pointer-events-auto">
          <button
            id="mobile-floating-cart-btn"
            onClick={() => {
              const el = document.getElementById('cart-checkout-container');
              if (el) {
                el.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="w-full bg-[#131b2e]/95 hover:bg-[#131b2e] text-white p-3 rounded-2xl shadow-xl flex items-center justify-between border border-white/10 backdrop-blur-md active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#1d4ed8] text-white flex items-center justify-center font-bold text-xs tabular-nums">
                {cart.reduce((s, i) => s + i.quantity, 0)}
              </div>
              <div className="text-left">
                <p className="text-[10px] text-[#cad3ff] font-medium leading-none">Total Belanja</p>
                <p className="text-sm font-bold text-[#4edea3] tabular-nums leading-tight">{formatRupiah(cartFinalTotal)}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold bg-[#1d4ed8] hover:bg-[#0037b0] text-white px-3.5 py-1.5 rounded-xl transition shadow-xs">
              <span>Buka Kasir</span>
              <ArrowUpRight size={14} />
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
