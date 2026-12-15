import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import {
  Product,
  Transaction,
  Expense,
  Customer,
  StoreSettings,
  CartItem,
  ProductVariant,
  PaymentMethod,
  ProfitLossSummary,
  ExpenseCategory,
  CloudSyncState,
  DepositRecord,
  PaymentRecord,
  AppUser,
  DiscountType,
  ManualJournalEntry,
  JournalEntryItem,
  CashClosingRecord,
  CashFlowSummary,
  CashAccountType,
  ReturnedItemRecord,
  ReturnRecord,
  TransactionStatus,
  ShoppingItem,
  ShoppingItemStatus,
  BackupDataPayload,
  LocalAutoBackupRecord,
  AutoBackupConfig,
  Category,
  BookkeepingCategory,
  JournalEntryType,
} from '../types';
import {
  createBackupPayload,
  downloadBackupJSON,
  getLocalBackupSnapshots,
  saveLocalBackupSnapshot,
  deleteLocalBackupSnapshot,
  clearAllLocalSnapshots,
  getAutoBackupConfig,
  saveAutoBackupConfig,
  getWIBDateTime,
} from '../utils/backupService';
import {
  INITIAL_PRODUCTS,
  INITIAL_TRANSACTIONS,
  INITIAL_EXPENSES,
  INITIAL_CUSTOMERS,
  INITIAL_STORE_SETTINGS,
  INITIAL_USERS,
  INITIAL_MANUAL_JOURNALS,
  INITIAL_CASH_CLOSINGS,
  INITIAL_SHOPPING_ITEMS,
  INITIAL_CATEGORIES,
} from '../utils/initialData';
import {
  subscribeToProducts,
  subscribeToCategories,
  subscribeToTransactions,
  subscribeToExpenses,
  subscribeToCustomers,
  subscribeToManualJournals,
  subscribeToCashClosings,
  subscribeToStoreSettings,
  subscribeToUsers,
  subscribeToShoppingItems,
  saveProductToFirestore,
  deleteProductFromFirestore,
  saveCategoryToFirestore,
  deleteCategoryFromFirestore,
  saveTransactionToFirestore,
  deleteTransactionFromFirestore,
  saveExpenseToFirestore,
  deleteExpenseFromFirestore,
  markExpensesNotDuplicateInFirestore,
  saveCustomerToFirestore,
  deleteCustomerFromFirestore,
  saveManualJournalToFirestore,
  deleteManualJournalFromFirestore,
  saveCashClosingToFirestore,
  deleteCashClosingFromFirestore,
  saveStoreSettingsToFirestore,
  saveUserToFirestore,
  deleteUserFromFirestore,
  saveShoppingItemToFirestore,
  deleteShoppingItemFromFirestore,
  clearAllFirestoreDocuments,
  clearSalesAndCashFirestoreDocuments,
  pushFullDatabaseToFirestore,
} from '../services/firestoreSync';
import {
  formatRupiah,
  getTransactionRemainingDebt,
  calculateCustomerTotalDebt,
} from '../utils/format';

export const MASTER_RESET_PASSWORD = 'Hannaa1224@';

interface WarungContextType {
  // Authentication & Users
  users: AppUser[];
  currentUser: AppUser | null;
  isAuthenticated: boolean;
  login: (email: string, password?: string) => { success: boolean; message?: string };
  logout: () => void;
  registerUser: (userData: { name: string; email: string; password?: string; phone?: string }) => { success: boolean; message?: string; user?: AppUser };
  addUser: (userData: Omit<AppUser, 'id' | 'createdAt' | 'lastLogin'>) => { success: boolean; message?: string; user?: AppUser };
  updateUser: (id: string, userData: Partial<AppUser>) => { success: boolean; message?: string };
  deleteUser: (id: string) => { success: boolean; message?: string };
  toggleUserStatus: (id: string) => void;
  resetUserPassword: (id: string, newPassword?: string) => void;
  removeAllUserPasswords: () => void;

  // Master Data
  products: Product[];
  categories: Category[];
  transactions: Transaction[];
  expenses: Expense[];
  customers: Customer[];
  storeSettings: StoreSettings;
  syncState: CloudSyncState;

  // Category CRUD
  addCategory: (categoryData: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>) => { success: boolean; category?: Category; message?: string };
  updateCategory: (id: string, updatedData: Partial<Category>, updateLinkedProducts?: boolean) => { success: boolean; message?: string };
  deleteCategory: (id: string, reassignToCategoryName?: string) => { success: boolean; message?: string };

  // Shopping / Restock Notes
  shoppingItems: ShoppingItem[];
  addShoppingItem: (item: Omit<ShoppingItem, 'id' | 'createdAt'>) => ShoppingItem;
  updateShoppingItem: (id: string, updatedData: Partial<ShoppingItem>) => void;
  deleteShoppingItem: (id: string) => void;
  toggleShoppingItemStatus: (id: string, status?: ShoppingItemStatus) => void;
  recordShoppingItemAsExpense: (itemId: string, actualExpenseAmount?: number, paymentMethod?: 'TUNAI' | 'TRANSFER' | 'LAINNYA') => void;
  inputShoppingItemActualPrice: (
    itemId: string,
    actualPrice: number,
    options?: {
      markAsPurchased?: boolean;
      recordToExpense?: boolean;
      paymentMethod?: 'TUNAI' | 'TRANSFER';
      shoppingDate?: string;
      archiveToHistory?: boolean;
      notes?: string;
    }
  ) => void;
  archivePurchasedShoppingItems: (targetShoppingDate?: string, itemIds?: string[], recordToExpense?: boolean) => { success: boolean; count: number };
  recordAllHistoryShoppingItemsToExpenses: (targetShoppingDate?: string) => { success: boolean; count: number; totalAmount: number };
  recordSingleHistoryShoppingItemToExpense: (itemId: string, customAmount?: number, paymentMethod?: 'TUNAI' | 'TRANSFER') => { success: boolean; message: string };
  restoreShoppingItemFromArchive: (id: string) => void;
  restoreShoppingSession: (shoppingDate: string) => void;

  // Bookkeeping / Pembukuan
  manualJournals: ManualJournalEntry[];
  cashClosings: CashClosingRecord[];
  bookkeepingCategories: BookkeepingCategory[];
  addBookkeepingCategory: (name: string, type: JournalEntryType) => { success: boolean; message: string; category?: BookkeepingCategory };
  deleteBookkeepingCategory: (id: string) => { success: boolean; message: string };
  addManualJournalEntry: (entry: Omit<ManualJournalEntry, 'id'>) => ManualJournalEntry;
  deleteManualJournalEntry: (id: string) => void;
  addCashClosingRecord: (record: Omit<CashClosingRecord, 'id'>) => CashClosingRecord;
  deleteCashClosingRecord: (id: string) => void;
  getAllJournalEntries: (startDate?: Date, endDate?: Date, accountFilter?: CashAccountType | 'ALL') => JournalEntryItem[];
  calculateCashFlow: (startDate: Date, endDate: Date, periodLabel: string) => CashFlowSummary;

  // POS Cart State
  cart: CartItem[];
  selectedCustomer: Customer | null;
  paymentMethod: PaymentMethod;
  cashGiven: number;
  discountType: DiscountType;
  discountInput: number;
  discountAmount: number;
  cartNotes: string;
  
