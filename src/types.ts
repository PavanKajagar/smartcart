export type StoreName =
  | 'DMart'
  | 'Reliance Smart'
  | 'More'
  | 'BigBasket'
  | 'Other';

export type GroceryCategory =
  | 'Vegetables'
  | 'Fruits'
  | 'Rice and grains'
  | 'Dairy products'
  | 'Oils'
  | 'Snacks'
  | 'Beverages'
  | 'Personal care'
  | 'Cleaning products'
  | 'Household essentials'
  | 'Other';

export type ProductUnit =
  | 'kg'
  | 'grams'
  | 'litres'
  | 'ml'
  | 'packets'
  | 'pieces'
  | 'boxes'
  | 'dozen'
  | 'bottles'
  | 'sachets';

export type ProductDiscountType =
  | 'none'
  | 'percent'
  | 'flat'
  | 'bogo'
  | 'b2g1'
  | 'b3g1';

export type BillDiscountType = 'none' | 'percent' | 'flat';

export type GstMode = 'exclusive' | 'inclusive';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AppView =
  | 'dashboard'
  | 'cart'
  | 'deals'
  | 'compare'
  | 'history'
  | 'saved'
  | 'budget'
  | 'expenses'
  | 'frequent'
  | 'settings';

export interface ProductItem {
  id: string;
  name: string;
  category: GroceryCategory;
  quantity: number;
  unit: ProductUnit;
  pricePerUnit: number;
  discountType: ProductDiscountType;
  discountValue: number; // % (0-100) for percent, ₹ for flat, ignored for bogo/b2g1/b3g1
  gstRate: number; // Default 0; never assumed automatically
  gstMode: GstMode;
  purchased: boolean;
  notes?: string;
  addedAt: string;
}

export interface BillDiscountRule {
  type: BillDiscountType;
  value: number;
}

export interface CouponRule {
  code: string;
  type: BillDiscountType;
  value: number;
  minBill: number;
  maxCap: number; // 0 means no cap
}

export interface AdditionalCharge {
  id: string;
  label: string;
  amount: number;
}

export interface BillAdjustments {
  additionalDiscount: BillDiscountRule;
  membershipDiscount: BillDiscountRule;
  coupon: CouponRule;
  additionalCharges: AdditionalCharge[];
  autoRound: boolean;
  manualRoundAdjustment: number; // optional manual adjustment (+/- ₹)
  actualCheckoutBill: number | null; // user-entered receipt total for comparison
}

export interface ShoppingSession {
  id: string;
  title: string;
  store: StoreName;
  customStoreName?: string;
  budget: number;
  items: ProductItem[];
  adjustments: BillAdjustments;
  createdAt: string;
  updatedAt: string;
}

export interface SavedList {
  id: string;
  name: string;
  store: StoreName;
  budget: number;
  items: ProductItem[];
  createdAt: string;
  updatedAt: string;
}

export interface LineItemCalculation {
  id: string;
  grossAmount: number;
  discountAmount: number;
  afterDiscount: number;
  freeUnits: number;
  offerHint: string | null;
  taxRate: number;
  taxMode: GstMode;
  lineBasePrice: number; // excl. tax before bill discount
  lineTaxBeforeBillDiscount: number;
  finalProductPrice: number; // line total after product discount (and incl. exclusive GST if applied)
}

export interface BillSummary {
  itemCount: number;
  purchasedCount: number;
  totalQuantity: number;
  originalSubtotal: number;
  totalProductDiscount: number;
  afterProductDiscounts: number;
  additionalDiscountAmount: number;
  afterAdditionalDiscount: number;
  membershipDiscountAmount: number;
  afterMembershipDiscount: number;
  couponDiscountAmount: number;
  couponApplied: boolean;
  couponReason: string | null;
  subtotalAfterAllDiscounts: number;
  totalDiscount: number;
  estimatedExclusiveTax: number;
  includedTax: number;
  totalTax: number;
  additionalChargesTotal: number;
  preRoundTotal: number;
  autoRoundDelta: number;
  manualRoundDelta: number;
  totalRoundingDelta: number;
  estimatedTotal: number;
  actualCheckoutBill: number | null;
  checkoutDifference: number | null; // actual - estimated
  finalPayable: number;
  totalSavings: number;
  savingsPercent: number;
  lineResults: Record<string, LineItemCalculation>;
}

export type BudgetLevel = 'safe' | 'warn50' | 'warn75' | 'warn90' | 'exceeded';

export interface BudgetStatus {
  budget: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  level: BudgetLevel;
  message: string | null;
}

export interface HistoryRecord {
  id: string;
  title: string;
  store: StoreName;
  customStoreName?: string;
  date: string; // ISO string
  budget: number;
  items: ProductItem[];
  adjustments: BillAdjustments;
  summary: Omit<BillSummary, 'lineResults'>;
}

export interface FrequentProduct {
  id: string;
  name: string;
  category: GroceryCategory;
  defaultQuantity: number;
  unit: ProductUnit;
  defaultPrice: number;
  usageCount: number;
  lastUsedAt: string;
}

export interface StorePriceEntry {
  id: string;
  store: StoreName;
  customStoreName?: string;
  price: number;
  quantity: number;
  unit: ProductUnit;
  updatedAt: string;
}

export interface PriceComparisonItem {
  id: string;
  productName: string;
  category: GroceryCategory;
  entries: StorePriceEntry[];
  updatedAt: string;
}

export interface AppSettings {
  theme: ThemeMode;
  defaultStore: StoreName;
  defaultTripBudget: number;
  monthlyBudget: number;
  defaultGstMode: GstMode;
  autoRoundDefault: boolean;
  budgetAlertsEnabled: boolean;
  lastDismissedAlertKey: string;
}

export interface SmartCartState {
  activeSession: ShoppingSession;
  savedLists: SavedList[];
  history: HistoryRecord[];
  frequentProducts: FrequentProduct[];
  comparisons: PriceComparisonItem[];
  settings: AppSettings;
}