  // Cart Actions
  addToCart: (product: Product, selectedVariants?: ProductVariant[], quantity?: number, notes?: string) => void;
  updateCartItemQuantity: (cartItemId: string, delta: number) => void;
  setCartItemQuantity: (cartItemId: string, quantity: number) => void;
  setCartItemDiscount: (cartItemId: string, discountType?: DiscountType, discountValue?: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  setSelectedCustomer: (customer: Customer | null) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setCashGiven: (amount: number) => void;
  setDiscountType: (type: DiscountType) => void;
  setDiscountInput: (value: number) => void;
  setDiscountAmount: (discount: number) => void;
  applyResellerDiscount: (customer: Customer) => void;
  setCartNotes: (notes: string) => void;
  processCheckout: () => Transaction | null;
  cancelTransaction: (transactionId: string, reason: string, restockProducts?: boolean) => { success: boolean; message?: string };
  returnTransactionItems: (
    transactionId: string,
    returnData: {
      reason: string;
      items: { cartItemId: string; returnedQuantity: number }[];
      refundMethod: 'TUNAI' | 'SALDO_DEPOSIT' | 'POTONG_KASBON' | 'TRANSFER';
      restockProducts: boolean;
    }
  ) => { success: boolean; message?: string };
  addRetroactiveTransaction: (data: {
    timestamp: string;
    items: CartItem[];
    paymentMethod: PaymentMethod;
    discountAmount?: number;
    discountType?: DiscountType;
    discountRate?: number;
    tax?: number;
    cashGiven?: number;
    selectedCustomer?: Customer | null;
    notes?: string;
    cashierName?: string;
    adjustStock?: boolean;
    invoiceNumber?: string;
  }) => { success: boolean; transaction?: Transaction; message?: string };
  updateTransaction: (
    transactionId: string,
    updatedData: {
      timestamp?: string;
      invoiceNumber?: string;
      items?: CartItem[];
      paymentMethod?: PaymentMethod;
      discountAmount?: number;
      discountType?: DiscountType;
      discountRate?: number;
      tax?: number;
      cashGiven?: number;
      selectedCustomer?: Customer | null;
      notes?: string;
      cashierName?: string;
      adjustStockDifference?: boolean;
      editReason?: string;
    }
  ) => { success: boolean; transaction?: Transaction; message?: string };
  deleteTransaction: (transactionId: string, revertStock?: boolean) => { success: boolean; message?: string };

  // Product CRUD
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, product: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  updateStock: (productId: string, newStock: number) => void;
  toggleArchiveProduct: (productId: string) => void;

  // Expense CRUD
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  updateExpense: (id: string, expense: Partial<Expense>) => void;
  markExpensesAsNotDuplicate: (ids: string[], isNotDuplicate?: boolean) => void;
  deleteExpense: (id: string) => void;

  // Customer CRUD
  addCustomer: (customer: Omit<Customer, 'id' | 'totalTransactions' | 'totalSpent' | 'totalDebt' | 'createdAt' | 'depositBalance' | 'depositHistory'> & { depositBalance?: number; depositHistory?: DepositRecord[] }) => Customer;
  updateCustomer: (id: string, customer: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  settleCustomerDebt: (customerId: string, amount: number, notes?: string) => void;
  settleTransactionDebt: (
    transactionId: string,
    amount: number,
    notes?: string,
    paymentMethod?: 'TUNAI' | 'TRANSFER' | 'SALDO_DEPOSIT' | 'LAINNYA',
    paymentDate?: string
  ) => { success: boolean; message: string; remaining: number };
  syncCustomerDebt: (customerId: string) => { success: boolean; recalculatedDebt: number };
  syncAllCustomerDebts: () => { success: boolean; fixedCount: number };
  topUpCustomerDeposit: (customerId: string, amount: number, paymentMethod?: 'TUNAI' | 'TRANSFER' | 'QRIS', notes?: string) => void;
  cancelCustomerDeposit: (params: {
    customerId: string;
    amount: number;
    depositRecordId?: string;
    reason?: string;
    refundMethod?: 'TUNAI' | 'TRANSFER' | 'QRIS';
    notes?: string;
  }) => { success: boolean; message: string; remainingDeposit: number };

  // Store Settings & Cloud Sync
  updateStoreSettings: (settings: Partial<StoreSettings>) => void;
  syncWithCloud: () => Promise<boolean>;
  clearAllDatabase: (password?: string) => { success: boolean; message: string };
  clearSalesAndCashData: (password?: string) => { success: boolean; message: string };

  // Financial Calculations
  calculateProfitLoss: (startDate: Date, endDate: Date, periodLabel: string) => ProfitLossSummary;

  // Backup, Restore & Auto-Backup
  localBackupHistory: LocalAutoBackupRecord[];
  autoBackupConfig: AutoBackupConfig;
  lastAutoBackupNotice: string | null;
  dismissAutoBackupNotice: () => void;
  triggerManualBackup: (backupType?: 'FULL' | 'CUSTOMERS' | 'PRODUCTS' | 'TRANSACTIONS' | 'CASH_BOOK') => BackupDataPayload;
  saveCurrentAsLocalSnapshot: () => LocalAutoBackupRecord;
  restoreDatabaseFromBackup: (payload: BackupDataPayload, mode?: 'REPLACE' | 'MERGE') => Promise<{ success: boolean; message: string; stats?: any }>;
  deleteLocalBackup: (id: string) => void;
  clearAllLocalBackups: () => void;
  updateAutoBackupConfig: (config: Partial<AutoBackupConfig>) => void;
}

const WarungContext = createContext<WarungContextType | undefined>(undefined);

export const DEFAULT_BOOKKEEPING_CATEGORIES: BookkeepingCategory[] = [
  // Kas Masuk (Debit)
  { id: 'bkc_in_1', name: 'Modal Awal / Tambahan Modal', type: 'KAS_MASUK', isSystem: true },
  { id: 'bkc_in_2', name: 'Pendapatan Lain-lain', type: 'KAS_MASUK', isSystem: true },
  { id: 'bkc_in_3', name: 'Pelunasan Kasbon', type: 'KAS_MASUK', isSystem: true },
  { id: 'bkc_in_4', name: 'Top-Up Saldo Deposit', type: 'KAS_MASUK', isSystem: true },
  { id: 'bkc_in_5', name: 'Pengembalian Biaya (Refund)', type: 'KAS_MASUK', isSystem: true },
  // Kas Keluar (Kredit)
  { id: 'bkc_out_0', name: 'Belanja Bahan Baku', type: 'KAS_KELUAR', isSystem: true },
  { id: 'bkc_out_1', name: 'Prive / Penarikan Pemilik', type: 'KAS_KELUAR', isSystem: true },
  { id: 'bkc_out_2', name: 'Setor Kas ke Bank', type: 'KAS_KELUAR', isSystem: true },
  { id: 'bkc_out_3', name: 'Pembelian Aset / Perlengkapan', type: 'KAS_KELUAR', isSystem: true },
  { id: 'bkc_out_4', name: 'Sewa Tempat & Bangunan', type: 'KAS_KELUAR', isSystem: true },
  { id: 'bkc_out_5', name: 'Operasional & Listrik', type: 'KAS_KELUAR', isSystem: true },
  { id: 'bkc_out_6', name: 'Gaji & Uang Makan Karyawan', type: 'KAS_KELUAR', isSystem: true },
  { id: 'bkc_out_7', name: 'Pengeluaran Lain-lain', type: 'KAS_KELUAR', isSystem: true },
];

const STORAGE_KEYS = {
  USERS: 'warung_users_v3',
  CURRENT_USER: 'warung_current_user_v3',
  PRODUCTS: 'warung_products_v2',
  CATEGORIES: 'warung_categories_v1',
  TRANSACTIONS: 'warung_transactions_v2',
  EXPENSES: 'warung_expenses_v2',
  CUSTOMERS: 'warung_customers_v2',
  SETTINGS: 'warung_settings_v3',
  MANUAL_JOURNALS: 'warung_manual_journals_v2',
  CASH_CLOSINGS: 'warung_cash_closings_v2',
  SHOPPING_ITEMS: 'warung_shopping_items_v2',
  BOOKKEEPING_CATEGORIES: 'warung_bookkeeping_categories_v1',
};

// Clean legacy demo keys on load
try {
  [
    'warung_users_v1',
    'warung_current_user_v1',
    'warung_users_v2',
    'warung_current_user_v2',
  ].forEach(k => localStorage.removeItem(k));
} catch {
  // ignore
}

export const WarungProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Users state
  const [users, setUsers] = useState<AppUser[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.USERS);
    if (!saved) return INITIAL_USERS.map(u => ({ ...u, password: '' }));
    try {
      const parsed: AppUser[] = JSON.parse(saved);
      const migrated = parsed.map(u => {
        const base = { ...u, password: '' };
        if (u.id === 'usr-1' || u.email === 'hanna.hannabee@gmail.com') {
          return { ...base, name: 'Hanna', email: 'hannaalmahyra24@gmail.com', role: 'Owner' };
        }
        if (u.id === 'usr-2' || u.email === 'iyan0080@gmail.com') {
          return { ...base, name: 'IYAN', email: 'iyan0080@gmail.com', role: 'Admin 1' };
        }
        if (u.id === 'usr-3' || u.email === 'nirma.hannabee@gmail.com' || u.email === 'juni.bid89@gmail.com') {
          return { ...base, name: 'JUNI', email: 'juni.bid89@gmail.com', role: 'Admin 2' };
        }
        return base;
      });

      if (!migrated.some(u => u.email === 'hannaalmahyra24@gmail.com')) {
        migrated.unshift({ ...INITIAL_USERS[0], password: '' });
      }
      if (!migrated.some(u => u.email === 'juni.bid89@gmail.com')) {
        migrated.push({ ...INITIAL_USERS[2], password: '' });
      }
      return migrated;
    } catch {
      return INITIAL_USERS.map(u => ({ ...u, password: '' }));
    }
  });

  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (!saved) return null;
    try {
      const parsed: AppUser = JSON.parse(saved);
      const cleaned = { ...parsed, password: '' };
      if (cleaned.email === 'hanna.hannabee@gmail.com' || cleaned.id === 'usr-1') {
        return { ...cleaned, name: 'Hanna', email: 'hannaalmahyra24@gmail.com', role: 'Owner' };
      }
      if (cleaned.email === 'nirma.hannabee@gmail.com' || cleaned.id === 'usr-3') {
        return { ...cleaned, name: 'JUNI', email: 'juni.bid89@gmail.com', role: 'Admin 2' };
      }
      return cleaned;
    } catch {
      return null;
    }
  });

  // Master Data state
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    const parsed: Product[] = saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
    return parsed.map(p => {
      const { imageUrl, ...clean } = p as any;
      return clean as Product;
    });
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    let cats: Category[] = saved ? JSON.parse(saved) : INITIAL_CATEGORIES;
    if (!Array.isArray(cats) || cats.length === 0) {
      cats = [...INITIAL_CATEGORIES];
    }
    // Auto-discover any product category not yet in categories
    try {
      const savedProds = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      if (savedProds) {
        const parsedProds: Product[] = JSON.parse(savedProds);
        parsedProds.forEach(p => {
          if (p.category && !cats.some(c => c.name.toLowerCase() === p.category.toLowerCase())) {
            cats.push({
              id: 'cat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
              name: p.category,
              icon: '📦',
              color: 'slate',
              createdAt: new Date().toISOString(),
            });
          }
        });
      }
    } catch {
      // ignore
    }
    return cats;
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    return saved ? JSON.parse(saved) : INITIAL_TRANSACTIONS;
  });

  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    return saved ? JSON.parse(saved) : INITIAL_EXPENSES;
  });

  const [customers, setCustomers] = useState<Customer[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
    return saved ? JSON.parse(saved) : INITIAL_CUSTOMERS;
  });

  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    return saved ? JSON.parse(saved) : INITIAL_STORE_SETTINGS;
  });

  const [manualJournals, setManualJournals] = useState<ManualJournalEntry[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.MANUAL_JOURNALS);
    return saved ? JSON.parse(saved) : INITIAL_MANUAL_JOURNALS;
  });

  const [bookkeepingCategories, setBookkeepingCategories] = useState<BookkeepingCategory[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.BOOKKEEPING_CATEGORIES);
    if (!saved) return DEFAULT_BOOKKEEPING_CATEGORIES;
    try {
      const parsed: BookkeepingCategory[] = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const defaultMap = new Map(DEFAULT_BOOKKEEPING_CATEGORIES.map(c => [c.name.toLowerCase() + '_' + c.type, c]));
        parsed.forEach(c => {
          defaultMap.set(c.name.toLowerCase() + '_' + c.type, c);
        });
        return Array.from(defaultMap.values());
      }
      return DEFAULT_BOOKKEEPING_CATEGORIES;
    } catch {
      return DEFAULT_BOOKKEEPING_CATEGORIES;
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BOOKKEEPING_CATEGORIES, JSON.stringify(bookkeepingCategories));
  }, [bookkeepingCategories]);

  const [cashClosings, setCashClosings] = useState<CashClosingRecord[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CASH_CLOSINGS);
    return saved ? JSON.parse(saved) : INITIAL_CASH_CLOSINGS;
  });

  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SHOPPING_ITEMS);
    return saved ? JSON.parse(saved) : INITIAL_SHOPPING_ITEMS;
  });

  // POS Cart Active State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomerState] = useState<Customer | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('TUNAI');
  const [cashGiven, setCashGiven] = useState<number>(0);
  const [discountType, setDiscountType] = useState<DiscountType>('NOMINAL');
  const [discountInput, setDiscountInput] = useState<number>(0);
  const [cartNotes, setCartNotes] = useState<string>('');

  // Track initial snapshot loads so we don't overwrite local storage prematurely
  const isLoadedFromCloud = useRef(false);

  // Derived discount amount
  const cartSubtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const rawDiscount = discountType === 'PERCENTAGE'
    ? Math.round((cartSubtotal * (Number(discountInput) || 0)) / 100)
    : (Number(discountInput) || 0);
  const discountAmount = Math.min(cartSubtotal, Math.max(0, rawDiscount));

  const setDiscountAmount = useCallback((discount: number) => {
    setDiscountType('NOMINAL');
    setDiscountInput(Math.max(0, discount));
  }, []);

  const applyResellerDiscount = useCallback((customer: Customer) => {
    if (customer.customerType === 'RESELLER' && customer.resellerDiscountValue !== undefined && customer.resellerDiscountValue > 0) {
      setDiscountType(customer.resellerDiscountType || 'PERCENTAGE');
      setDiscountInput(customer.resellerDiscountValue);
    }
  }, []);

  const setSelectedCustomer = useCallback((customer: Customer | null) => {
    setSelectedCustomerState(customer);
    if (customer && customer.customerType === 'RESELLER' && customer.resellerDiscountValue !== undefined && customer.resellerDiscountValue > 0) {
      setDiscountType(customer.resellerDiscountType || 'PERCENTAGE');
      setDiscountInput(customer.resellerDiscountValue);
    }
  }, []);

  // Sync state
  const [syncState, setSyncState] = useState<CloudSyncState>({
    isSyncing: false,
    lastSyncedAt: new Date().toISOString(),
    status: navigator.onLine ? 'synced' : 'offline',
  });

  // Backup & Auto-Backup State
  const [localBackupHistory, setLocalBackupHistory] = useState<LocalAutoBackupRecord[]>(() => {
    return getLocalBackupSnapshots();
  });

  const [autoBackupConfigState, setAutoBackupConfigState] = useState<AutoBackupConfig>(() => {
    return getAutoBackupConfig();
  });

  const [lastAutoBackupNotice, setLastAutoBackupNotice] = useState<string | null>(null);

  const dismissAutoBackupNotice = useCallback(() => {
    setLastAutoBackupNotice(null);
  }, []);

  // Background Auto-Backup Scheduler for 00:00 WIB (Local Storage HP)
  useEffect(() => {
    const checkSchedule = () => {
      const config = getAutoBackupConfig();
      if (!config.enabled) return;

      const wib = getWIBDateTime();
      const todayStrWIB = wib.dateStrWIB; // e.g. "2026-08-22"

      // If already backed up today in WIB, skip
      if (config.lastBackupDateWIB === todayStrWIB) {
        return;
      }

      // Check if it's midnight hour in WIB (00:00 - 00:59) or if today's snapshot hasn't been taken yet
      const isTargetHour = wib.hourWIB === config.hourWIB;
      const isOverdue = !config.lastBackupDateWIB || config.lastBackupDateWIB < todayStrWIB;

      if (isTargetHour || isOverdue) {
        const payload = createBackupPayload({
          customers,
          products,
          transactions,
          expenses,
          manualJournals,
          cashClosings,
          shoppingItems,
          storeSettings,
          users,
          backupType: 'FULL',
          backupTarget: `${config.targetRole} (Penyimpanan Lokal HP)`,
        });

        const newSnapshot = saveLocalBackupSnapshot(payload, 'AUTO_DAILY_00_00', `HP ${config.targetRole}`);
        setLocalBackupHistory(getLocalBackupSnapshots());

        const updatedConfig = saveAutoBackupConfig({
          lastBackupDateWIB: todayStrWIB,
          lastBackupTimestamp: new Date().toISOString(),
        });
        setAutoBackupConfigState(updatedConfig);

        if (config.autoDownloadJSON) {
          downloadBackupJSON(payload, `AUTO_BACKUP_00_00_WIB_${todayStrWIB}.json`);
        }

        setLastAutoBackupNotice(`💾 Cadangan otomatis harian (00:00 WIB) telah berhasil disimpan ke penyimpanan lokal HP (${newSnapshot.fileSizeFormatted}).`);
      }
    };

    // Check once on boot
    checkSchedule();

    // Check interval every 30 seconds
    const timer = setInterval(checkSchedule, 30000);
    return () => clearInterval(timer);
  }, [customers, products, transactions, expenses, manualJournals, cashClosings, shoppingItems, storeSettings, users]);

  // Local storage synchronization (fast local caching)
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
  }, [customers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(storeSettings));
  }, [storeSettings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MANUAL_JOURNALS, JSON.stringify(manualJournals));
  }, [manualJournals]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CASH_CLOSINGS, JSON.stringify(cashClosings));
  }, [cashClosings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SHOPPING_ITEMS, JSON.stringify(shoppingItems));
  }, [shoppingItems]);

  // Online / Offline monitor
  useEffect(() => {
    const handleOnline = () => {
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    };
    const handleOffline = () => {
      setSyncState(prev => ({ ...prev, status: 'offline' }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // =========================================================================
  // REAL-TIME FIRESTORE MULTI-DEVICE SYNC LISTENERS
  // =========================================================================
  useEffect(() => {
    // 1. Subscribe to Products
    const unsubProducts = subscribeToProducts(cloudProducts => {
      const cleaned = cloudProducts.map(p => {
        const { imageUrl, ...rest } = p as any;
        return rest as Product;
      });
      setProducts(cleaned);
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    // 1b. Subscribe to Categories
    const unsubCategories = subscribeToCategories(cloudCategories => {
      if (cloudCategories.length > 0) {
        setCategories(cloudCategories);
        setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
      }
    });

    // 2. Subscribe to Transactions
    const unsubTransactions = subscribeToTransactions(cloudTransactions => {
      setTransactions(cloudTransactions);
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    // 3. Subscribe to Expenses
    const unsubExpenses = subscribeToExpenses(cloudExpenses => {
      setExpenses(cloudExpenses);
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    // 4. Subscribe to Customers
    const unsubCustomers = subscribeToCustomers(cloudCustomers => {
      setCustomers(cloudCustomers);
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    // 5. Subscribe to Manual Journals
    const unsubJournals = subscribeToManualJournals(cloudJournals => {
      setManualJournals(cloudJournals);
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    // 6. Subscribe to Cash Closings
    const unsubClosings = subscribeToCashClosings(cloudClosings => {
      setCashClosings(cloudClosings);
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    // 7. Subscribe to Store Settings
    const unsubSettings = subscribeToStoreSettings(cloudSettings => {
      setStoreSettings(prev => ({ ...prev, ...cloudSettings }));
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    // 8. Subscribe to Users
    const unsubUsers = subscribeToUsers(cloudUsers => {
      if (cloudUsers.length > 0) {
        const migratedCloud = cloudUsers.map(u => {
          const base = { ...u, password: '' };
          if (u.id === 'usr-1' || u.email === 'hanna.hannabee@gmail.com') {
            return { ...base, name: 'Hanna', email: 'hannaalmahyra24@gmail.com', role: 'Owner' };
          }
          if (u.id === 'usr-2' || u.email === 'iyan0080@gmail.com') {
            return { ...base, name: 'IYAN', email: 'iyan0080@gmail.com', role: 'Admin 1' };
          }
          if (u.id === 'usr-3' || u.email === 'nirma.hannabee@gmail.com' || u.email === 'juni.bid89@gmail.com') {
            return { ...base, name: 'JUNI', email: 'juni.bid89@gmail.com', role: 'Admin 2' };
          }
          return base;
        });
        setUsers(migratedCloud);
      }
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    // 9. Subscribe to Shopping Items
    const unsubShopping = subscribeToShoppingItems(cloudShopping => {
      setShoppingItems(cloudShopping);
      setSyncState(prev => ({ ...prev, status: 'synced', lastSyncedAt: new Date().toISOString() }));
    });

    isLoadedFromCloud.current = true;

    return () => {
      unsubProducts();
      unsubCategories();
      unsubTransactions();
      unsubExpenses();
      unsubCustomers();
      unsubJournals();
      unsubClosings();
      unsubSettings();
      unsubUsers();
      unsubShopping();
    };
  }, []);

  // Manual Force Sync function
  const syncWithCloud = useCallback(async (): Promise<boolean> => {
    if (!navigator.onLine) {
      setSyncState(prev => ({ ...prev, status: 'offline' }));
      return false;
    }

    setSyncState(prev => ({ ...prev, isSyncing: true }));
    try {
      await pushFullDatabaseToFirestore({
        products,
        categories,
        transactions,
        expenses,
        customers,
        manualJournals,
        cashClosings,
        storeSettings,
        users,
        shoppingItems,
      });

      setSyncState({
        isSyncing: false,
        lastSyncedAt: new Date().toISOString(),
        status: 'synced',
      });
      return true;
    } catch (err: any) {
      console.warn('Sync notice:', err.message);
      setSyncState(prev => ({
        ...prev,
        isSyncing: false,
        status: 'error',
        errorMessage: err.message,
      }));
      return false;
    }
  }, [products, categories, transactions, expenses, customers, manualJournals, cashClosings, storeSettings, users, shoppingItems]);

  // User Auth & Management Methods
  const login = useCallback((email: string, _password?: string): { success: boolean; message?: string } => {
    const cleanEmail = email.trim().toLowerCase();

    const foundUser = users.find(u => u.email.toLowerCase() === cleanEmail);
    if (!foundUser) {
      return {
        success: false,
        message: 'Akun dengan email Gmail ini belum terdaftar. Silakan periksa kembali atau pilih akun yang tersedia.',
      };
    }

    if (!foundUser.isActive) {
      return {
        success: false,
        message: 'Akun ini dinonaktifkan oleh administrator. Silakan hubungi pengelola warung.',
      };
    }

    // Password requirements have been removed for all users - direct access granted
    const updatedUser: AppUser = {
      ...foundUser,
      password: '',
      lastLogin: new Date().toISOString(),
    };

    setCurrentUser(updatedUser);
    setUsers(prev => prev.map(u => (u.id === updatedUser.id ? updatedUser : u)));
    saveUserToFirestore(updatedUser);
    return { success: true };
  }, [users]);

  const logout = useCallback(() => {
    setCurrentUser(null);
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  }, []);

  const registerUser = useCallback((userData: { name: string; email: string; password?: string; phone?: string }) => {
    const cleanEmail = userData.email.trim().toLowerCase();

    if (!cleanEmail) {
      return { success: false, message: 'Email Gmail wajib diisi.' };
    }

    const existing = users.find(u => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return { success: false, message: 'Email Gmail ini sudah terdaftar. Silakan langsung masuk/login.' };
    }

    const colors = ['bg-blue-600', 'bg-emerald-600', 'bg-amber-600', 'bg-purple-600', 'bg-rose-600', 'bg-indigo-600'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    const newUser: AppUser = {
      id: 'usr-' + Date.now(),
      name: userData.name.trim() || 'Pengguna Warung',
      email: cleanEmail,
      password: '',
      phone: userData.phone?.trim() || '',
      avatarColor: randomColor,
      role: 'Pengguna Warung',
      isActive: true,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    };

    setUsers(prev => [newUser, ...prev]);
    setCurrentUser(newUser);
    saveUserToFirestore(newUser);
    return { success: true, user: newUser };
  }, [users]);

  const addUser = useCallback((userData: Omit<AppUser, 'id' | 'createdAt' | 'lastLogin'>) => {
    const cleanEmail = userData.email.trim().toLowerCase();

    if (!cleanEmail) {
      return { success: false, message: 'Email Gmail wajib diisi.' };
    }

    const existing = users.find(u => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return { success: false, message: 'Email Gmail ini sudah digunakan oleh pengguna lain.' };
    }

    const colors = ['bg-blue-600', 'bg-emerald-600', 'bg-amber-600', 'bg-purple-600', 'bg-rose-600', 'bg-indigo-600'];
    const randomColor = userData.avatarColor || colors[Math.floor(Math.random() * colors.length)];

    const newUser: AppUser = {
      ...userData,
      id: 'usr-' + Date.now(),
      email: cleanEmail,
      password: '',
      avatarColor: randomColor,
      role: userData.role?.trim() || 'Pengguna Warung',
      isActive: userData.isActive !== undefined ? userData.isActive : true,
      createdAt: new Date().toISOString(),
      lastLogin: undefined,
    };

    setUsers(prev => [newUser, ...prev]);
    saveUserToFirestore(newUser);
    return { success: true, user: newUser };
  }, [users]);

  const updateUser = useCallback((id: string, updatedData: Partial<AppUser>) => {
    if (updatedData.email) {
      const cleanEmail = updatedData.email.trim().toLowerCase();
      const duplicate = users.find(u => u.id !== id && u.email.toLowerCase() === cleanEmail);
      if (duplicate) {
        return { success: false, message: 'Email Gmail tersebut sudah dipakai oleh pengguna lain.' };
      }
    }

    let userToSave: AppUser | null = null;
    setUsers(prev =>
      prev.map(u => {
        if (u.id === id) {
          const updated = { ...u, ...updatedData };
          userToSave = updated;
          if (currentUser && currentUser.id === id) {
            setCurrentUser(updated);
          }
          return updated;
        }
        return u;
      })
    );

    if (userToSave) {
      saveUserToFirestore(userToSave);
    }
    return { success: true };
  }, [users, currentUser]);

  const deleteUser = useCallback((id: string) => {
    if (currentUser && currentUser.id === id) {
      return { success: false, message: 'Anda tidak dapat menghapus akun yang sedang Anda gunakan.' };
    }
    if (users.length <= 1) {
      return { success: false, message: 'Harus ada minimal 1 akun pengguna aktif di sistem.' };
    }
    setUsers(prev => prev.filter(u => u.id !== id));
    deleteUserFromFirestore(id);
    return { success: true };
  }, [currentUser, users.length]);

  const toggleUserStatus = useCallback((id: string) => {
    let userToSave: AppUser | null = null;
    setUsers(prev =>
      prev.map(u => {
        if (u.id === id) {
          const newStatus = !u.isActive;
          const updated = { ...u, isActive: newStatus };
          userToSave = updated;
          if (currentUser && currentUser.id === id) {
            setCurrentUser(updated);
          }
          return updated;
        }
        return u;
      })
    );
    if (userToSave) {
      saveUserToFirestore(userToSave);
    }
  }, [currentUser]);

  const resetUserPassword = useCallback((id: string, newPassword?: string) => {
    let userToSave: AppUser | null = null;
    setUsers(prev =>
      prev.map(u => {
        if (u.id === id) {
          const updated = { ...u, password: newPassword || '' };
          userToSave = updated;
          if (currentUser && currentUser.id === id) {
            setCurrentUser(updated);
          }
          return updated;
        }
        return u;
      })
    );
    if (userToSave) {
      saveUserToFirestore(userToSave);
    }
  }, [currentUser]);

  const removeAllUserPasswords = useCallback(() => {
    setUsers(prev => {
      const updated = prev.map(u => ({ ...u, password: '' }));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
      updated.forEach(u => saveUserToFirestore(u));
      return updated;
    });
    if (currentUser) {
      const updatedCurrent = { ...currentUser, password: '' };
      setCurrentUser(updatedCurrent);
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(updatedCurrent));
    }
  }, [currentUser]);

  // Cart operations
  // Helper to calculate item discount & subtotal
  const computeCartItemAmounts = (
    finalPricePerUnit: number,
    quantity: number,
    finalCostPerUnit: number,
    discountType?: DiscountType,
    discountValue?: number
  ) => {
    const gross = finalPricePerUnit * quantity;
    const subtotalCost = quantity * finalCostPerUnit;

    if (!discountType || discountValue === undefined || discountValue <= 0) {
      return { discountAmount: 0, subtotal: gross, subtotalCost };
    }

    let discountAmount = 0;
    if (discountType === 'PERCENTAGE') {
      const validPct = Math.min(100, Math.max(0, discountValue));
      discountAmount = Math.round((gross * validPct) / 100);
    } else if (discountType === 'NOMINAL') {
      discountAmount = Math.min(gross, Math.max(0, discountValue));
    }

    const subtotal = Math.max(0, gross - discountAmount);
    return { discountAmount, subtotal, subtotalCost };
  };

  const addToCart = useCallback((
    product: Product, 
    selectedVariants: ProductVariant[] = [], 
    quantity = 1, 
    notes = ''
  ) => {
    const variantKey = selectedVariants.map(v => v.id).sort().join('_');
    const cartItemId = `${product.id}-${variantKey || 'base'}`;

    const additionalPrice = selectedVariants.reduce((sum, v) => sum + (v.priceAdjustment || 0), 0);
    const additionalCost = selectedVariants.reduce((sum, v) => sum + (v.costAdjustment || 0), 0);

    const finalPricePerUnit = Math.max(0, product.basePrice + additionalPrice);
    const finalCostPerUnit = Math.max(0, product.baseCost + additionalCost);

    setCart(prev => {
      const existing = prev.find(item => item.id === cartItemId);
      if (existing) {
        const newQty = existing.quantity + quantity;

        return prev.map(item => {
          if (item.id === cartItemId) {
            const amounts = computeCartItemAmounts(
              item.finalPricePerUnit,
              newQty,
              item.finalCostPerUnit,
              item.discountType,
              item.discountValue
            );
            return {
              ...item,
              quantity: newQty,
              discountAmount: amounts.discountAmount,
              subtotal: amounts.subtotal,
              subtotalCost: amounts.subtotalCost,
              notes: notes || item.notes,
            };
          }
          return item;
        });
      } else {
        const { discountAmount, subtotal, subtotalCost } = computeCartItemAmounts(
          finalPricePerUnit,
          quantity,
          finalCostPerUnit,
          undefined,
          0
        );

        const newItem: CartItem = {
          id: cartItemId,
          productId: product.id,
          productName: product.name,
          basePrice: product.basePrice,
          baseCost: product.baseCost,
          selectedVariants,
          finalPricePerUnit,
          finalCostPerUnit,
          quantity,
          discountType: undefined,
          discountValue: undefined,
          discountAmount,
          subtotal,
          subtotalCost,
          notes,
        };
        return [...prev, newItem];
      }
    });
  }, []);

  const updateCartItemQuantity = useCallback((cartItemId: string, delta: number) => {
    setCart(prev => {
      return prev
        .map(item => {
          if (item.id === cartItemId) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            const amounts = computeCartItemAmounts(
              item.finalPricePerUnit,
              newQty,
              item.finalCostPerUnit,
              item.discountType,
              item.discountValue
            );
            return {
              ...item,
              quantity: newQty,
              discountAmount: amounts.discountAmount,
              subtotal: amounts.subtotal,
              subtotalCost: amounts.subtotalCost,
            };
          }
          return item;
        })
        .filter(Boolean) as CartItem[];
    });
  }, []);

  const setCartItemQuantity = useCallback((cartItemId: string, quantity: number) => {
    setCart(prev => {
      const validQty = Math.max(1, Math.floor(quantity) || 1);
      return prev.map(item => {
        if (item.id === cartItemId) {
          const amounts = computeCartItemAmounts(
            item.finalPricePerUnit,
            validQty,
            item.finalCostPerUnit,
            item.discountType,
            item.discountValue
          );
          return {
            ...item,
            quantity: validQty,
            discountAmount: amounts.discountAmount,
            subtotal: amounts.subtotal,
            subtotalCost: amounts.subtotalCost,
          };
        }
        return item;
      });
    });
  }, []);

  const setCartItemDiscount = useCallback((
    cartItemId: string,
    discountType?: DiscountType,
    discountValue?: number
  ) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.id === cartItemId) {
          if (!discountType || discountValue === undefined || discountValue <= 0) {
            const amounts = computeCartItemAmounts(
              item.finalPricePerUnit,
              item.quantity,
              item.finalCostPerUnit,
              undefined,
              0
            );
            return {
              ...item,
              discountType: undefined,
              discountValue: undefined,
              discountAmount: 0,
              subtotal: amounts.subtotal,
              subtotalCost: amounts.subtotalCost,
            };
          }

          const amounts = computeCartItemAmounts(
            item.finalPricePerUnit,
            item.quantity,
            item.finalCostPerUnit,
            discountType,
            discountValue
          );

          return {
            ...item,
            discountType,
            discountValue,
            discountAmount: amounts.discountAmount,
            subtotal: amounts.subtotal,
            subtotalCost: amounts.subtotalCost,
          };
        }
        return item;
      });
    });
  }, []);

  const removeFromCart = useCallback((cartItemId: string) => {
    setCart(prev => prev.filter(item => item.id !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setSelectedCustomerState(null);
    setPaymentMethod('TUNAI');
    setCashGiven(0);
    setDiscountType('NOMINAL');
    setDiscountInput(0);
    setCartNotes('');
  }, []);

  // Process POS checkout
  const processCheckout = useCallback((): Transaction | null => {
    if (cart.length === 0) return null;

    const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
    const totalCost = cart.reduce((sum, item) => sum + item.subtotalCost, 0);
    
    // Tax calculation if enabled
    const tax = storeSettings.enableTax ? (subtotal * storeSettings.taxRate) / 100 : 0;
    const finalAmount = Math.max(0, subtotal - discountAmount + tax);
    const grossProfit = finalAmount - totalCost;

    const isDeposit = paymentMethod === 'SALDO_DEPOSIT';
    const isKasbon = paymentMethod === 'KASBON';
    const amountPaid = isKasbon ? 0 : (paymentMethod === 'TUNAI' ? (cashGiven || finalAmount) : finalAmount);
    const change = (paymentMethod === 'TUNAI' && cashGiven > finalAmount) ? cashGiven - finalAmount : 0;

    let remainingDepositAfter = undefined;
    if (isDeposit && selectedCustomer) {
      remainingDepositAfter = Math.max(0, (selectedCustomer.depositBalance || 0) - finalAmount);
    }

    const invoiceDate = new Date();
    const dateFormatted = invoiceDate.toISOString().slice(0, 10).replace(/-/g, '');
    const randCode = Math.floor(1000 + Math.random() * 9000);
    const invoiceNumber = `WRG-${dateFormatted}-${randCode}`;

    const newTransaction: Transaction = {
      id: 'trx-' + Date.now(),
      invoiceNumber,
      timestamp: invoiceDate.toISOString(),
      items: [...cart],
      subtotal,
      discount: discountAmount,
      discountType,
      discountRate: discountInput,
      tax,
      finalAmount,
      totalCost,
      grossProfit,
      amountPaid,
      change,
      paymentMethod,
      cashierName: currentUser?.name || storeSettings.cashierName || 'Kasir',
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer?.name || 'Pelanggan Umum',
      customerPhone: selectedCustomer?.phone,
      customerType: selectedCustomer?.customerType || 'UMUM',
      status: isKasbon ? 'BELUM_LUNAS' : 'LUNAS',
      depositUsed: isDeposit ? finalAmount : undefined,
      remainingDeposit: remainingDepositAfter,
      notes: cartNotes,
    };

    // 1. Add Transaction locally & in Firestore
    setTransactions(prev => [newTransaction, ...prev]);
    saveTransactionToFirestore(newTransaction);

    // 2. Reduce stock for products locally & in Firestore
    setProducts(prevProducts => {
      return prevProducts.map(p => {
        const itemPurchased = cart.find(ci => ci.productId === p.id);
        if (itemPurchased) {
          const remainingStock = Math.max(0, p.stock - itemPurchased.quantity);
          const updatedProd = { ...p, stock: remainingStock };
          saveProductToFirestore(updatedProd);
          return updatedProd;
        }
        return p;
      });
    });

    // 3. Update Customer records (totalSpent, debt, deposit, transactions count)
    if (selectedCustomer) {
      setCustomers(prevCustomers => {
        return prevCustomers.map(c => {
          if (c.id === selectedCustomer.id) {
            let newDeposit = c.depositBalance || 0;
            const newHistory = c.depositHistory ? [...c.depositHistory] : [];

            if (isDeposit) {
              newDeposit = Math.max(0, newDeposit - finalAmount);
              newHistory.unshift({
                id: 'dep-' + Date.now(),
                timestamp: invoiceDate.toISOString(),
                type: 'PAYMENT',
                amount: finalAmount,
                invoiceNumber,
                notes: `Pembayaran pesanan nota ${invoiceNumber}`,
                remainingBalance: newDeposit,
              });
            }

            const updatedCust: Customer = {
              ...c,
              totalTransactions: c.totalTransactions + 1,
              totalSpent: c.totalSpent + finalAmount,
              totalDebt: isKasbon ? c.totalDebt + finalAmount : c.totalDebt,
              depositBalance: newDeposit,
              depositHistory: newHistory,
            };
            saveCustomerToFirestore(updatedCust);
            return updatedCust;
          }
          return c;
        });
      });
    }

    return newTransaction;
  }, [
    cart,
    discountAmount,
    discountType,
    discountInput,
    storeSettings,
    paymentMethod,
    cashGiven,
    selectedCustomer,
    cartNotes,
    currentUser,
  ]);

  // 1. Cancel Entire Transaction (Pembatalan Seluruh Pesanan)
  const cancelTransaction = useCallback(
    (transactionId: string, reason: string, restockProducts: boolean = true) => {
      const trimmedReason = reason?.trim();
      if (!trimmedReason) {
        return { success: false, message: 'Keterangan alasan pembatalan wajib diisi.' };
      }

      const trx = transactions.find(t => t.id === transactionId);
      if (!trx) {
        return { success: false, message: 'Transaksi tidak ditemukan.' };
      }
      if (trx.status === 'BATAL') {
        return { success: false, message: 'Transaksi ini sudah berstatus BATAL sebelumnya.' };
      }

      const actorName = currentUser?.name || storeSettings.cashierName || 'Kasir';
      const cancelTime = new Date().toISOString();

      // Determine items and quantities to restock (account for any prior partial returns)
      const returnedItemRecords: ReturnedItemRecord[] = [];
      trx.items.forEach(item => {
        const prevReturnedQty = (trx.returnRecords || []).reduce((sum, rec) => {
          const matched = rec.items.find(ri => ri.cartItemId === item.id);
          return sum + (matched ? matched.returnedQuantity : 0);
        }, 0);
        const remainingQty = Math.max(0, item.quantity - prevReturnedQty);
        if (remainingQty > 0) {
          const refundSubtotal = remainingQty * item.finalPricePerUnit;
          const refundCost = remainingQty * item.finalCostPerUnit;
          returnedItemRecords.push({
            cartItemId: item.id,
            productId: item.productId,
            productName: item.productName,
            variantNames: item.selectedVariants.map(v => v.name).join(', '),
            returnedQuantity: remainingQty,
            pricePerUnit: item.finalPricePerUnit,
            costPerUnit: item.finalCostPerUnit,
            refundSubtotal,
            refundCost,
          });
        }
      });

      const netRefundAmount = Math.max(0, trx.finalAmount - (trx.totalReturnedAmount || 0));
      const netRefundCost = Math.max(0, trx.totalCost - (trx.totalReturnedCost || 0));

      const fullCancelRecord: ReturnRecord = {
        id: 'ret-' + Date.now(),
        timestamp: cancelTime,
        type: 'FULL_CANCEL',
        reason: trimmedReason,
        items: returnedItemRecords,
        totalRefundAmount: netRefundAmount,
        totalRefundCost: netRefundCost,
        refundMethod: trx.paymentMethod === 'SALDO_DEPOSIT' ? 'SALDO_DEPOSIT' : (trx.status === 'BELUM_LUNAS' ? 'POTONG_KASBON' : 'TUNAI'),
        restockProducts,
        processedBy: actorName,
      };

      const updatedTrx: Transaction = {
        ...trx,
        status: 'BATAL',
        cancellationReason: trimmedReason,
        cancelledAt: cancelTime,
        cancelledBy: actorName,
        totalReturnedAmount: trx.finalAmount,
        totalReturnedCost: trx.totalCost,
        returnRecords: [...(trx.returnRecords || []), fullCancelRecord],
      };

      // 1. Update Transaction
      setTransactions(prev => prev.map(t => (t.id === transactionId ? updatedTrx : t)));
      saveTransactionToFirestore(updatedTrx);

      // 2. Restock products if requested
      if (restockProducts && returnedItemRecords.length > 0) {
        setProducts(prevProducts => {
          return prevProducts.map(p => {
            const itemToRestore = returnedItemRecords.find(ri => ri.productId === p.id);
            if (itemToRestore) {
              const updatedProd = { ...p, stock: p.stock + itemToRestore.returnedQuantity };
              saveProductToFirestore(updatedProd);
              return updatedProd;
            }
            return p;
          });
        });
      }

      // 3. Customer balance adjustments
      if (trx.customerId) {
        setCustomers(prevCustomers => {
          return prevCustomers.map(c => {
            if (c.id === trx.customerId) {
              let newDeposit = c.depositBalance || 0;
              const newHistory = c.depositHistory ? [...c.depositHistory] : [];

              // If original payment was SALDO_DEPOSIT (or deposit was used), refund to deposit
              if (trx.paymentMethod === 'SALDO_DEPOSIT' || (trx.depositUsed && trx.depositUsed > 0)) {
                const depositRefund = trx.depositUsed || netRefundAmount;
                newDeposit += depositRefund;
                newHistory.unshift({
                  id: 'dep-' + Date.now(),
                  timestamp: cancelTime,
                  type: 'REFUND',
                  amount: depositRefund,
                  invoiceNumber: trx.invoiceNumber,
                  notes: `Pengembalian Saldo (Batal Nota ${trx.invoiceNumber}): ${trimmedReason}`,
                  remainingBalance: newDeposit,
                });
              }

              const nextTrxList = transactions.map(t => (t.id === transactionId ? updatedTrx : t));
              const newDebt = calculateCustomerTotalDebt(trx.customerId, nextTrxList);

              const newSpent = (trx.status === 'LUNAS' && trx.paymentMethod !== 'SALDO_DEPOSIT')
                ? Math.max(0, c.totalSpent - netRefundAmount)
                : c.totalSpent;

              const updatedCust: Customer = {
                ...c,
                totalTransactions: Math.max(0, c.totalTransactions - 1),
                totalSpent: newSpent,
                totalDebt: newDebt,
                depositBalance: newDeposit,
                depositHistory: newHistory,
              };
              saveCustomerToFirestore(updatedCust);
              return updatedCust;
            }
            return c;
          });
        });
      }

      return { success: true };
    },
    [transactions, currentUser, storeSettings]
  );

  // 2. Return Partial Transaction Items (Retur Sebagian Item Pesanan)
  const returnTransactionItems = useCallback(
    (
      transactionId: string,
      returnData: {
        reason: string;
        items: { cartItemId: string; returnedQuantity: number }[];
        refundMethod: 'TUNAI' | 'SALDO_DEPOSIT' | 'POTONG_KASBON' | 'TRANSFER';
        restockProducts: boolean;
      }
    ) => {
      const trimmedReason = returnData.reason?.trim();
      if (!trimmedReason) {
        return { success: false, message: 'Keterangan alasan retur wajib diisi.' };
      }

      const trx = transactions.find(t => t.id === transactionId);
      if (!trx) {
        return { success: false, message: 'Transaksi tidak ditemukan.' };
      }
      if (trx.status === 'BATAL') {
        return { success: false, message: 'Transaksi yang sudah BATAL tidak dapat diretur lagi.' };
      }

      if (!returnData.items || returnData.items.length === 0) {
        return { success: false, message: 'Silakan pilih minimal 1 item untuk diretur.' };
      }

      const actorName = currentUser?.name || storeSettings.cashierName || 'Kasir';
      const returnTime = new Date().toISOString();

      // Build returned item records and validate quantities
      const returnedItemRecords: ReturnedItemRecord[] = [];
      let totalRefundGross = 0;
      let totalRefundCost = 0;

      for (const reqItem of returnData.items) {
        if (reqItem.returnedQuantity <= 0) continue;
        const origItem = trx.items.find(i => i.id === reqItem.cartItemId);
        if (!origItem) continue;

        // Calculate how many were already returned
        const prevReturnedQty = (trx.returnRecords || []).reduce((sum, rec) => {
          const matched = rec.items.find(ri => ri.cartItemId === origItem.id);
          return sum + (matched ? matched.returnedQuantity : 0);
        }, 0);

        const availableToReturn = Math.max(0, origItem.quantity - prevReturnedQty);
        if (reqItem.returnedQuantity > availableToReturn) {
          return {
            success: false,
            message: `Jumlah retur untuk ${origItem.productName} (${reqItem.returnedQuantity}) melebihi sisa pesanan aktif (${availableToReturn}).`,
          };
        }

        const refundSub = reqItem.returnedQuantity * origItem.finalPricePerUnit;
        const refundC = reqItem.returnedQuantity * origItem.finalCostPerUnit;

        totalRefundGross += refundSub;
        totalRefundCost += refundC;

        returnedItemRecords.push({
          cartItemId: origItem.id,
          productId: origItem.productId,
          productName: origItem.productName,
          variantNames: origItem.selectedVariants.map(v => v.name).join(', '),
          returnedQuantity: reqItem.returnedQuantity,
          pricePerUnit: origItem.finalPricePerUnit,
          costPerUnit: origItem.finalCostPerUnit,
          refundSubtotal: refundSub,
          refundCost: refundC,
        });
      }

      if (returnedItemRecords.length === 0) {
        return { success: false, message: 'Tidak ada item yang dipilih untuk diretur.' };
      }

      // Pro-rate discount if transaction had discount
      let effectiveRefundAmount = totalRefundGross;
      if (trx.subtotal > 0 && trx.discount > 0) {
        const discountRatio = trx.discount / trx.subtotal;
        effectiveRefundAmount = Math.max(0, Math.round(totalRefundGross * (1 - discountRatio)));
      }
      // Pro-rate tax if tax was enabled on transaction
      if (trx.subtotal > 0 && trx.tax > 0) {
        const taxRate = trx.tax / (trx.subtotal - trx.discount);
        effectiveRefundAmount = Math.round(effectiveRefundAmount * (1 + taxRate));
      }

      const prevTotalReturned = trx.totalReturnedAmount || 0;
      const prevTotalReturnedCost = trx.totalReturnedCost || 0;
      const newTotalReturned = Math.min(trx.finalAmount, prevTotalReturned + effectiveRefundAmount);
      const newTotalReturnedCost = Math.min(trx.totalCost, prevTotalReturnedCost + totalRefundCost);

      // Check if all items across all records are now 100% returned
      let allFullyReturned = true;
      trx.items.forEach(item => {
        const totalItemReturned = (trx.returnRecords || []).reduce((sum, rec) => {
          const matched = rec.items.find(ri => ri.cartItemId === item.id);
          return sum + (matched ? matched.returnedQuantity : 0);
        }, 0) + (returnedItemRecords.find(ri => ri.cartItemId === item.id)?.returnedQuantity || 0);

        if (totalItemReturned < item.quantity) {
          allFullyReturned = false;
        }
      });

      const newStatus: TransactionStatus = allFullyReturned ? 'BATAL' : 'DIRETUR_SEBAGIAN';

      const returnRecord: ReturnRecord = {
        id: 'ret-' + Date.now(),
        timestamp: returnTime,
        type: allFullyReturned ? 'FULL_CANCEL' : 'PARTIAL_RETURN',
        reason: trimmedReason,
        items: returnedItemRecords,
        totalRefundAmount: effectiveRefundAmount,
        totalRefundCost,
        refundMethod: returnData.refundMethod,
        restockProducts: returnData.restockProducts,
        processedBy: actorName,
      };

      const updatedTrx: Transaction = {
        ...trx,
        status: newStatus,
        cancellationReason: allFullyReturned ? trimmedReason : trx.cancellationReason,
        cancelledAt: allFullyReturned ? returnTime : trx.cancelledAt,
        cancelledBy: allFullyReturned ? actorName : trx.cancelledBy,
        totalReturnedAmount: newTotalReturned,
        totalReturnedCost: newTotalReturnedCost,
        returnRecords: [...(trx.returnRecords || []), returnRecord],
      };

      // 1. Update Transaction
      setTransactions(prev => prev.map(t => (t.id === transactionId ? updatedTrx : t)));
      saveTransactionToFirestore(updatedTrx);

      // 2. Restock products if requested
      if (returnData.restockProducts && returnedItemRecords.length > 0) {
        setProducts(prevProducts => {
          return prevProducts.map(p => {
            const matchItems = returnedItemRecords.filter(ri => ri.productId === p.id);
            if (matchItems.length > 0) {
              const qtyToAdd = matchItems.reduce((s, mi) => s + mi.returnedQuantity, 0);
              const updatedProd = { ...p, stock: p.stock + qtyToAdd };
              saveProductToFirestore(updatedProd);
              return updatedProd;
            }
            return p;
          });
        });
      }

      // 3. Customer updates
      if (trx.customerId) {
        setCustomers(prevCustomers => {
          return prevCustomers.map(c => {
            if (c.id === trx.customerId) {
              let newDeposit = c.depositBalance || 0;
              const newHistory = c.depositHistory ? [...c.depositHistory] : [];

              if (returnData.refundMethod === 'SALDO_DEPOSIT' && c.customerType !== 'RESELLER') {
                newDeposit += effectiveRefundAmount;
                newHistory.unshift({
                  id: 'dep-' + Date.now(),
                  timestamp: returnTime,
                  type: 'REFUND',
                  amount: effectiveRefundAmount,
                  invoiceNumber: trx.invoiceNumber,
                  notes: `Pengembalian Saldo (Retur Item Nota ${trx.invoiceNumber}): ${trimmedReason}`,
                  remainingBalance: newDeposit,
                });
              }

              const nextTrxList = transactions.map(t => (t.id === transactionId ? updatedTrx : t));
              const newDebt = calculateCustomerTotalDebt(trx.customerId, nextTrxList);

              const newSpent = (trx.status === 'LUNAS' && returnData.refundMethod !== 'SALDO_DEPOSIT')
                ? Math.max(0, c.totalSpent - effectiveRefundAmount)
                : c.totalSpent;

              const updatedCust: Customer = {
                ...c,
                totalTransactions: allFullyReturned ? Math.max(0, c.totalTransactions - 1) : c.totalTransactions,
                totalSpent: newSpent,
                totalDebt: newDebt,
                depositBalance: newDeposit,
                depositHistory: newHistory,
              };
              saveCustomerToFirestore(updatedCust);
              return updatedCust;
            }
            return c;
          });
        });
      }

      return { success: true };
    },
    [transactions, currentUser, storeSettings]
  );

  // 3. Input Penjualan Susulan (Kemarin / Waktu Lampau)
  const addRetroactiveTransaction = useCallback(
    (data: {
      timestamp: string;
      items: CartItem[];
      paymentMethod: PaymentMethod;
      discountAmount?: number;
      discountType?: DiscountType;
      discountRate?: number;
      tax?: number;
      cashGiven?: number;
      selectedCustomer?: Customer | null;
      notes?: string;
      cashierName?: string;
      adjustStock?: boolean;
      invoiceNumber?: string;
    }): { success: boolean; transaction?: Transaction; message?: string } => {
      if (!data.items || data.items.length === 0) {
        return { success: false, message: 'Daftar item belanja masih kosong' };
      }

      const subtotal = data.items.reduce((sum, item) => sum + item.subtotal, 0);
      const totalCost = data.items.reduce((sum, item) => sum + item.subtotalCost, 0);
      const discountVal = data.discountAmount || 0;
      const taxVal = data.tax !== undefined ? data.tax : (storeSettings.enableTax ? (subtotal * storeSettings.taxRate) / 100 : 0);
      const finalAmount = Math.max(0, subtotal - discountVal + taxVal);
      const grossProfit = finalAmount - totalCost;

      const isDeposit = data.paymentMethod === 'SALDO_DEPOSIT';
      const isKasbon = data.paymentMethod === 'KASBON';
      const amountPaid = isKasbon ? 0 : (data.paymentMethod === 'TUNAI' ? (data.cashGiven || finalAmount) : finalAmount);
      const change = (data.paymentMethod === 'TUNAI' && (data.cashGiven || 0) > finalAmount) ? (data.cashGiven || 0) - finalAmount : 0;

      let remainingDepositAfter: number | undefined = undefined;
      if (isDeposit && data.selectedCustomer) {
        remainingDepositAfter = Math.max(0, (data.selectedCustomer.depositBalance || 0) - finalAmount);
      }

      const parsedDate = new Date(data.timestamp);
      const dateFormatted = isNaN(parsedDate.getTime())
        ? new Date().toISOString().slice(0, 10).replace(/-/g, '')
        : parsedDate.toISOString().slice(0, 10).replace(/-/g, '');
      const randCode = Math.floor(1000 + Math.random() * 9000);
      const invoiceNumber = data.invoiceNumber?.trim() || `WRG-${dateFormatted}-${randCode}`;

      const newTransaction: Transaction = {
        id: 'trx-retro-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        invoiceNumber,
        timestamp: isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString(),
        items: [...data.items],
        subtotal,
        discount: discountVal,
        discountType: data.discountType,
        discountRate: data.discountRate,
        tax: taxVal,
        finalAmount,
        totalCost,
        grossProfit,
        amountPaid,
        change,
        paymentMethod: data.paymentMethod,
        cashierName: data.cashierName || currentUser?.name || storeSettings.cashierName || 'Kasir',
        customerId: data.selectedCustomer?.id,
        customerName: data.selectedCustomer?.name || 'Pelanggan Umum',
        customerPhone: data.selectedCustomer?.phone,
        customerType: data.selectedCustomer?.customerType || 'UMUM',
        status: isKasbon ? 'BELUM_LUNAS' : 'LUNAS',
        depositUsed: isDeposit ? finalAmount : undefined,
        remainingDeposit: remainingDepositAfter,
        notes: data.notes,
        isRetroactive: true,
      };

      // 1. Add Transaction locally & in Firestore
      setTransactions(prev => {
        const next = [newTransaction, ...prev];
        return next.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      });
      saveTransactionToFirestore(newTransaction);

      // 2. Reduce stock if adjustStock is true
      if (data.adjustStock !== false) {
        setProducts(prevProducts => {
          return prevProducts.map(p => {
            const itemPurchased = data.items.find(ci => ci.productId === p.id);
            if (itemPurchased) {
              const remainingStock = Math.max(0, p.stock - itemPurchased.quantity);
              const updatedProd = { ...p, stock: remainingStock };
              saveProductToFirestore(updatedProd);
              return updatedProd;
            }
            return p;
          });
        });
      }

      // 3. Update Customer records
      if (data.selectedCustomer) {
        setCustomers(prevCustomers => {
          return prevCustomers.map(c => {
            if (c.id === data.selectedCustomer!.id) {
              let newDeposit = c.depositBalance || 0;
              const newHistory = c.depositHistory ? [...c.depositHistory] : [];

              if (isDeposit) {
                newDeposit = Math.max(0, newDeposit - finalAmount);
                newHistory.unshift({
                  id: 'dep-' + Date.now(),
                  timestamp: newTransaction.timestamp,
                  type: 'PAYMENT',
                  amount: finalAmount,
                  invoiceNumber,
                  notes: `Pembayaran pesanan susulan nota ${invoiceNumber}`,
                  remainingBalance: newDeposit,
                });
              }

              const updatedCust: Customer = {
                ...c,
                totalTransactions: c.totalTransactions + 1,
                totalSpent: c.totalSpent + finalAmount,
                totalDebt: isKasbon ? c.totalDebt + finalAmount : c.totalDebt,
                depositBalance: newDeposit,
                depositHistory: newHistory,
              };
              saveCustomerToFirestore(updatedCust);
              return updatedCust;
            }
            return c;
          });
        });
      }

      return { success: true, transaction: newTransaction };
    },
    [storeSettings, currentUser]
  );

  // 4. Edit / Update Data Penjualan (Kemarin / Transaksi Tersimpan)
  const updateTransaction = useCallback(
    (
      transactionId: string,
      updatedData: {
        timestamp?: string;
        invoiceNumber?: string;
        items?: CartItem[];
        paymentMethod?: PaymentMethod;
        discountAmount?: number;
        discountType?: DiscountType;
        discountRate?: number;
        tax?: number;
        cashGiven?: number;
        selectedCustomer?: Customer | null;
        notes?: string;
        cashierName?: string;
        adjustStockDifference?: boolean;
        editReason?: string;
      }
    ): { success: boolean; transaction?: Transaction; message?: string } => {
      const existingTrx = transactions.find(t => t.id === transactionId);
      if (!existingTrx) {
        return { success: false, message: 'Transaksi tidak ditemukan' };
      }

      const items = updatedData.items || existingTrx.items;
      if (!items || items.length === 0) {
        return { success: false, message: 'Transaksi harus memiliki minimal 1 item menu' };
      }

      const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
      const totalCost = items.reduce((sum, item) => sum + item.subtotalCost, 0);
      const discountVal = updatedData.discountAmount !== undefined ? updatedData.discountAmount : existingTrx.discount;
      const taxVal = updatedData.tax !== undefined ? updatedData.tax : existingTrx.tax;
      const finalAmount = Math.max(0, subtotal - discountVal + taxVal);
      const grossProfit = finalAmount - totalCost;

      const paymentMethod = updatedData.paymentMethod || existingTrx.paymentMethod;
      const isDeposit = paymentMethod === 'SALDO_DEPOSIT';
      const isKasbon = paymentMethod === 'KASBON';
      const cashGiven = updatedData.cashGiven !== undefined ? updatedData.cashGiven : existingTrx.amountPaid;
      const amountPaid = isKasbon ? 0 : (paymentMethod === 'TUNAI' ? (cashGiven || finalAmount) : finalAmount);
      const change = (paymentMethod === 'TUNAI' && cashGiven > finalAmount) ? cashGiven - finalAmount : 0;

      const customerId = updatedData.selectedCustomer !== undefined ? (updatedData.selectedCustomer?.id) : existingTrx.customerId;
      const customerName = updatedData.selectedCustomer !== undefined ? (updatedData.selectedCustomer?.name || 'Pelanggan Umum') : existingTrx.customerName;
      const customerPhone = updatedData.selectedCustomer !== undefined ? updatedData.selectedCustomer?.phone : existingTrx.customerPhone;
      const customerType = updatedData.selectedCustomer !== undefined ? (updatedData.selectedCustomer?.customerType || 'UMUM') : existingTrx.customerType;

      const updatedTrx: Transaction = {
        ...existingTrx,
        invoiceNumber: updatedData.invoiceNumber?.trim() || existingTrx.invoiceNumber,
        timestamp: updatedData.timestamp || existingTrx.timestamp,
        items: [...items],
        subtotal,
        discount: discountVal,
        discountType: updatedData.discountType !== undefined ? updatedData.discountType : existingTrx.discountType,
        discountRate: updatedData.discountRate !== undefined ? updatedData.discountRate : existingTrx.discountRate,
        tax: taxVal,
        finalAmount,
        totalCost,
        grossProfit,
        amountPaid,
        change,
        paymentMethod,
        cashierName: updatedData.cashierName || existingTrx.cashierName,
        customerId,
        customerName,
        customerPhone,
        customerType,
        status: isKasbon ? 'BELUM_LUNAS' : (existingTrx.status === 'BATAL' ? 'BATAL' : (existingTrx.status === 'DIRETUR_SEBAGIAN' ? 'DIRETUR_SEBAGIAN' : 'LUNAS')),
        notes: updatedData.notes !== undefined ? updatedData.notes : existingTrx.notes,
        editedAt: new Date().toISOString(),
        editedBy: currentUser?.name || 'Admin',
        editReason: updatedData.editReason,
      };

      // 1. Update in state & Firestore
      setTransactions(prev => {
        const next = prev.map(t => (t.id === transactionId ? updatedTrx : t));
        return next.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      });
      saveTransactionToFirestore(updatedTrx);

      // 2. Adjust Stock differences if requested
      if (updatedData.adjustStockDifference !== false && existingTrx.status !== 'BATAL') {
        const oldQtyMap = new Map<string, number>();
        existingTrx.items.forEach(i => {
          oldQtyMap.set(i.productId, (oldQtyMap.get(i.productId) || 0) + i.quantity);
        });

        const newQtyMap = new Map<string, number>();
        items.forEach(i => {
          newQtyMap.set(i.productId, (newQtyMap.get(i.productId) || 0) + i.quantity);
        });

        const affectedProductIds = new Set([...Array.from(oldQtyMap.keys()), ...Array.from(newQtyMap.keys())]);

        setProducts(prevProducts => {
          return prevProducts.map(p => {
            if (affectedProductIds.has(p.id)) {
              const oldQty = oldQtyMap.get(p.id) || 0;
              const newQty = newQtyMap.get(p.id) || 0;
              const deltaQty = newQty - oldQty;
              const updatedStock = Math.max(0, p.stock - deltaQty);
              const updatedProd = { ...p, stock: updatedStock };
              saveProductToFirestore(updatedProd);
              return updatedProd;
            }
            return p;
          });
        });
      }

      // 3. Adjust Customer records if customer attached
      const oldCustomerId = existingTrx.customerId;
      const newCustomerId = customerId;
      const amountDiff = finalAmount - existingTrx.finalAmount;

      const nextTrxList = transactions.map(t => (t.id === transactionId ? updatedTrx : t));

      if (oldCustomerId && oldCustomerId === newCustomerId) {
        setCustomers(prevCustomers => {
          return prevCustomers.map(c => {
            if (c.id === newCustomerId) {
              const updatedCust = {
                ...c,
                totalSpent: Math.max(0, c.totalSpent + amountDiff),
                totalDebt: calculateCustomerTotalDebt(newCustomerId, nextTrxList),
              };
              saveCustomerToFirestore(updatedCust);
              return updatedCust;
            }
            return c;
          });
        });
      } else {
        if (oldCustomerId) {
          setCustomers(prevCustomers => {
            return prevCustomers.map(c => {
              if (c.id === oldCustomerId) {
                const updatedCust = {
                  ...c,
                  totalTransactions: Math.max(0, c.totalTransactions - 1),
                  totalSpent: Math.max(0, c.totalSpent - existingTrx.finalAmount),
                  totalDebt: calculateCustomerTotalDebt(oldCustomerId, nextTrxList),
                };
                saveCustomerToFirestore(updatedCust);
                return updatedCust;
              }
              return c;
            });
          });
        }
        if (newCustomerId) {
          setCustomers(prevCustomers => {
            return prevCustomers.map(c => {
              if (c.id === newCustomerId) {
                const updatedCust = {
                  ...c,
                  totalTransactions: c.totalTransactions + 1,
                  totalSpent: c.totalSpent + finalAmount,
                  totalDebt: calculateCustomerTotalDebt(newCustomerId, nextTrxList),
                };
                saveCustomerToFirestore(updatedCust);
                return updatedCust;
              }
              return c;
            });
          });
        }
      }

      return { success: true, transaction: updatedTrx };
    },
    [transactions, currentUser]
  );

  // 5. Delete Transaction (Admin / Owner)
  const deleteTransaction = useCallback(
    (transactionId: string, revertStock: boolean = true): { success: boolean; message?: string } => {
      const existingTrx = transactions.find(t => t.id === transactionId);
      if (!existingTrx) {
        return { success: false, message: 'Transaksi tidak ditemukan' };
      }

      if (revertStock && existingTrx.status !== 'BATAL') {
        setProducts(prevProducts => {
          return prevProducts.map(p => {
            const item = existingTrx.items.find(i => i.productId === p.id);
            if (item) {
              const updatedProd = { ...p, stock: p.stock + item.quantity };
              saveProductToFirestore(updatedProd);
              return updatedProd;
            }
            return p;
          });
        });
      }

      if (existingTrx.customerId) {
        const remainingTrxList = transactions.filter(t => t.id !== transactionId);
        setCustomers(prevCustomers => {
          return prevCustomers.map(c => {
            if (c.id === existingTrx.customerId) {
              const updatedCust = {
                ...c,
                totalTransactions: Math.max(0, c.totalTransactions - 1),
                totalSpent: Math.max(0, c.totalSpent - existingTrx.finalAmount),
                totalDebt: calculateCustomerTotalDebt(existingTrx.customerId!, remainingTrxList),
              };
              saveCustomerToFirestore(updatedCust);
              return updatedCust;
            }
            return c;
          });
        });
      }

      setTransactions(prev => prev.filter(t => t.id !== transactionId));
      deleteTransactionFromFirestore(transactionId);

      return { success: true };
    },
    [transactions]
  );

  // Product CRUD
  const addProduct = useCallback((newProdData: Omit<Product, 'id'>) => {
    const newProduct: Product = {
      ...newProdData,
      id: 'prod-' + Date.now(),
    };
    setProducts(prev => [newProduct, ...prev]);
    saveProductToFirestore(newProduct);
  }, []);

  const updateProduct = useCallback((id: string, updatedData: Partial<Product>) => {
    setProducts(prev =>
      prev.map(p => {
        if (p.id === id) {
          const updated = { ...p, ...updatedData };
          saveProductToFirestore(updated);
          return updated;
        }
        return p;
      })
    );
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id));
    deleteProductFromFirestore(id);
  }, []);

  // Category CRUD
  const addCategory = useCallback((categoryData: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): { success: boolean; category?: Category; message?: string } => {
    const trimmedName = categoryData.name.trim();
    if (!trimmedName) {
      return { success: false, message: 'Nama kategori tidak boleh kosong.' };
    }

    const exists = categories.some(c => c.name.trim().toLowerCase() === trimmedName.toLowerCase());
    if (exists) {
      return { success: false, message: `Kategori "${trimmedName}" sudah ada.` };
    }

    const newCategory: Category = {
      ...categoryData,
      id: 'cat-' + Date.now(),
      name: trimmedName,
      icon: categoryData.icon || '🏷️',
      color: categoryData.color || 'blue',
      description: categoryData.description || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setCategories(prev => [...prev, newCategory]);
    saveCategoryToFirestore(newCategory);
    return { success: true, category: newCategory, message: `Kategori "${newCategory.name}" berhasil ditambahkan.` };
  }, [categories]);

  const updateCategory = useCallback((id: string, updatedData: Partial<Category>, updateLinkedProducts: boolean = true): { success: boolean; message?: string } => {
    const target = categories.find(c => c.id === id);
    if (!target) {
      return { success: false, message: 'Kategori tidak ditemukan.' };
    }

    if (updatedData.name) {
      const trimmed = updatedData.name.trim();
      if (!trimmed) {
        return { success: false, message: 'Nama kategori tidak boleh kosong.' };
      }
      const duplicate = categories.some(c => c.id !== id && c.name.trim().toLowerCase() === trimmed.toLowerCase());
      if (duplicate) {
        return { success: false, message: `Kategori dengan nama "${trimmed}" sudah ada.` };
      }
    }

    const oldName = target.name;
    const newName = updatedData.name ? updatedData.name.trim() : oldName;

    const updatedCategory: Category = {
      ...target,
      ...updatedData,
      name: newName,
      updatedAt: new Date().toISOString(),
    };

    setCategories(prev => prev.map(c => (c.id === id ? updatedCategory : c)));
    saveCategoryToFirestore(updatedCategory);

    // If name changed and updateLinkedProducts is true, cascade to products
    if (oldName !== newName && updateLinkedProducts) {
      setProducts(prev => {
        const updated = prev.map(p => {
          if (p.category === oldName) {
            const up: Product = { ...p, category: newName as any };
            saveProductToFirestore(up);
            return up;
          }
          return p;
        });
        return updated;
      });
    }

    return { success: true, message: `Kategori "${newName}" berhasil diperbarui.` };
  }, [categories]);

  const deleteCategory = useCallback((id: string, reassignToCategoryName?: string): { success: boolean; message?: string } => {
    const target = categories.find(c => c.id === id);
    if (!target) {
      return { success: false, message: 'Kategori tidak ditemukan.' };
    }

    if (categories.length <= 1) {
      return { success: false, message: 'Minimal harus ada 1 kategori di toko.' };
    }

    const catName = target.name;
    const affectedProducts = products.filter(p => p.category === catName);

    if (affectedProducts.length > 0) {
      const fallbackTarget = reassignToCategoryName || (categories.find(c => c.id !== id)?.name || 'Lainnya');
      setProducts(prev => {
        const updated = prev.map(p => {
          if (p.category === catName) {
            const up: Product = { ...p, category: fallbackTarget as any };
            saveProductToFirestore(up);
            return up;
          }
          return p;
        });
        return updated;
      });
    }

    setCategories(prev => prev.filter(c => c.id !== id));
    deleteCategoryFromFirestore(id);
    return { success: true, message: `Kategori "${catName}" berhasil dihapus.` };
  }, [categories, products]);

  const updateStock = useCallback((productId: string, newStock: number) => {
    setProducts(prev =>
      prev.map(p => {
        if (p.id === productId) {
          const updated = { ...p, stock: Math.max(0, newStock) };
          saveProductToFirestore(updated);
          return updated;
        }
        return p;
      })
    );
  }, []);

  const toggleArchiveProduct = useCallback((productId: string) => {
    setProducts(prev =>
      prev.map(p => {
        if (p.id === productId) {
          const newArchived = !p.isArchived;
          const updated = {
            ...p,
            isArchived: newArchived,
            isAvailable: newArchived ? false : p.isAvailable,
          };
          saveProductToFirestore(updated);
          return updated;
        }
        return p;
      })
    );
  }, []);

  // Expense CRUD
  const addExpense = useCallback((expenseData: Omit<Expense, 'id'>) => {
    const newExpense: Expense = {
      ...expenseData,
      id: 'exp-' + Date.now(),
    };
    setExpenses(prev => [newExpense, ...prev]);
    saveExpenseToFirestore(newExpense);
  }, []);

  const updateExpense = useCallback((id: string, updatedData: Partial<Expense>) => {
    setExpenses(prev =>
      prev.map(e => {
        if (e.id === id) {
          const updated = { ...e, ...updatedData };
          saveExpenseToFirestore(updated);
          return updated;
        }
        return e;
      })
    );
  }, []);

  const markExpensesAsNotDuplicate = useCallback((ids: string[], isNotDuplicate: boolean = true) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const verifiedAt = isNotDuplicate ? new Date().toISOString() : undefined;
    setExpenses(prev =>
      prev.map(e =>
        idSet.has(e.id)
          ? { ...e, isNotDuplicate, verifiedNotDuplicateAt: verifiedAt }
          : e
      )
    );
    markExpensesNotDuplicateInFirestore(ids, isNotDuplicate, verifiedAt);
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setExpenses(prev => prev.filter(e => e.id !== id));
    deleteExpenseFromFirestore(id);
  }, []);

  // Customer CRUD
  const addCustomer = useCallback((customerData: Omit<Customer, 'id' | 'totalTransactions' | 'totalSpent' | 'totalDebt' | 'createdAt' | 'depositHistory'> & { depositHistory?: DepositRecord[] }): Customer => {
    const initDeposit = customerData.depositBalance || 0;
    const initHistory: DepositRecord[] = customerData.depositHistory || (initDeposit > 0 ? [{
      id: 'dep-' + Date.now(),
      timestamp: new Date().toISOString(),
      type: 'TOPUP',
      amount: initDeposit,
      paymentMethod: 'TUNAI',
      notes: 'Saldo Deposit Awal Registrasi Pelanggan',
      remainingBalance: initDeposit,
    }] : []);

    const newCust: Customer = {
      ...customerData,
      id: 'cust-' + Date.now(),
      customerType: customerData.customerType || 'UMUM',
      totalTransactions: 0,
      totalSpent: 0,
      totalDebt: 0,
      depositBalance: initDeposit,
      depositHistory: initHistory,
      createdAt: new Date().toISOString(),
    };
    setCustomers(prev => [newCust, ...prev]);
    saveCustomerToFirestore(newCust);
    return newCust;
  }, []);

  const updateCustomer = useCallback((id: string, updatedData: Partial<Customer>) => {
    setCustomers(prev =>
      prev.map(c => {
        if (c.id === id) {
          const updated = { ...c, ...updatedData };
          saveCustomerToFirestore(updated);
          return updated;
        }
        return c;
      })
    );
  }, []);

  const deleteCustomer = useCallback((id: string) => {
    setCustomers(prev => prev.filter(c => c.id !== id));
    deleteCustomerFromFirestore(id);
  }, []);

  const topUpCustomerDeposit = useCallback((
    customerId: string,
    amount: number,
    paymentMethod: 'TUNAI' | 'TRANSFER' | 'QRIS' = 'TUNAI',
    notes?: string
  ) => {
    setCustomers(prev =>
      prev.map(c => {
        if (c.id === customerId) {
          const newDeposit = (c.depositBalance || 0) + amount;
          const record: DepositRecord = {
            id: 'dep-' + Date.now(),
            timestamp: new Date().toISOString(),
            type: 'TOPUP',
            amount,
            paymentMethod,
            notes: notes || 'Top-Up Saldo Deposit Pelanggan',
            remainingBalance: newDeposit,
          };
          const updatedCust: Customer = {
            ...c,
            depositBalance: newDeposit,
            depositHistory: [record, ...(c.depositHistory || [])],
          };
          saveCustomerToFirestore(updatedCust);
          return updatedCust;
        }
        return c;
      })
    );
  }, []);

  const cancelCustomerDeposit = useCallback((params: {
    customerId: string;
    amount: number;
    depositRecordId?: string;
    reason?: string;
    refundMethod?: 'TUNAI' | 'TRANSFER' | 'QRIS';
    notes?: string;
  }) => {
    const { customerId, amount, depositRecordId, reason, refundMethod = 'TUNAI', notes } = params;
    let result = { success: false, message: 'Pelanggan tidak ditemukan.', remainingDeposit: 0 };

    setCustomers(prev =>
      prev.map(c => {
        if (c.id === customerId) {
          const currentBal = c.depositBalance || 0;

          if (amount <= 0) {
            result = {
              success: false,
              message: 'Nominal pembatalan harus lebih besar dari Rp 0.',
              remainingDeposit: currentBal,
            };
            return c;
          }

          if (currentBal < amount) {
            result = {
              success: false,
              message: `Saldo deposit pelanggan saat ini (${formatRupiah(currentBal)}) tidak mencukupi untuk membatalkan ${formatRupiah(amount)}.`,
              remainingDeposit: currentBal,
            };
            return c;
          }

          const newDeposit = Math.max(0, currentBal - amount);
          const history = c.depositHistory ? [...c.depositHistory] : [];

          // If a specific depositRecordId was targeted, mark it as cancelled
          if (depositRecordId) {
            const targetIdx = history.findIndex(r => r.id === depositRecordId);
            if (targetIdx !== -1) {
              history[targetIdx] = {
                ...history[targetIdx],
                isCancelled: true,
                cancelledAt: new Date().toISOString(),
                cancelledBy: currentUser?.name || storeSettings.cashierName,
                cancelReason: reason || 'Dibatalkan oleh kasir',
              };
            }
          }

          const cancelRecord: DepositRecord = {
            id: 'dep-cancel-' + Date.now(),
            timestamp: new Date().toISOString(),
            type: 'CANCEL_TOPUP',
            amount,
            paymentMethod: refundMethod,
            notes: notes || (reason ? `Pembatalan Deposit: ${reason}` : 'Pembatalan Saldo Deposit'),
            remainingBalance: newDeposit,
            balanceAfter: newDeposit,
            referenceDepositId: depositRecordId,
            cancelReason: reason,
            cancelledBy: currentUser?.name || storeSettings.cashierName,
          };

          const updatedCust: Customer = {
            ...c,
            depositBalance: newDeposit,
            depositHistory: [cancelRecord, ...history],
          };

          saveCustomerToFirestore(updatedCust);

          result = {
            success: true,
            message: `Deposit sebesar ${formatRupiah(amount)} berhasil dibatalkan. Sisa saldo pelanggan: ${formatRupiah(newDeposit)}.`,
            remainingDeposit: newDeposit,
          };

          return updatedCust;
        }
        return c;
      })
    );

    return result;
  }, [currentUser, storeSettings]);

  const settleCustomerDebt = useCallback((customerId: string, amount: number, notes?: string) => {
    if (amount <= 0) return;

    let updatedTransactionsList: Transaction[] = [];

    // Distribute settlement chronologically (oldest unpaid invoice first)
    setTransactions(prev => {
      let remainingToSettle = amount;

      // Identify unpaid transaction IDs in chronological order (oldest first)
      const unpaidChronological = [...prev]
        .filter(t => t.customerId === customerId && getTransactionRemainingDebt(t) > 0)
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      // Track how much to pay per transaction
      const payMap = new Map<string, number>();
      for (const trx of unpaidChronological) {
        if (remainingToSettle <= 0) break;
        const billRemaining = getTransactionRemainingDebt(trx);
        if (billRemaining > 0) {
          const payForThis = Math.min(remainingToSettle, billRemaining);
          payMap.set(trx.id, payForThis);
          remainingToSettle -= payForThis;
        }
      }

      const next = prev.map(trx => {
        const payForThis = payMap.get(trx.id);
        if (payForThis && payForThis > 0) {
          const billRemaining = getTransactionRemainingDebt(trx);
          const newRemaining = Math.max(0, billRemaining - payForThis);
          const isNowLunas = newRemaining === 0;
          const updatedTrx: Transaction = {
            ...trx,
            status: isNowLunas ? 'LUNAS' : (trx.status === 'DIRETUR_SEBAGIAN' ? 'DIRETUR_SEBAGIAN' : 'BELUM_LUNAS'),
            amountPaid: (trx.amountPaid || 0) + payForThis,
            paymentHistory: [
              ...(trx.paymentHistory || []),
              {
                id: 'pay-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
                date: new Date().toISOString(),
                amount: payForThis,
                paymentMethod: 'TUNAI',
                notes: notes || `Pelunasan Kasbon Pelanggan (${isNowLunas ? 'Lunas' : 'Sebagian'})`,
                remainingAmountAfter: newRemaining,
                receivedBy: currentUser?.name || storeSettings.cashierName,
              },
            ],
          };
          saveTransactionToFirestore(updatedTrx);
          return updatedTrx;
        }
        return trx;
      });

      updatedTransactionsList = next;
      return next;
    });

    // Update customer debt matching exact recalculated debt from updated transactions
    setCustomers(prev =>
      prev.map(c => {
        if (c.id === customerId) {
          const targetTrxList = updatedTransactionsList.length > 0 ? updatedTransactionsList : transactions;
          const recalculatedDebt = calculateCustomerTotalDebt(customerId, targetTrxList);
          const updatedCust = { ...c, totalDebt: recalculatedDebt };
          saveCustomerToFirestore(updatedCust);
          return updatedCust;
        }
        return c;
      })
    );
  }, [currentUser, storeSettings, transactions]);

  const settleTransactionDebt = useCallback((
    transactionId: string,
    amount: number,
    notes?: string,
    paymentMethod: 'TUNAI' | 'TRANSFER' | 'SALDO_DEPOSIT' | 'LAINNYA' = 'TUNAI',
    paymentDate?: string
  ) => {
    let result = { success: false, message: 'Transaksi tidak ditemukan', remaining: 0 };

    const targetTrx = transactions.find(t => t.id === transactionId);
    if (!targetTrx) return result;

    const currentRemaining = getTransactionRemainingDebt(targetTrx);

    if (currentRemaining <= 0) {
      return { success: false, message: 'Nota tagihan ini sudah lunas sebelumnya.', remaining: 0 };
    }

    if (amount <= 0) {
      return { success: false, message: 'Nominal pembayaran harus lebih dari 0.', remaining: currentRemaining };
    }

    const payAmount = Math.min(amount, currentRemaining);
    const newRemaining = Math.max(0, currentRemaining - payAmount);
    const isNowFullyPaid = newRemaining === 0;
    const finalPaymentDate = paymentDate || new Date().toISOString();

    const newPayment: PaymentRecord = {
      id: 'pay-' + Date.now(),
      date: finalPaymentDate,
      amount: payAmount,
      paymentMethod,
      notes: notes || `Pembayaran Nota ${targetTrx.invoiceNumber} (${isNowFullyPaid ? 'Lunas' : 'Sebagian/Cicilan'})`,
      remainingAmountAfter: newRemaining,
      receivedBy: currentUser?.name || storeSettings.cashierName,
    };

    const updatedTrx: Transaction = {
      ...targetTrx,
      status: isNowFullyPaid ? 'LUNAS' : (targetTrx.status === 'DIRETUR_SEBAGIAN' ? 'DIRETUR_SEBAGIAN' : 'BELUM_LUNAS'),
      amountPaid: (targetTrx.amountPaid || 0) + payAmount,
      paymentHistory: [...(targetTrx.paymentHistory || []), newPayment],
    };

    // 1. Update Transaction state & Firestore
    const nextTransactions = transactions.map(t => (t.id === transactionId ? updatedTrx : t));
    setTransactions(nextTransactions);
    saveTransactionToFirestore(updatedTrx);

    // 2. Update Customer state & Firestore with exact recalculated debt across all transactions
    if (targetTrx.customerId) {
      const custId = targetTrx.customerId;
      const recalculatedDebt = calculateCustomerTotalDebt(custId, nextTransactions);

      setCustomers(cPrev =>
        cPrev.map(c => {
          if (c.id === custId) {
            let updatedDeposit = c.depositBalance || 0;
            const depositHistory = c.depositHistory ? [...c.depositHistory] : [];

            if (paymentMethod === 'SALDO_DEPOSIT') {
              updatedDeposit = Math.max(0, updatedDeposit - payAmount);
              depositHistory.unshift({
                id: 'dep-' + Date.now(),
                timestamp: finalPaymentDate,
                type: 'USAGE',
                amount: payAmount,
                notes: `Bayar Kasbon Nota ${targetTrx.invoiceNumber}`,
                remainingBalance: updatedDeposit,
              });
            }

            const updatedCust: Customer = {
              ...c,
              totalDebt: recalculatedDebt,
              depositBalance: updatedDeposit,
              depositHistory: depositHistory,
            };
            saveCustomerToFirestore(updatedCust);
            return updatedCust;
          }
          return c;
        })
      );
    }

    result = {
      success: true,
      message: isNowFullyPaid
        ? `Pembayaran Rp ${payAmount.toLocaleString('id-ID')} berhasil. Nota ${targetTrx.invoiceNumber} LUNAS!`
        : `Pembayaran Rp ${payAmount.toLocaleString('id-ID')} berhasil dicatat. Sisa tagihan nota: Rp ${newRemaining.toLocaleString('id-ID')}.`,
      remaining: newRemaining,
    };

    return result;
  }, [transactions, currentUser, storeSettings]);

  // Recalculate & sync a specific customer's total debt from non-cancelled transactions
  const syncCustomerDebt = useCallback((customerId: string) => {
    const calculatedDebt = calculateCustomerTotalDebt(customerId, transactions);

    setCustomers(prev =>
      prev.map(c => {
        if (c.id === customerId) {
          const updatedCust = { ...c, totalDebt: calculatedDebt };
          saveCustomerToFirestore(updatedCust);
          return updatedCust;
        }
        return c;
      })
    );

    return { success: true, recalculatedDebt: calculatedDebt };
  }, [transactions]);

  // Recalculate & sync all customers' total debt from non-cancelled transactions
  const syncAllCustomerDebts = useCallback(() => {
    let fixedCount = 0;
    setCustomers(prev =>
      prev.map(c => {
        const calculatedDebt = calculateCustomerTotalDebt(c.id, transactions);

        if ((c.totalDebt || 0) !== calculatedDebt) {
          fixedCount++;
          const updatedCust = { ...c, totalDebt: calculatedDebt };
          saveCustomerToFirestore(updatedCust);
          return updatedCust;
        }
        return c;
      })
    );

    return { success: true, fixedCount };
  }, [transactions]);

  // Auto-reconciliation: ensure customer totalDebt always matches real calculated debt from transactions
  useEffect(() => {
    if (customers.length === 0 || transactions.length === 0) return;
    const hasDiscrepancy = customers.some(
      c => (c.totalDebt || 0) !== calculateCustomerTotalDebt(c.id, transactions)
    );
    if (hasDiscrepancy) {
      syncAllCustomerDebts();
    }
  }, [customers, transactions, syncAllCustomerDebts]);

  // Shopping Items CRUD
  const addShoppingItem = useCallback((itemData: Omit<ShoppingItem, 'id' | 'createdAt'>): ShoppingItem => {
    const shoppingDate = itemData.shoppingDate || new Date().toISOString().slice(0, 10);
    const hasActualPrice = itemData.actualPrice !== undefined && itemData.actualPrice !== null && itemData.actualPrice > 0;
    
    let expenseId = itemData.expenseId;
    let isRecorded = itemData.isRecordedToExpense || false;
    let status = itemData.status || (hasActualPrice ? 'PURCHASED' : 'PENDING');

    // Otomatis masukkan ke Pengeluaran Kas setelah harga realisasi di-input
    if (hasActualPrice) {
      status = 'PURCHASED';
      isRecorded = true;
      const newExpenseId = 'exp-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
      const newExpense: Expense = {
        id: newExpenseId,
        title: `Belanja Bahan: ${itemData.name} (${itemData.quantity} ${itemData.unit || 'item'})`,
        category: 'Belanja Bahan Baku',
        amount: itemData.actualPrice!,
        paymentMethod: 'TUNAI',
        timestamp: `${shoppingDate}T${new Date().toISOString().slice(11, 19)}.000Z`,
        recipient: itemData.supplierLocation || undefined,
        cashierName: currentUser?.name || storeSettings.cashierName,
        notes: itemData.supplierLocation
          ? `Dibeli di ${itemData.supplierLocation}. Tanggal: ${shoppingDate}. Realisasi: Rp ${itemData.actualPrice!.toLocaleString('id-ID')}. ${itemData.notes || ''}`
          : `Tanggal: ${shoppingDate}. Realisasi: Rp ${itemData.actualPrice!.toLocaleString('id-ID')}. ${itemData.notes || ''}`,
      };
      setExpenses(expList => [newExpense, ...expList]);
      saveExpenseToFirestore(newExpense);
      expenseId = newExpenseId;
    }

    const newItem: ShoppingItem = {
      ...itemData,
      id: 'shop-' + Date.now(),
      createdAt: new Date().toISOString(),
      shoppingDate,
      isArchived: itemData.isArchived || false,
      status,
      isRecordedToExpense: isRecorded,
      expenseId,
      purchasedAt: status === 'PURCHASED' ? new Date().toISOString() : undefined,
      purchasedBy: status === 'PURCHASED' ? (currentUser?.name || storeSettings.cashierName) : undefined,
      createdBy: currentUser?.name || storeSettings.cashierName,
    };
    setShoppingItems(prev => [newItem, ...prev]);
    saveShoppingItemToFirestore(newItem);
    return newItem;
  }, [currentUser, storeSettings]);

  const updateShoppingItem = useCallback((id: string, updatedData: Partial<ShoppingItem>) => {
    const item = shoppingItems.find(s => s.id === id);
    if (!item) return;

    const finalActualPrice = updatedData.actualPrice !== undefined ? updatedData.actualPrice : item.actualPrice;
    const finalShoppingDate = updatedData.shoppingDate || item.shoppingDate || new Date().toISOString().slice(0, 10);

    let finalExpenseId = updatedData.expenseId !== undefined ? updatedData.expenseId : item.expenseId;
    let finalIsRecorded = updatedData.isRecordedToExpense !== undefined ? updatedData.isRecordedToExpense : item.isRecordedToExpense;
    let finalStatus = updatedData.status || item.status;

    // Otomatis masukkan ke Pengeluaran Kas setelah harga realisasi di-input
    if (finalActualPrice !== undefined && finalActualPrice !== null && finalActualPrice > 0) {
      finalStatus = 'PURCHASED';
      finalIsRecorded = true;

      const resolvedNotes = updatedData.notes !== undefined ? updatedData.notes : item.notes;
      const resolvedLocation = updatedData.supplierLocation !== undefined ? updatedData.supplierLocation : item.supplierLocation;
      const expenseNotes = resolvedLocation
        ? `Dibeli di ${resolvedLocation}. Tanggal: ${finalShoppingDate}. Realisasi: Rp ${finalActualPrice.toLocaleString('id-ID')}. ${resolvedNotes || ''}`
        : `Tanggal: ${finalShoppingDate}. Realisasi: Rp ${finalActualPrice.toLocaleString('id-ID')}. ${resolvedNotes || ''}`;
      const expenseTitle = `Belanja Bahan: ${updatedData.name || item.name} (${updatedData.quantity || item.quantity} ${updatedData.unit || item.unit || 'item'})`;

      const existingExpense = finalExpenseId ? expenses.find(e => e.id === finalExpenseId) : undefined;
      if (existingExpense) {
        updateExpense(existingExpense.id, {
          amount: finalActualPrice,
          title: expenseTitle,
          category: 'Belanja Bahan Baku',
          notes: expenseNotes,
        });
      } else {
        const newExpenseId = `exp-item-${item.id}`;
        const newExpense: Expense = {
          id: newExpenseId,
          title: expenseTitle,
          category: 'Belanja Bahan Baku',
          amount: finalActualPrice,
          paymentMethod: 'TUNAI',
          timestamp: `${finalShoppingDate}T${new Date().toISOString().slice(11, 19)}.000Z`,
          recipient: resolvedLocation || undefined,
          cashierName: currentUser?.name || storeSettings.cashierName,
          notes: expenseNotes,
        };
        setExpenses(expList => {
          const exists = expList.some(e => e.id === newExpenseId);
          return exists ? expList.map(e => (e.id === newExpenseId ? newExpense : e)) : [newExpense, ...expList];
        });
        saveExpenseToFirestore(newExpense);
        finalExpenseId = newExpenseId;
      }
    }

    const updated: ShoppingItem = {
      ...item,
      ...updatedData,
      actualPrice: finalActualPrice,
      status: finalStatus,
      isRecordedToExpense: finalIsRecorded,
      expenseId: finalExpenseId,
      purchasedAt: finalStatus === 'PURCHASED' ? (item.purchasedAt || new Date().toISOString()) : item.purchasedAt,
      purchasedBy: finalStatus === 'PURCHASED' ? (item.purchasedBy || currentUser?.name || storeSettings.cashierName) : item.purchasedBy,
    };

    setShoppingItems(prev => prev.map(s => (s.id === id ? updated : s)));
    saveShoppingItemToFirestore(updated);
  }, [shoppingItems, expenses, currentUser, storeSettings, updateExpense]);

  const deleteShoppingItem = useCallback((id: string) => {
    setShoppingItems(prev => prev.filter(item => item.id !== id));
    deleteShoppingItemFromFirestore(id);
  }, []);

  const toggleShoppingItemStatus = useCallback((id: string, newStatus?: ShoppingItemStatus) => {
    const item = shoppingItems.find(s => s.id === id);
    if (!item) return;

    const nextStatus = newStatus || (item.status === 'PURCHASED' ? 'PENDING' : 'PURCHASED');
    const isNowPurchased = nextStatus === 'PURCHASED';
    const dateUsed = isNowPurchased ? (item.shoppingDate || new Date().toISOString().slice(0, 10)) : item.shoppingDate;

    let newExpenseId = item.expenseId;
    let isRecorded = item.isRecordedToExpense;

    if (isNowPurchased && !isRecorded) {
      const cost = item.actualPrice || item.estimatedPrice || 0;
      if (cost > 0) {
        const expId = `exp-item-${item.id}`;
        const newExpense: Expense = {
          id: expId,
          title: `Belanja Bahan: ${item.name} (${item.quantity} ${item.unit || 'item'})`,
          category: 'Belanja Bahan Baku',
          amount: cost,
          paymentMethod: 'TUNAI',
          timestamp: `${dateUsed}T${new Date().toTimeString().slice(0, 8)}.000Z`,
          recipient: item.supplierLocation || undefined,
          cashierName: currentUser?.name || storeSettings.cashierName,
          notes: item.notes || (item.supplierLocation ? `Dibeli di ${item.supplierLocation}` : undefined),
        };
        setExpenses(expList => {
          const exists = expList.some(e => e.id === expId);
          return exists ? expList.map(e => (e.id === expId ? newExpense : e)) : [newExpense, ...expList];
        });
        saveExpenseToFirestore(newExpense);
        newExpenseId = newExpense.id;
        isRecorded = true;
      }
    } else if (!isNowPurchased && isRecorded && item.expenseId) {
      const expenseIdToDelete = item.expenseId;
      setExpenses(expList => expList.filter(e => e.id !== expenseIdToDelete));
      deleteExpenseFromFirestore(expenseIdToDelete);
      newExpenseId = undefined;
      isRecorded = false;
    }

    const updated: ShoppingItem = {
      ...item,
      status: nextStatus,
      purchasedAt: isNowPurchased ? (item.purchasedAt || new Date().toISOString()) : undefined,
      purchasedBy: isNowPurchased ? (currentUser?.name || storeSettings.cashierName) : undefined,
      shoppingDate: dateUsed,
      expenseId: newExpenseId,
      isRecordedToExpense: isRecorded,
    };

    setShoppingItems(prev => prev.map(s => (s.id === id ? updated : s)));
    saveShoppingItemToFirestore(updated);
  }, [shoppingItems, currentUser, storeSettings]);

  const recordShoppingItemAsExpense = useCallback((
    itemId: string,
    actualExpenseAmount?: number,
    paymentMethod: 'TUNAI' | 'TRANSFER' | 'LAINNYA' = 'TUNAI'
  ) => {
    const targetItem = shoppingItems.find(s => s.id === itemId);
    if (!targetItem) return;

    const amount = actualExpenseAmount || targetItem.actualPrice || targetItem.estimatedPrice || 0;
    const expenseDesc = `Belanja Bahan: ${targetItem.name} (${targetItem.quantity} ${targetItem.unit || 'item'})`;
    const dateUsed = targetItem.shoppingDate || (targetItem.purchasedAt ? targetItem.purchasedAt.slice(0, 10) : new Date().toISOString().slice(0, 10));
    const expenseId = targetItem.expenseId || `exp-item-${targetItem.id}`;

    // Create or update Expense
    const newExpense: Expense = {
      id: expenseId,
      title: expenseDesc,
      category: 'Belanja Bahan Baku',
      amount,
      paymentMethod: paymentMethod === 'TRANSFER' ? 'TRANSFER' : 'TUNAI',
      timestamp: `${dateUsed}T${new Date().toTimeString().slice(0, 8)}.000Z`,
      recipient: targetItem.supplierLocation || undefined,
      cashierName: currentUser?.name || storeSettings.cashierName,
      notes: targetItem.supplierLocation ? `Dibeli di ${targetItem.supplierLocation}. Tanggal: ${dateUsed}. ${targetItem.notes || ''}` : `Tanggal: ${dateUsed}. ${targetItem.notes || ''}`,
    };

    setExpenses(prev => {
      const exists = prev.some(e => e.id === expenseId);
      return exists ? prev.map(e => (e.id === expenseId ? newExpense : e)) : [newExpense, ...prev];
    });
    saveExpenseToFirestore(newExpense);

    // Update the shopping item as recorded to expense
    const updatedShopping: ShoppingItem = {
      ...targetItem,
      status: 'PURCHASED',
      actualPrice: amount,
      shoppingDate: dateUsed,
      purchasedAt: targetItem.purchasedAt || new Date().toISOString(),
      purchasedBy: currentUser?.name || storeSettings.cashierName,
      isRecordedToExpense: true,
      expenseId: newExpense.id,
    };

    setShoppingItems(prev =>
      prev.map(s => s.id === itemId ? updatedShopping : s)
    );
    saveShoppingItemToFirestore(updatedShopping);
  }, [shoppingItems, currentUser, storeSettings]);

  const inputShoppingItemActualPrice = useCallback((
    itemId: string,
    actualPrice: number,
    options?: {
      markAsPurchased?: boolean;
      recordToExpense?: boolean;
      paymentMethod?: 'TUNAI' | 'TRANSFER';
      shoppingDate?: string;
      archiveToHistory?: boolean;
      notes?: string;
    }
  ) => {
    const targetItem = shoppingItems.find(s => s.id === itemId);
    if (!targetItem) return;

    const shouldMarkPurchased = options?.markAsPurchased ?? true;
    const shouldRecordExpense = options?.recordToExpense ?? true;
    const shouldArchive = options?.archiveToHistory ?? true;
    const payMethod = options?.paymentMethod || 'TUNAI';
    const dateUsed = options?.shoppingDate || targetItem.shoppingDate || new Date().toISOString().slice(0, 10);
    const resolvedNotes = options?.notes !== undefined ? options.notes : targetItem.notes;

    let newExpenseId = targetItem.expenseId;

    if (shouldRecordExpense && actualPrice > 0) {
      const expenseNotes = targetItem.supplierLocation
        ? `Dibeli di ${targetItem.supplierLocation}. Tanggal: ${dateUsed}. Realisasi: Rp ${actualPrice.toLocaleString('id-ID')}. ${resolvedNotes || ''}`
        : `Tanggal: ${dateUsed}. Realisasi: Rp ${actualPrice.toLocaleString('id-ID')}. ${resolvedNotes || ''}`;

      const existingExpense = targetItem.expenseId ? expenses.find(e => e.id === targetItem.expenseId) : undefined;
      if (existingExpense) {
        updateExpense(existingExpense.id, {
          amount: actualPrice,
          category: 'Belanja Bahan Baku',
          paymentMethod: payMethod === 'TRANSFER' ? 'TRANSFER' : 'TUNAI',
          timestamp: `${dateUsed}T${new Date().toISOString().slice(11, 19)}.000Z`,
          notes: expenseNotes,
        });
      } else {
        const expenseDesc = `Belanja Bahan: ${targetItem.name} (${targetItem.quantity} ${targetItem.unit || 'item'})`;
        const detExpenseId = `exp-item-${targetItem.id}`;
        const newExpense: Expense = {
          id: detExpenseId,
          title: expenseDesc,
          category: 'Belanja Bahan Baku',
          amount: actualPrice,
          paymentMethod: payMethod === 'TRANSFER' ? 'TRANSFER' : 'TUNAI',
          timestamp: `${dateUsed}T${new Date().toISOString().slice(11, 19)}.000Z`,
          recipient: targetItem.supplierLocation || undefined,
          cashierName: currentUser?.name || storeSettings.cashierName,
          notes: expenseNotes,
        };

        setExpenses(prev => {
          const exists = prev.some(e => e.id === detExpenseId);
          return exists ? prev.map(e => (e.id === detExpenseId ? newExpense : e)) : [newExpense, ...prev];
        });
        saveExpenseToFirestore(newExpense);
        newExpenseId = newExpense.id;
      }
    }

    const updatedShopping: ShoppingItem = {
      ...targetItem,
      actualPrice,
      shoppingDate: dateUsed,
      notes: resolvedNotes,
      status: shouldMarkPurchased ? 'PURCHASED' : targetItem.status,
      purchasedAt: shouldMarkPurchased ? (targetItem.purchasedAt || new Date().toISOString()) : targetItem.purchasedAt,
      purchasedBy: shouldMarkPurchased ? (targetItem.purchasedBy || currentUser?.name || storeSettings.cashierName) : targetItem.purchasedBy,
      isRecordedToExpense: shouldRecordExpense && actualPrice > 0 ? true : targetItem.isRecordedToExpense,
      expenseId: newExpenseId,
      isArchived: shouldArchive ? true : targetItem.isArchived,
    };

    setShoppingItems(prev =>
      prev.map(s => s.id === itemId ? updatedShopping : s)
    );
    saveShoppingItemToFirestore(updatedShopping);
  }, [shoppingItems, expenses, currentUser, storeSettings, updateExpense]);

  const archivePurchasedShoppingItems = useCallback((targetShoppingDate?: string, itemIds?: string[], recordToExpense: boolean = true): { success: boolean; count: number } => {
    const purchasedToArchive = shoppingItems.filter(s =>
      itemIds && itemIds.length > 0
        ? itemIds.includes(s.id) && !s.isArchived
        : s.status === 'PURCHASED' && !s.isArchived
    );
    if (purchasedToArchive.length === 0) {
      return { success: false, count: 0 };
    }

    const archiveDate = targetShoppingDate || new Date().toISOString().slice(0, 10);
    const existingExpenseIds = new Set(expenses.map(e => e.id));
    const newExpensesToAdd: Expense[] = [];
    const updatedMap = new Map<string, ShoppingItem>();

    purchasedToArchive.forEach(s => {
      const finalDate = targetShoppingDate || s.shoppingDate || (s.purchasedAt ? s.purchasedAt.slice(0, 10) : archiveDate);
      let newExpenseId = s.expenseId;
      let isRecorded = s.isRecordedToExpense;

      if (recordToExpense && !isRecorded) {
        const cost = s.actualPrice || s.estimatedPrice || 0;
        if (cost > 0) {
          const detExpenseId = `exp-item-${s.id}`;
          if (!existingExpenseIds.has(detExpenseId)) {
            const newExpense: Expense = {
              id: detExpenseId,
              title: `Belanja Bahan: ${s.name} (${s.quantity} ${s.unit || 'item'})`,
              category: 'Belanja Bahan Baku',
              amount: cost,
              paymentMethod: 'TUNAI',
              timestamp: s.purchasedAt || `${finalDate}T12:00:00.000Z`,
              recipient: s.supplierLocation || undefined,
              cashierName: s.purchasedBy || currentUser?.name || storeSettings.cashierName,
              notes: s.notes || (s.supplierLocation ? `Dibeli di ${s.supplierLocation}` : undefined),
            };
            newExpensesToAdd.push(newExpense);
            existingExpenseIds.add(detExpenseId);
            saveExpenseToFirestore(newExpense);
          }
          newExpenseId = detExpenseId;
          isRecorded = true;
        }
      }

      const up: ShoppingItem = {
        ...s,
        status: 'PURCHASED',
        isArchived: true,
        shoppingDate: finalDate,
        purchasedAt: s.purchasedAt || new Date().toISOString(),
        expenseId: newExpenseId,
        isRecordedToExpense: isRecorded,
      };
      updatedMap.set(s.id, up);
      saveShoppingItemToFirestore(up);
    });

    if (newExpensesToAdd.length > 0) {
      setExpenses(prev => [...newExpensesToAdd, ...prev]);
    }

    setShoppingItems(prev => prev.map(s => updatedMap.get(s.id) || s));

    return { success: true, count: purchasedToArchive.length };
  }, [shoppingItems, expenses, currentUser, storeSettings]);

  // Record ALL unrecorded items in shopping history into cash expenses
  const recordAllHistoryShoppingItemsToExpenses = useCallback((targetShoppingDate?: string): { success: boolean; count: number; totalAmount: number } => {
    const candidates = shoppingItems.filter(s => {
      const isHistoryOrHasActual = s.isArchived || s.status === 'PURCHASED' || (s.actualPrice !== undefined && s.actualPrice !== null && s.actualPrice > 0);
      if (!isHistoryOrHasActual) return false;
      if (targetShoppingDate && s.shoppingDate !== targetShoppingDate) return false;
      return true;
    });

    if (candidates.length === 0) {
      return { success: false, count: 0, totalAmount: 0 };
    }

    let recordedCount = 0;
    let sumAmount = 0;
    const existingExpenseIds = new Set(expenses.map(e => e.id));
    const newExpenses: Expense[] = [];
    const updatedShoppingItemsMap = new Map<string, ShoppingItem>();

    candidates.forEach(s => {
      const cost = s.actualPrice || s.estimatedPrice || 0;
      if (cost <= 0) return;

      // Check if already in expenses by expenseId or deterministic id
      const deterministicId = `exp-item-${s.id}`;
      if ((s.expenseId && existingExpenseIds.has(s.expenseId)) || existingExpenseIds.has(deterministicId)) {
        const matchedId = (s.expenseId && existingExpenseIds.has(s.expenseId)) ? s.expenseId : deterministicId;
        if (!s.isRecordedToExpense || s.expenseId !== matchedId) {
          const syncedItem: ShoppingItem = { ...s, isRecordedToExpense: true, expenseId: matchedId, status: 'PURCHASED' };
          updatedShoppingItemsMap.set(s.id, syncedItem);
          saveShoppingItemToFirestore(syncedItem);
        }
        return;
      }

      const expenseDate = s.shoppingDate || (s.purchasedAt ? s.purchasedAt.slice(0, 10) : new Date().toISOString().slice(0, 10));

      // Check if an expense with the exact name, amount and date exists already
      const matchingExpense = expenses.find(e =>
        e.category === 'Belanja Bahan Baku' &&
        e.title.includes(s.name) &&
        Math.abs(e.amount - cost) < 1 &&
        e.timestamp.startsWith(expenseDate)
      );

      if (matchingExpense) {
        const syncedItem: ShoppingItem = { ...s, isRecordedToExpense: true, expenseId: matchingExpense.id, status: 'PURCHASED' };
        updatedShoppingItemsMap.set(s.id, syncedItem);
        saveShoppingItemToFirestore(syncedItem);
        return;
      }

      const newExp: Expense = {
        id: deterministicId,
        title: `Belanja Bahan: ${s.name} (${s.quantity} ${s.unit || 'item'})`,
        category: 'Belanja Bahan Baku',
        amount: cost,
        paymentMethod: 'TUNAI',
        timestamp: s.purchasedAt || `${expenseDate}T12:00:00.000Z`,
        recipient: s.supplierLocation || undefined,
        cashierName: s.purchasedBy || currentUser?.name || storeSettings.cashierName,
        notes: s.notes || (s.supplierLocation ? `Dibeli di ${s.supplierLocation}` : undefined),
      };

      newExpenses.push(newExp);
      existingExpenseIds.add(deterministicId);
      saveExpenseToFirestore(newExp);

      const updatedItem: ShoppingItem = {
        ...s,
        isRecordedToExpense: true,
        expenseId: deterministicId,
        status: 'PURCHASED',
      };
      updatedShoppingItemsMap.set(s.id, updatedItem);
      saveShoppingItemToFirestore(updatedItem);

      recordedCount++;
      sumAmount += cost;
    });

    if (newExpenses.length > 0) {
      setExpenses(prevExpenses => [...newExpenses, ...prevExpenses]);
    }

    if (updatedShoppingItemsMap.size > 0) {
      setShoppingItems(prev => prev.map(s => updatedShoppingItemsMap.get(s.id) || s));
    }

    return { success: true, count: recordedCount, totalAmount: sumAmount };
  }, [shoppingItems, expenses, currentUser, storeSettings]);

  // Record a single history item to expense
  const recordSingleHistoryShoppingItemToExpense = useCallback((
    itemId: string,
    customAmount?: number,
    paymentMethod: 'TUNAI' | 'TRANSFER' = 'TUNAI'
  ): { success: boolean; message: string } => {
    const targetItem = shoppingItems.find(s => s.id === itemId);
    if (!targetItem) {
      return { success: false, message: 'Item belanja tidak ditemukan.' };
    }

    const amount = customAmount !== undefined && customAmount > 0 
      ? customAmount 
      : (targetItem.actualPrice || targetItem.estimatedPrice || 0);

    if (amount <= 0) {
      return { success: false, message: 'Nominal belanja belum diisi atau 0.' };
    }

    const dateUsed = targetItem.shoppingDate || (targetItem.purchasedAt ? targetItem.purchasedAt.slice(0, 10) : new Date().toISOString().slice(0, 10));
    const newExpense: Expense = {
      id: 'exp-' + Date.now() + '-' + targetItem.id,
      title: `Belanja Bahan: ${targetItem.name} (${targetItem.quantity} ${targetItem.unit || 'item'})`,
      category: 'Belanja Bahan Baku',
      amount,
      paymentMethod,
      timestamp: targetItem.purchasedAt || `${dateUsed}T12:00:00.000Z`,
      recipient: targetItem.supplierLocation || undefined,
      cashierName: targetItem.purchasedBy || currentUser?.name || storeSettings.cashierName,
      notes: targetItem.supplierLocation ? `Dibeli di ${targetItem.supplierLocation}. ${targetItem.notes || ''}` : targetItem.notes,
    };

    setExpenses(prev => [newExpense, ...prev]);
    saveExpenseToFirestore(newExpense);

    const updatedShopping: ShoppingItem = {
      ...targetItem,
      status: 'PURCHASED',
      actualPrice: amount,
      isRecordedToExpense: true,
      expenseId: newExpense.id,
    };

    setShoppingItems(prev =>
      prev.map(s => s.id === itemId ? updatedShopping : s)
    );
    saveShoppingItemToFirestore(updatedShopping);

    return { success: true, message: `"${targetItem.name}" berhasil dicatat ke Pengeluaran Kas (${amount.toLocaleString('id-ID')}).` };
  }, [shoppingItems, currentUser, storeSettings]);

  // Auto-reconciliation: ensure shopping items with actual price or in history are automatically recorded to cash expenses
  useEffect(() => {
    if (shoppingItems.length === 0) return;
    const hasUnrecorded = shoppingItems.some(
      s => (!s.isRecordedToExpense || !s.expenseId) &&
        ((s.actualPrice !== undefined && s.actualPrice !== null && s.actualPrice > 0) || s.isArchived || s.status === 'PURCHASED') &&
        (s.actualPrice || s.estimatedPrice || 0) > 0
    );
    if (hasUnrecorded) {
      recordAllHistoryShoppingItemsToExpenses();
    }
  }, [shoppingItems, recordAllHistoryShoppingItemsToExpenses]);

  const restoreShoppingItemFromArchive = useCallback((id: string) => {
    setShoppingItems(prev =>
      prev.map(s => {
        if (s.id === id) {
          const up: ShoppingItem = { ...s, isArchived: false };
          saveShoppingItemToFirestore(up);
          return up;
        }
        return s;
      })
    );
  }, []);

  const restoreShoppingSession = useCallback((shoppingDate: string) => {
    setShoppingItems(prev =>
      prev.map(s => {
        if (s.isArchived && s.shoppingDate === shoppingDate) {
          const up: ShoppingItem = { ...s, isArchived: false };
          saveShoppingItemToFirestore(up);
          return up;
        }
        return s;
      })
    );
  }, []);

  // Bookkeeping Categories CRUD
  const addBookkeepingCategory = useCallback(
    (name: string, type: JournalEntryType) => {
      const trimmed = name.trim();
      if (!trimmed) {
        return { success: false, message: 'Nama kategori tidak boleh kosong.' };
      }
      const exists = bookkeepingCategories.some(
        c => c.type === type && c.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) {
        return {
          success: false,
          message: `Kategori "${trimmed}" untuk ${type === 'KAS_MASUK' ? 'Kas Masuk' : 'Kas Keluar'} sudah ada.`,
        };
      }
      const newCat: BookkeepingCategory = {
        id: `bkc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: trimmed,
        type,
        isSystem: false,
      };
      setBookkeepingCategories(prev => [...prev, newCat]);
      return {
        success: true,
        message: `Kategori "${trimmed}" berhasil ditambahkan!`,
        category: newCat,
      };
    },
    [bookkeepingCategories]
  );

  const deleteBookkeepingCategory = useCallback(
    (id: string) => {
      const target = bookkeepingCategories.find(c => c.id === id);
      if (!target) {
        return { success: false, message: 'Kategori tidak ditemukan.' };
      }
      const sameTypeCount = bookkeepingCategories.filter(c => c.type === target.type).length;
      if (sameTypeCount <= 1) {
        return { success: false, message: 'Minimal harus ada 1 kategori untuk jenis kas ini.' };
      }
      setBookkeepingCategories(prev => prev.filter(c => c.id !== id));
      return { success: true, message: `Kategori "${target.name}" berhasil dihapus.` };
    },
    [bookkeepingCategories]
  );

  // Bookkeeping CRUD
  const addManualJournalEntry = useCallback((entryData: Omit<ManualJournalEntry, 'id'>): ManualJournalEntry => {
    const newEntry: ManualJournalEntry = {
      ...entryData,
      id: 'jnl-' + Date.now(),
    };
    setManualJournals(prev => [newEntry, ...prev]);
    saveManualJournalToFirestore(newEntry);
    return newEntry;
  }, []);

  const deleteManualJournalEntry = useCallback((id: string) => {
    setManualJournals(prev => prev.filter(j => j.id !== id));
    deleteManualJournalFromFirestore(id);
  }, []);

  const addCashClosingRecord = useCallback((recordData: Omit<CashClosingRecord, 'id'>): CashClosingRecord => {
    const newRecord: CashClosingRecord = {
      ...recordData,
      id: 'close-' + Date.now(),
    };
    setCashClosings(prev => [newRecord, ...prev]);
    saveCashClosingToFirestore(newRecord);
    return newRecord;
  }, []);

  const deleteCashClosingRecord = useCallback((id: string) => {
    setCashClosings(prev => prev.filter(c => c.id !== id));
    deleteCashClosingFromFirestore(id);
  }, []);

  // Aggregate All Journal Entries (Auto-Jurnal POS, Kasbon Settlement, Deposit Topup, Expenses, Manual)
  const getAllJournalEntries = useCallback((
    startDate?: Date,
    endDate?: Date,
    accountFilter: CashAccountType | 'ALL' = 'ALL'
  ): JournalEntryItem[] => {
    const rawItems: Omit<JournalEntryItem, 'runningBalance'>[] = [];
    const isAutoJournalActive = storeSettings.autoJournalEnabled !== false;
    const autoMode = storeSettings.autoJournalMode || 'DETAILED_PER_CATEGORY';

    // 1. Transactions (Auto-Jurnal Penjualan Kasir POS)
    if (isAutoJournalActive) {
      transactions.forEach(t => {
        // Skip cancelled invoices with no payment or handle refund
        if (t.status === 'BATAL') {
          // If transaction was paid before cancellation, record refund entry
          if (t.finalAmount > 0 && t.paymentMethod !== 'KASBON') {
            let account: CashAccountType = 'KAS_TUNAI';
            let accountLabel = 'Kas Tunai (Laci)';
            if (t.paymentMethod === 'QRIS') {
              account = 'QRIS';
              accountLabel = 'QRIS';
            } else if (t.paymentMethod === 'TRANSFER') {
              account = 'BANK_TRANSFER';
              accountLabel = 'Rekening Bank';
            } else if (t.paymentMethod === 'SALDO_DEPOSIT') {
              account = 'SALDO_DEPOSIT';
              accountLabel = 'Saldo Deposit';
            }

            rawItems.push({
              id: `trx-cancel-${t.id}`,
              timestamp: t.cancelledAt || t.timestamp,
              dateStr: (t.cancelledAt || t.timestamp).slice(0, 10),
              type: 'KAS_KELUAR',
              category: 'Pengembalian Dana / Retur Penjualan',
              title: `Auto-Jurnal: Pembatalan Nota ${t.invoiceNumber} (${t.customerName || 'Pelanggan'})`,
              amount: t.finalAmount,
              account,
              accountLabel,
              referenceType: 'TRANSACTION',
              referenceId: t.id,
              sourceType: 'POS_AUTO_REFUND',
              isAutoJournal: true,
              invoiceNumber: t.invoiceNumber,
              customerName: t.customerName,
              notes: `Alasan Pembatalan: ${t.cancellationReason || 'Pembatalan transaksi oleh kasir'}`,
              actorName: t.cashierName || 'Kasir',
            });
          }
          return;
        }

        if (t.finalAmount <= 0) return;

        let account: CashAccountType = 'KAS_TUNAI';
        let accountLabel = 'Kas Tunai (Laci)';
        if (t.paymentMethod === 'QRIS') {
          account = 'QRIS';
          accountLabel = 'QRIS';
        } else if (t.paymentMethod === 'TRANSFER') {
          account = 'BANK_TRANSFER';
          accountLabel = 'Rekening Bank';
        } else if (t.paymentMethod === 'SALDO_DEPOSIT') {
          account = 'SALDO_DEPOSIT';
          accountLabel = 'Saldo Deposit';
        }

        let rawAmount = t.finalAmount;
        if (t.paymentMethod === 'KASBON') {
          // Kasbon piutang: HANYA uang muka / DP yang dibayarkan saat checkout (jika ada) yang masuk kas penjualan kasir.
          // Pembayaran pelunasan kasbon setelahnya dicatat tersendiri dari paymentHistory sebagai 'Pelunasan Kasbon' (DEBT_SETTLEMENT),
          // sehingga tidak menggabungkan atau melipatgandakan penerimaan penjualan kasir.
          const debtSettlementsTotal = (t.paymentHistory || []).reduce((sum, p) => sum + (p.amount || 0), 0);
          const upfrontPayment = Math.max(0, (t.amountPaid || 0) - debtSettlementsTotal);
          if (upfrontPayment <= 0) return; // Tidak ada uang tunai yang masuk ke kasir saat checkout kasbon
          rawAmount = upfrontPayment;
        }

        // Record initial cash inflow on non-kasbon (or upfront DP on kasbon), and emit POS_AUTO_REFUND
        // separately on return timestamp for non-POTONG_KASBON refunds so cash balances are never double-subtracted.
        const netTotalInvoice = rawAmount;

        if (netTotalInvoice > 0) {
          // Mode A: Detailed Per Category Classification
          if (autoMode === 'DETAILED_PER_CATEGORY' && t.items.length > 0) {
            // Group items by category
            const categoryGroups: { [cat: string]: { items: typeof t.items; subtotal: number } } = {};
            let grossCartSubtotal = 0;

            t.items.forEach(item => {
              const product = products.find(p => p.id === item.productId);
              const category = product?.category || 'Lainnya';
              if (!categoryGroups[category]) {
                categoryGroups[category] = { items: [], subtotal: 0 };
              }
              categoryGroups[category].items.push(item);
              categoryGroups[category].subtotal += item.subtotal;
              grossCartSubtotal += item.subtotal;
            });

            // Proportional allocation of net amount to categories
            const categories = Object.keys(categoryGroups);
            let allocatedSoFar = 0;

            categories.forEach((cat, idx) => {
              const group = categoryGroups[cat];
              let allocatedAmount = 0;
              if (grossCartSubtotal > 0) {
                if (idx === categories.length - 1) {
                  // Last item takes remaining to prevent rounding drift
                  allocatedAmount = Math.max(0, netTotalInvoice - allocatedSoFar);
                } else {
                  allocatedAmount = Math.round((group.subtotal / grossCartSubtotal) * netTotalInvoice);
                  allocatedSoFar += allocatedAmount;
                }
              } else {
                allocatedAmount = netTotalInvoice;
              }

              if (allocatedAmount > 0) {
                const categoryJournalName = `Penjualan ${cat}`;
                rawItems.push({
                  id: `trx-${t.id}-${cat.replace(/\s+/g, '_')}`,
                  timestamp: t.timestamp,
                  dateStr: t.timestamp.slice(0, 10),
                  type: 'KAS_MASUK',
                  category: categoryJournalName,
                  title: `Auto-Jurnal: Penjualan ${cat} (Nota ${t.invoiceNumber} - ${t.customerName || 'Pelanggan'})`,
                  amount: allocatedAmount,
                  account,
                  accountLabel,
                  referenceType: 'TRANSACTION',
                  referenceId: t.id,
                  sourceType: 'POS_AUTO_SALE',
                  isAutoJournal: true,
                  invoiceNumber: t.invoiceNumber,
                  productCategory: cat,
                  customerName: t.customerName,
                  notes: group.items.map(i => `${i.productName} (${i.quantity}x)`).join(', '),
                  actorName: t.cashierName || 'Kasir',
                });
              }
            });
          } else {
            // Mode B: Simple Per Invoice Classification
            rawItems.push({
              id: `trx-${t.id}`,
              timestamp: t.timestamp,
              dateStr: t.timestamp.slice(0, 10),
              type: 'KAS_MASUK',
              category: 'Penjualan Kasir',
              title: `Auto-Jurnal: Penjualan Nota ${t.invoiceNumber} (${t.customerName || 'Pelanggan Umum'})${(t.totalReturnedAmount || 0) > 0 ? ' [Ada Retur]' : ''}`,
              amount: netTotalInvoice,
              account,
              accountLabel,
              referenceType: 'TRANSACTION',
              referenceId: t.id,
              sourceType: 'POS_AUTO_SALE',
              isAutoJournal: true,
              invoiceNumber: t.invoiceNumber,
              customerName: t.customerName,
              notes: t.items.map(i => `${i.productName} (${i.quantity}x)`).join(', '),
              actorName: t.cashierName || 'Kasir',
            });
          }
        }

        // Auto-Jurnal: Retur Sebagian (Cash/Transfer/Deposit Refund Outflow only, exclude POTONG_KASBON)
        if (t.returnRecords && t.returnRecords.length > 0) {
          t.returnRecords.forEach(ret => {
            if (ret.refundMethod === 'POTONG_KASBON' || ret.totalRefundAmount <= 0) return;
            let retAccount: CashAccountType = 'KAS_TUNAI';
            let retAccountLabel = 'Kas Tunai (Laci)';
            if (ret.refundMethod === 'TRANSFER') {
              retAccount = 'BANK_TRANSFER';
              retAccountLabel = 'Rekening Bank';
            } else if (ret.refundMethod === 'SALDO_DEPOSIT') {
              retAccount = 'SALDO_DEPOSIT';
              retAccountLabel = 'Saldo Deposit';
            }

            rawItems.push({
              id: `ret-${ret.id}`,
              timestamp: ret.timestamp,
              dateStr: ret.timestamp.slice(0, 10),
              type: 'KAS_KELUAR',
              category: 'Pengembalian Dana / Retur Penjualan',
              title: `Auto-Jurnal: Retur Item Nota ${t.invoiceNumber} (${t.customerName || 'Pelanggan'})`,
              amount: ret.totalRefundAmount,
              account: retAccount,
              accountLabel: retAccountLabel,
              referenceType: 'TRANSACTION',
              referenceId: t.id,
              sourceType: 'POS_AUTO_REFUND',
              isAutoJournal: true,
              invoiceNumber: t.invoiceNumber,
              customerName: t.customerName,
              notes: `Alasan Retur: ${ret.reason}. Item: ${ret.items.map(i => `${i.productName} (-${i.quantity})`).join(', ')}`,
              actorName: t.cashierName || 'Kasir',
            });
          });
        }
      });
    }

    // 2. Customer Debt Payments (Auto-Jurnal Pelunasan Kasbon)
    transactions.forEach(t => {
      if (t.paymentHistory && t.paymentHistory.length > 0) {
        t.paymentHistory.forEach(p => {
          let payAccount: CashAccountType = 'KAS_TUNAI';
          let payAccountLabel = 'Kas Tunai (Laci)';
          if (p.paymentMethod === 'QRIS') {
            payAccount = 'QRIS';
            payAccountLabel = 'QRIS';
          } else if (p.paymentMethod === 'TRANSFER') {
            payAccount = 'BANK_TRANSFER';
            payAccountLabel = 'Rekening Bank';
          } else if (p.paymentMethod === 'SALDO_DEPOSIT') {
            payAccount = 'SALDO_DEPOSIT';
            payAccountLabel = 'Saldo Deposit';
          }

          rawItems.push({
            id: `pay-${p.id}`,
            timestamp: p.date,
            dateStr: p.date.slice(0, 10),
            type: 'KAS_MASUK',
            category: 'Pelunasan Kasbon',
            title: `Auto-Jurnal: Pelunasan Kasbon Nota ${t.invoiceNumber} - ${t.customerName || 'Pelanggan'}`,
            amount: p.amount,
            account: payAccount,
            accountLabel: payAccountLabel,
            referenceType: 'DEBT_SETTLEMENT',
            referenceId: t.id,
            sourceType: 'POS_DEBT_SETTLEMENT',
            isAutoJournal: true,
            invoiceNumber: t.invoiceNumber,
            customerName: t.customerName,
            notes: p.notes || `Pelunasan piutang/kasbon untuk ${t.customerName || 'Pelanggan'}`,
            actorName: p.receivedBy || 'Kasir',
          });
        });
      }
    });

    // 3. Customer Deposit Top-Ups (Auto-Jurnal Top-up Deposit)
    customers.forEach(c => {
      if (c.depositHistory && c.depositHistory.length > 0) {
        c.depositHistory.forEach(dep => {
          if (dep.type === 'TOPUP' || dep.type === 'TOP_UP') {
            let account: CashAccountType = 'KAS_TUNAI';
            let accountLabel = 'Kas Tunai (Laci)';
            if (dep.paymentMethod === 'QRIS') {
              account = 'QRIS';
              accountLabel = 'QRIS';
            } else if (dep.paymentMethod === 'TRANSFER') {
              account = 'BANK_TRANSFER';
              accountLabel = 'Rekening Bank';
            }

            rawItems.push({
              id: `dep-${dep.id}`,
              timestamp: dep.timestamp,
              dateStr: dep.timestamp.slice(0, 10),
              type: 'KAS_MASUK',
              category: 'Top-Up Saldo Deposit',
              title: `Auto-Jurnal: Top-Up Saldo Deposit - ${c.name}${dep.isCancelled ? ' (Dibatalkan)' : ''}`,
              amount: dep.amount,
              account,
              accountLabel,
              referenceType: 'DEPOSIT_TOPUP',
              referenceId: dep.id,
              sourceType: 'CUSTOMER_DEPOSIT_TOPUP',
              isAutoJournal: true,
              customerName: c.name,
              notes: dep.notes || `Top up saldo deposit pelanggan ${c.name}`,
              actorName: 'Kasir',
            });
          } else if (dep.type === 'CANCEL_TOPUP' || dep.type === 'REFUND') {
            let account: CashAccountType = 'KAS_TUNAI';
            let accountLabel = 'Kas Tunai (Laci)';
            if (dep.paymentMethod === 'QRIS') {
              account = 'QRIS';
              accountLabel = 'QRIS';
            } else if (dep.paymentMethod === 'TRANSFER') {
              account = 'BANK_TRANSFER';
              accountLabel = 'Rekening Bank';
            }

            rawItems.push({
              id: `dep-cancel-${dep.id}`,
              timestamp: dep.timestamp,
              dateStr: dep.timestamp.slice(0, 10),
              type: 'KAS_KELUAR',
              category: 'Pengembalian Saldo Deposit',
              title: `Auto-Jurnal: Pembatalan Saldo Deposit - ${c.name}`,
              amount: dep.amount,
              account,
              accountLabel,
              referenceType: 'DEPOSIT_TOPUP',
              referenceId: dep.id,
              sourceType: 'CUSTOMER_DEPOSIT_TOPUP',
              isAutoJournal: true,
              customerName: c.name,
              notes: dep.notes || `Pembatalan saldo deposit pelanggan ${c.name}`,
              actorName: dep.cancelledBy || 'Kasir',
            });
          }
        });
      }
    });

    // 4. Expenses (Beban Pengeluaran Operasional)
    expenses.forEach(e => {
      let account: CashAccountType = 'KAS_TUNAI';
      let accountLabel = 'Kas Tunai (Laci)';
      if (e.paymentMethod === 'TRANSFER') {
        account = 'BANK_TRANSFER';
        accountLabel = 'Rekening Bank';
      }

      rawItems.push({
        id: `exp-${e.id}`,
        timestamp: e.timestamp,
        dateStr: e.timestamp.slice(0, 10),
        type: 'KAS_KELUAR',
        category: e.category,
        title: e.title + (e.recipient ? ` (${e.recipient})` : ''),
        amount: e.amount,
        account,
        accountLabel,
        referenceType: 'EXPENSE',
        referenceId: e.id,
        sourceType: 'OPERATIONAL_EXPENSE',
        notes: e.notes,
        actorName: e.cashierName || 'Kasir',
      });
    });

    // 4b. Purchased Shopping Items Fallback (ensure no purchased materials are missing from cash out)
    shoppingItems.forEach(s => {
      if (s.status === 'PURCHASED') {
        const isAlreadyInExpenses = (s.expenseId && expenses.some(e => e.id === s.expenseId)) ||
          expenses.some(e => e.id === `exp-shop-${s.id}` || (e.title && e.title.includes(s.name) && Math.abs(e.amount - (s.actualPrice || s.estimatedPrice || 0)) < 1));
        if (!isAlreadyInExpenses) {
          const cost = s.actualPrice || s.estimatedPrice || 0;
          if (cost > 0) {
            const dateStr = s.shoppingDate || (s.purchasedAt ? s.purchasedAt.slice(0, 10) : new Date().toISOString().slice(0, 10));
            const timestamp = s.purchasedAt || `${dateStr}T12:00:00.000Z`;
            rawItems.push({
              id: `shop-${s.id}`,
              timestamp,
              dateStr,
              type: 'KAS_KELUAR',
              category: 'Belanja Bahan Baku',
              title: `Belanja Bahan: ${s.name} (${s.quantity} ${s.unit || 'item'})`,
              amount: cost,
              account: 'KAS_TUNAI',
              accountLabel: 'Kas Tunai (Laci)',
              referenceType: 'EXPENSE',
              referenceId: s.id,
              sourceType: 'OPERATIONAL_EXPENSE',
              notes: s.notes || (s.supplierLocation ? `Dibeli di ${s.supplierLocation}` : undefined),
              actorName: s.purchasedBy || 'Kasir',
            });
          }
        }
      }
    });

    // 5. Manual Journals
    manualJournals.forEach(j => {
      let account: CashAccountType = 'KAS_TUNAI';
      let accountLabel = 'Kas Tunai (Laci)';
      if (j.account === 'QRIS') {
        account = 'QRIS';
        accountLabel = 'QRIS';
      } else if (j.account === 'BANK_TRANSFER') {
        account = 'BANK_TRANSFER';
        accountLabel = 'Rekening Bank';
      } else if (j.account === 'SALDO_DEPOSIT') {
        account = 'SALDO_DEPOSIT';
        accountLabel = 'Saldo Deposit';
      }

      rawItems.push({
        id: `jnl-${j.id}`,
        timestamp: j.timestamp,
        dateStr: j.timestamp.slice(0, 10),
        type: j.type,
        category: j.category,
        title: j.title,
        amount: j.amount,
        account,
        accountLabel,
        referenceType: 'MANUAL',
        referenceId: j.id,
        sourceType: 'MANUAL_JOURNAL',
        notes: j.notes,
        actorName: j.actorName || 'Owner',
      });
    });

    // Sort chronologically ascending for accurate running balance
    rawItems.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    // Calculate Running Balance across all entries
    let currentBalance = 0;
    const allCalculated: JournalEntryItem[] = rawItems.map(item => {
      if (item.type === 'KAS_MASUK') {
        currentBalance += item.amount;
      } else {
        currentBalance -= item.amount;
      }
      return {
        ...item,
        runningBalance: currentBalance,
      };
    });

    // Filter by Date Range and Account
    let filtered = allCalculated;
    if (startDate) {
      const startMs = startDate.getTime();
      filtered = filtered.filter(item => new Date(item.timestamp).getTime() >= startMs);
    }
    if (endDate) {
      const endMs = endDate.getTime();
      filtered = filtered.filter(item => new Date(item.timestamp).getTime() <= endMs);
    }
    if (accountFilter !== 'ALL') {
      filtered = filtered.filter(item => item.account === accountFilter);
    }

    // Return in reverse chronological order (newest on top) for table views
    return filtered.reverse();
  }, [transactions, products, customers, expenses, shoppingItems, manualJournals, storeSettings.autoJournalEnabled, storeSettings.autoJournalMode]);

  // Calculate Cash Flow Statement (SAK EMKM)
  const calculateCashFlow = useCallback((
    startDate: Date,
    endDate: Date,
    periodLabel: string
  ): CashFlowSummary => {
    const allEntriesAsc = getAllJournalEntries().reverse();
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();

    // 1. Initial Cash Balance (Saldo Kas Awal Periode)
    const priorEntries = allEntriesAsc.filter(e => new Date(e.timestamp).getTime() < startMs);
    const initialBalance = priorEntries.reduce((bal, e) => {
      return e.type === 'KAS_MASUK' ? bal + e.amount : bal - e.amount;
    }, 0);

    // 2. Entries within Period
    const periodEntries = allEntriesAsc.filter(e => {
      const ms = new Date(e.timestamp).getTime();
      return ms >= startMs && ms <= endMs;
    });

    // Breakdown aggregators matching CashFlowSummary interface
    const operatingInflows = {
      salesCash: 0,
      salesNonCash: 0,
      debtSettlements: 0,
      depositTopUps: 0,
      otherOperating: 0,
      total: 0,
    };

    const operatingOutflows = {
      materials: 0,
      operationalUtilities: 0,
      salaries: 0,
      rent: 0,
      packaging: 0,
      otherExpenses: 0,
      total: 0,
    };

    const investingOutflows = {
      assetsAndEquipment: 0,
      total: 0,
    };

    const financingInflows = {
      capitalInjections: 0,
      total: 0,
    };

    const financingOutflows = {
      ownerDrawingsPrive: 0,
      total: 0,
    };

    periodEntries.forEach(entry => {
      if (entry.type === 'KAS_MASUK') {
        if (entry.referenceType === 'TRANSACTION') {
          if (entry.account === 'KAS_TUNAI') {
            operatingInflows.salesCash += entry.amount;
          } else {
            operatingInflows.salesNonCash += entry.amount;
          }
        } else if (entry.referenceType === 'DEBT_SETTLEMENT') {
          operatingInflows.debtSettlements += entry.amount;
        } else if (entry.referenceType === 'DEPOSIT_TOPUP') {
          operatingInflows.depositTopUps += entry.amount;
        } else if (entry.category === 'Setor Modal Pemilik') {
          financingInflows.capitalInjections += entry.amount;
        } else {
          operatingInflows.otherOperating += entry.amount;
        }
      } else {
        // KAS KELUAR
        const catLower = (entry.category || '').toLowerCase();
        if (catLower.includes('bahan baku') || catLower.includes('belanja bahan') || catLower.includes('belanja pasar') || catLower.includes('sembako')) {
          operatingOutflows.materials += entry.amount;
        } else if (catLower.includes('operasional') || catLower.includes('listrik') || catLower.includes('gas') || catLower.includes('air') || catLower.includes('utilitas')) {
          operatingOutflows.operationalUtilities += entry.amount;
        } else if (catLower.includes('sewa')) {
          operatingOutflows.rent += entry.amount;
        } else if (catLower.includes('gaji') || catLower.includes('upah') || catLower.includes('uang makan') || catLower.includes('karyawan')) {
          operatingOutflows.salaries += entry.amount;
        } else if (catLower.includes('kemasan') || catLower.includes('plastik') || catLower.includes('kotak') || catLower.includes('peralatan habis')) {
          operatingOutflows.packaging += entry.amount;
        } else if (catLower.includes('prive') || catLower.includes('penarikan pemilik')) {
          financingOutflows.ownerDrawingsPrive += entry.amount;
        } else if (catLower.includes('aset') || catLower.includes('alat') || catLower.includes('perlengkapan') || catLower.includes('investasi')) {
          investingOutflows.assetsAndEquipment += entry.amount;
        } else {
          operatingOutflows.otherExpenses += entry.amount;
        }
      }
    });

    operatingInflows.total =
      operatingInflows.salesCash +
      operatingInflows.salesNonCash +
      operatingInflows.debtSettlements +
      operatingInflows.depositTopUps +
      operatingInflows.otherOperating;

    operatingOutflows.total =
      operatingOutflows.materials +
      operatingOutflows.operationalUtilities +
      operatingOutflows.rent +
      operatingOutflows.salaries +
      operatingOutflows.packaging +
      operatingOutflows.otherExpenses;

    investingOutflows.total = investingOutflows.assetsAndEquipment;
    financingInflows.total = financingInflows.capitalInjections;
    financingOutflows.total = financingOutflows.ownerDrawingsPrive;

    const netOperatingCashFlow = operatingInflows.total - operatingOutflows.total;
    const netInvestingCashFlow = -investingOutflows.total;
    const netFinancingCashFlow = financingInflows.total - financingOutflows.total;

    const netCashChange = netOperatingCashFlow + netInvestingCashFlow + netFinancingCashFlow;
    const endingCashBalance = initialBalance + netCashChange;

    return {
      periodLabel,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      initialCashBalance: initialBalance,
      operatingInflows,
      operatingOutflows,
      netOperatingCashFlow,
      investingOutflows,
      netInvestingCashFlow,
      financingInflows,
      financingOutflows,
      netFinancingCashFlow,
      netCashChange,
      endingCashBalance,
    };
  }, [getAllJournalEntries]);

  // Store Settings
  const updateStoreSettings = useCallback((newSettings: Partial<StoreSettings>) => {
    setStoreSettings(prev => {
      const updated = { ...prev, ...newSettings };
      saveStoreSettingsToFirestore(updated);
      return updated;
    });
  }, []);

  // Clear all demo/test database data (requires authorization password: Hannaa1224@)
  const clearAllDatabase = useCallback((password?: string): { success: boolean; message: string } => {
    if (password !== MASTER_RESET_PASSWORD) {
      return {
        success: false,
        message: 'Password otorisasi salah! Reset seluruh database dibatalkan demi keamanan data.',
      };
    }

    setProducts([]);
    setTransactions([]);
    setExpenses([]);
    setCustomers([]);
    setManualJournals([]);
    setCashClosings([]);
    setShoppingItems([]);
    setCart([]);
    setSelectedCustomerState(null);
    setDiscountInput(0);
    setCartNotes('');

    // Clear operational storage keys
    localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
    localStorage.removeItem(STORAGE_KEYS.TRANSACTIONS);
    localStorage.removeItem(STORAGE_KEYS.EXPENSES);
    localStorage.removeItem(STORAGE_KEYS.CUSTOMERS);
    localStorage.removeItem(STORAGE_KEYS.MANUAL_JOURNALS);
    localStorage.removeItem(STORAGE_KEYS.CASH_CLOSINGS);
    localStorage.removeItem(STORAGE_KEYS.SHOPPING_ITEMS);

    // Clear Cloud Firestore documents in real time
    clearAllFirestoreDocuments();
    return {
      success: true,
      message: 'Semua data database telah berhasil dikosongkan. Database warung Anda sekarang bersih dan siap digunakan!',
    };
  }, []);

  // Clear only sales and cash data (penjualan kasir, beban pengeluaran, mutasi kas manual, tutup kas)
  // Data master produk/menu dan daftar pelanggan tetap utuh (requires authorization password: Hannaa1224@)
  const clearSalesAndCashData = useCallback((password?: string): { success: boolean; message: string } => {
    if (password !== MASTER_RESET_PASSWORD) {
      return {
        success: false,
        message: 'Password otorisasi salah! Penghapusan data kas & penjualan dibatalkan demi keamanan.',
      };
    }

    setTransactions([]);
    setExpenses([]);
    setManualJournals([]);
    setCashClosings([]);
    setCart([]);
    setSelectedCustomerState(null);
    setDiscountInput(0);
    setCartNotes('');

    // Reset customer transaction, spent, and debt totals
    setCustomers(prev =>
      prev.map(c => ({
        ...c,
        totalTransactions: 0,
        totalSpent: 0,
        totalDebt: 0,
        depositBalance: 0,
        depositHistory: [],
      }))
    );

    // Clear operational storage keys related to sales and cash
    localStorage.removeItem(STORAGE_KEYS.TRANSACTIONS);
    localStorage.removeItem(STORAGE_KEYS.EXPENSES);
    localStorage.removeItem(STORAGE_KEYS.MANUAL_JOURNALS);
    localStorage.removeItem(STORAGE_KEYS.CASH_CLOSINGS);

    // Clear Cloud Firestore documents in real time
    clearSalesAndCashFirestoreDocuments();
    return {
      success: true,
      message: 'Berhasil! Seluruh data transaksi penjualan kasir, beban pengeluaran, dan buku kas telah dibersihkan. Data menu & pelanggan tetap aman.',
    };
  }, []);

  // Financial calculations helper for any date interval
  const calculateProfitLoss = useCallback(
    (startDate: Date, endDate: Date, periodLabel: string): ProfitLossSummary => {
      const startMs = startDate.getTime();
      const endMs = endDate.getTime();

      // Filter transactions within period
      const periodTransactions = transactions.filter(t => {
        const tMs = new Date(t.timestamp).getTime();
        return tMs >= startMs && tMs <= endMs && t.status !== 'BATAL';
      });

      // Filter expenses within period
      const periodExpenses = expenses.filter(e => {
        const eMs = new Date(e.timestamp).getTime();
        return eMs >= startMs && eMs <= endMs;
      });

      const totalSales = periodTransactions.reduce((sum, t) => {
        const netAmt = Math.max(0, t.finalAmount - (t.totalReturnedAmount || 0));
        return sum + netAmt;
      }, 0);
      const totalCostOfGoods = periodTransactions.reduce((sum, t) => {
        const netCost = Math.max(0, t.totalCost - (t.totalReturnedCost || 0));
        return sum + netCost;
      }, 0);
      const grossProfit = totalSales - totalCostOfGoods;
      const grossMargin = totalSales > 0 ? (grossProfit / totalSales) * 100 : 0;

      const totalExpenses = periodExpenses.reduce((sum, e) => sum + e.amount, 0);
      const netProfit = grossProfit - totalExpenses;
      const netMargin = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;

      const transactionCount = periodTransactions.length;
      const averageTransactionValue = transactionCount > 0 ? totalSales / transactionCount : 0;

      const unpaidDebtTotal = periodTransactions
        .reduce((sum, t) => sum + getTransactionRemainingDebt(t), 0);

      const expenseBreakdown: { [key in ExpenseCategory]?: number } = {};
      periodExpenses.forEach(e => {
        expenseBreakdown[e.category] = (expenseBreakdown[e.category] || 0) + e.amount;
      });

      return {
        periodLabel,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        totalSales,
        totalCostOfGoods,
        grossProfit,
        grossMargin,
        totalExpenses,
        netProfit,
        netMargin,
        transactionCount,
        averageTransactionValue,
        unpaidDebtTotal,
        expenseBreakdown,
      };
    },
    [transactions, expenses]
  );

  // Backup & Restore Operations
  const triggerManualBackup = useCallback(
    (backupType: 'FULL' | 'CUSTOMERS' | 'PRODUCTS' | 'TRANSACTIONS' | 'CASH_BOOK' = 'FULL'): BackupDataPayload => {
      let payloadCustomers = customers;
      let payloadProducts = products;
      let payloadTransactions = transactions;
      let payloadExpenses = expenses;
      let payloadManualJournals = manualJournals;
      let payloadCashClosings = cashClosings;
      let payloadShoppingItems = shoppingItems;

      if (backupType === 'CUSTOMERS') {
        payloadProducts = [];
        payloadTransactions = [];
        payloadExpenses = [];
        payloadManualJournals = [];
        payloadCashClosings = [];
        payloadShoppingItems = [];
      } else if (backupType === 'PRODUCTS') {
        payloadCustomers = [];
        payloadTransactions = [];
        payloadExpenses = [];
        payloadManualJournals = [];
        payloadCashClosings = [];
      } else if (backupType === 'TRANSACTIONS') {
        payloadExpenses = [];
        payloadManualJournals = [];
        payloadCashClosings = [];
        payloadShoppingItems = [];
      } else if (backupType === 'CASH_BOOK') {
        payloadCustomers = [];
        payloadProducts = [];
        payloadShoppingItems = [];
      }

      const payload = createBackupPayload({
        customers: payloadCustomers,
        products: payloadProducts,
        categories: backupType === 'FULL' || backupType === 'PRODUCTS' ? categories : undefined,
        transactions: payloadTransactions,
        expenses: payloadExpenses,
        manualJournals: payloadManualJournals,
        cashClosings: payloadCashClosings,
        shoppingItems: payloadShoppingItems,
        storeSettings,
        users,
        backupType,
        backupTarget: 'Unduhan Manual JSON',
      });

      downloadBackupJSON(payload);
      // Also save to local snapshot
      saveLocalBackupSnapshot(payload, 'MANUAL', 'HP Admin 1 (Manual)');
      setLocalBackupHistory(getLocalBackupSnapshots());

      return payload;
    },
    [customers, products, categories, transactions, expenses, manualJournals, cashClosings, shoppingItems, storeSettings, users]
  );

  const saveCurrentAsLocalSnapshot = useCallback((): LocalAutoBackupRecord => {
    const payload = createBackupPayload({
      customers,
      products,
      categories,
      transactions,
      expenses,
      manualJournals,
      cashClosings,
      shoppingItems,
      storeSettings,
      users,
      backupType: 'FULL',
      backupTarget: 'Snapshot Manual Lokal HP',
    });
    const snapshot = saveLocalBackupSnapshot(payload, 'MANUAL', 'HP Admin 1');
    setLocalBackupHistory(getLocalBackupSnapshots());
    return snapshot;
  }, [customers, products, categories, transactions, expenses, manualJournals, cashClosings, shoppingItems, storeSettings, users]);

  const deleteLocalBackup = useCallback((id: string) => {
    const updated = deleteLocalBackupSnapshot(id);
    setLocalBackupHistory(updated);
  }, []);

  const clearAllLocalBackups = useCallback(() => {
    clearAllLocalSnapshots();
    setLocalBackupHistory([]);
  }, []);

  const updateAutoBackupConfig = useCallback((config: Partial<AutoBackupConfig>) => {
    const updated = saveAutoBackupConfig(config);
    setAutoBackupConfigState(updated);
  }, []);

  const restoreDatabaseFromBackup = useCallback(
    async (payload: BackupDataPayload, mode: 'REPLACE' | 'MERGE' = 'REPLACE'): Promise<{ success: boolean; message: string; stats?: any }> => {
      try {
        if (!payload || !payload.data) {
          return { success: false, message: 'Format data cadangan tidak valid.' };
        }

        const { data } = payload;
        let newProducts = products;
        let newCategories = categories;
        let newTransactions = transactions;
        let newExpenses = expenses;
        let newCustomers = customers;
        let newJournals = manualJournals;
        let newClosings = cashClosings;
        let newShopping = shoppingItems;
        let newStoreSettings = storeSettings;
        let newUsers = users;

        if (mode === 'REPLACE') {
          if (Array.isArray(data.products)) newProducts = data.products;
          if (Array.isArray(data.categories) && data.categories.length > 0) newCategories = data.categories;
          if (Array.isArray(data.transactions)) newTransactions = data.transactions;
          if (Array.isArray(data.expenses)) newExpenses = data.expenses;
          if (Array.isArray(data.customers)) newCustomers = data.customers;
          if (Array.isArray(data.manualJournals)) newJournals = data.manualJournals;
          if (Array.isArray(data.cashClosings)) newClosings = data.cashClosings;
          if (Array.isArray(data.shoppingItems)) newShopping = data.shoppingItems;
          if (data.storeSettings) newStoreSettings = data.storeSettings;
          if (Array.isArray(data.users) && data.users.length > 0) newUsers = data.users;
        } else {
          // MERGE MODE
          if (Array.isArray(data.products)) {
            const map = new Map<string, Product>(products.map(p => [p.id, p]));
            data.products.forEach(p => map.set(p.id, p));
            newProducts = Array.from(map.values());
          }
          if (Array.isArray(data.categories)) {
            const map = new Map<string, Category>(categories.map(c => [c.id, c]));
            data.categories.forEach(c => map.set(c.id, c));
            newCategories = Array.from(map.values());
          }
          if (Array.isArray(data.transactions)) {
            const map = new Map<string, Transaction>(transactions.map(t => [t.id, t]));
            data.transactions.forEach(t => map.set(t.id, t));
            newTransactions = Array.from(map.values()).sort(
              (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            );
          }
          if (Array.isArray(data.expenses)) {
            const map = new Map<string, Expense>(expenses.map(e => [e.id, e]));
            data.expenses.forEach(e => map.set(e.id, e));
            newExpenses = Array.from(map.values()).sort(
              (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            );
          }
          if (Array.isArray(data.customers)) {
            const map = new Map<string, Customer>(customers.map(c => [c.id, c]));
            data.customers.forEach(c => map.set(c.id, c));
            newCustomers = Array.from(map.values());
          }
          if (Array.isArray(data.manualJournals)) {
            const map = new Map<string, ManualJournalEntry>(manualJournals.map(j => [j.id, j]));
            data.manualJournals.forEach(j => map.set(j.id, j));
            newJournals = Array.from(map.values());
          }
          if (Array.isArray(data.cashClosings)) {
            const map = new Map<string, CashClosingRecord>(cashClosings.map(c => [c.id, c]));
            data.cashClosings.forEach(c => map.set(c.id, c));
            newClosings = Array.from(map.values());
          }
          if (Array.isArray(data.shoppingItems)) {
            const map = new Map<string, ShoppingItem>(shoppingItems.map(s => [s.id, s]));
            data.shoppingItems.forEach(s => map.set(s.id, s));
            newShopping = Array.from(map.values());
          }
          if (data.storeSettings) {
            newStoreSettings = { ...storeSettings, ...data.storeSettings };
          }
          if (Array.isArray(data.users) && data.users.length > 0) {
            const map = new Map<string, AppUser>(users.map(u => [u.id, u]));
            data.users.forEach(u => map.set(u.id, u));
            newUsers = Array.from(map.values());
          }
        }

        // Apply state updates
        setProducts(newProducts);
        setCategories(newCategories);
        setTransactions(newTransactions);
        setExpenses(newExpenses);
        setCustomers(newCustomers);
        setManualJournals(newJournals);
        setCashClosings(newClosings);
        setShoppingItems(newShopping);
        setStoreSettings(newStoreSettings);
        setUsers(newUsers);

        // Sync to cloud Firestore
        await pushFullDatabaseToFirestore({
          products: newProducts,
          categories: newCategories,
          transactions: newTransactions,
          expenses: newExpenses,
          customers: newCustomers,
          manualJournals: newJournals,
          cashClosings: newClosings,
          shoppingItems: newShopping,
          storeSettings: newStoreSettings,
          users: newUsers,
        });

        return {
          success: true,
          message: 'Data warung berhasil dipulihkan secara menyeluruh ke sistem dan disinkronkan ke Cloud.',
          stats: {
            customers: newCustomers.length,
            products: newProducts.length,
            transactions: newTransactions.length,
            expenses: newExpenses.length,
            manualJournals: newJournals.length,
            cashClosings: newClosings.length,
            shoppingItems: newShopping.length,
          },
        };
      } catch (err: any) {
        console.error('Error restoring database from backup:', err);
        return {
          success: false,
          message: `Gagal memulihkan cadangan: ${err.message || 'Kesalahan sistem'}`,
        };
      }
    },
    [products, transactions, expenses, customers, manualJournals, cashClosings, shoppingItems, storeSettings, users]
  );

  return (
    <WarungContext.Provider
      value={{
        users,
        currentUser,
        isAuthenticated: Boolean(currentUser),
        login,
        logout,
        registerUser,
        addUser,
        updateUser,
        deleteUser,
        toggleUserStatus,
        resetUserPassword,
        removeAllUserPasswords,
        products,
        categories,
        transactions,
        expenses,
        customers,
        storeSettings,
        syncState,
        shoppingItems,
        addShoppingItem,
        updateShoppingItem,
        deleteShoppingItem,
        toggleShoppingItemStatus,
        recordShoppingItemAsExpense,
        inputShoppingItemActualPrice,
        archivePurchasedShoppingItems,
        recordAllHistoryShoppingItemsToExpenses,
        recordSingleHistoryShoppingItemToExpense,
        restoreShoppingItemFromArchive,
        restoreShoppingSession,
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
        cart,
        selectedCustomer,
        paymentMethod,
        cashGiven,
        discountType,
        discountInput,
        discountAmount,
        cartNotes,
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
        cancelTransaction,
        returnTransactionItems,
        addRetroactiveTransaction,
        updateTransaction,
        deleteTransaction,
        addProduct,
        updateProduct,
        deleteProduct,
        addCategory,
        updateCategory,
        deleteCategory,
        updateStock,
        toggleArchiveProduct,
        addExpense,
        updateExpense,
        markExpensesAsNotDuplicate,
        deleteExpense,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        settleCustomerDebt,
        settleTransactionDebt,
        syncCustomerDebt,
        syncAllCustomerDebts,
        topUpCustomerDeposit,
        cancelCustomerDeposit,
        updateStoreSettings,
        syncWithCloud,
        clearAllDatabase,
        clearSalesAndCashData,
        calculateProfitLoss,
        // Backup & Restore
        localBackupHistory,
        autoBackupConfig: autoBackupConfigState,
        lastAutoBackupNotice,
        dismissAutoBackupNotice,
        triggerManualBackup,
        saveCurrentAsLocalSnapshot,
        restoreDatabaseFromBackup,
        deleteLocalBackup,
        clearAllLocalBackups,
        updateAutoBackupConfig,
      }}
    >
      {children}
    </WarungContext.Provider>
  );
};

export const useWarung = () => {
  const context = useContext(WarungContext);
  if (!context) {
    throw new Error('useWarung must be used within a WarungProvider');
  }
  return context;
};
