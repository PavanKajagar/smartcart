import {
  FrequentProduct,
  HistoryRecord,
  PriceComparisonItem,
  SavedList,
  ShoppingSession,
  SmartCartState,
} from '../types';
import { calculateBill, createDefaultAdjustments } from '../utils/calculator';

export function createSampleDMartSession(): ShoppingSession {
  const now = new Date().toISOString();
  return {
    id: 'session_dmart_sample',
    title: 'DMart Grocery Run',
    store: 'DMart',
    budget: 5000,
    createdAt: now,
    updatedAt: now,
    adjustments: createDefaultAdjustments(false),
    items: [
      {
        id: 'sample_rice',
        name: 'Rice',
        category: 'Rice and grains',
        quantity: 5,
        unit: 'kg',
        pricePerUnit: 60, // 5 × ₹60 = ₹300
        discountType: 'none',
        discountValue: 0,
        gstRate: 0,
        gstMode: 'exclusive',
        purchased: true,
        notes: 'Sona Masoori / Daily Steam Rice',
        addedAt: now,
      },
      {
        id: 'sample_sugar',
        name: 'Sugar',
        category: 'Rice and grains',
        quantity: 2,
        unit: 'kg',
        pricePerUnit: 50, // 2 × ₹50 = ₹100
        discountType: 'none',
        discountValue: 0,
        gstRate: 0,
        gstMode: 'exclusive',
        purchased: true,
        addedAt: now,
      },
      {
        id: 'sample_oil',
        name: 'Cooking Oil',
        category: 'Oils',
        quantity: 2,
        unit: 'litres',
        pricePerUnit: 140, // 2 × ₹140 = ₹280; 10% off = ₹28 saved → ₹252
        discountType: 'percent',
        discountValue: 10,
        gstRate: 0,
        gstMode: 'exclusive',
        purchased: false,
        notes: 'Refined Sunflower Oil · 10% off',
        addedAt: now,
      },
      {
        id: 'sample_milk',
        name: 'Milk',
        category: 'Dairy products',
        quantity: 2,
        unit: 'packets',
        pricePerUnit: 30, // 2 × ₹30 = ₹60
        discountType: 'none',
        discountValue: 0,
        gstRate: 0,
        gstMode: 'exclusive',
        purchased: false,
        addedAt: now,
      },
      {
        id: 'sample_biscuits',
        name: 'Biscuits',
        category: 'Snacks',
        quantity: 3,
        unit: 'packets',
        pricePerUnit: 30, // 3 × ₹30 = ₹90
        discountType: 'none',
        discountValue: 0,
        gstRate: 0,
        gstMode: 'exclusive',
        purchased: false,
        addedAt: now,
      },
    ],
  };
}

export function createEmptySession(store: ShoppingSession['store'] = 'DMart', budget = 5000): ShoppingSession {
  const now = new Date().toISOString();
  return {
    id: `session_${Date.now().toString(36)}`,
    title: `${store} Shopping List`,
    store,
    budget,
    items: [],
    adjustments: createDefaultAdjustments(false),
    createdAt: now,
    updatedAt: now,
  };
}

const nowDate = new Date();
function monthsAgoIso(monthsAgo: number, day: number): string {
  const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - monthsAgo, day, 18, 30, 0);
  return d.toISOString();
}

export function buildSeedHistory(): HistoryRecord[] {
  const trips: Array<{
    id: string;
    title: string;
    store: HistoryRecord['store'];
    date: string;
    budget: number;
    items: HistoryRecord['items'];
    couponOff?: number;
    actual?: number | null;
  }> = [
    {
      id: 'hist_1',
      title: 'Monthly Stock-Up',
      store: 'DMart',
      date: monthsAgoIso(0, Math.max(1, Math.min(nowDate.getDate() - 3, 18))),
      budget: 5000,
      couponOff: 0,
      actual: 2860,
      items: [
        { id: 'h1_1', name: 'Aashirvaad Atta', category: 'Rice and grains', quantity: 10, unit: 'kg', pricePerUnit: 46, discountType: 'percent', discountValue: 5, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(0, 12) },
        { id: 'h1_2', name: 'Fortune Sunflower Oil', category: 'Oils', quantity: 5, unit: 'litres', pricePerUnit: 138, discountType: 'flat', discountValue: 50, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(0, 12) },
        { id: 'h1_3', name: 'Toor Dal', category: 'Rice and grains', quantity: 2, unit: 'kg', pricePerUnit: 165, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(0, 12) },
        { id: 'h1_4', name: 'Surf Excel Detergent', category: 'Cleaning products', quantity: 2, unit: 'kg', pricePerUnit: 245, discountType: 'percent', discountValue: 12, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(0, 12) },
        { id: 'h1_5', name: 'Amul Butter', category: 'Dairy products', quantity: 2, unit: 'packets', pricePerUnit: 58, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(0, 12) },
        { id: 'h1_6', name: 'Tata Tea Gold', category: 'Beverages', quantity: 1, unit: 'kg', pricePerUnit: 620, discountType: 'flat', discountValue: 60, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(0, 12) },
        { id: 'h1_7', name: 'Dove Soap Pack', category: 'Personal care', quantity: 2, unit: 'boxes', pricePerUnit: 190, discountType: 'bogo', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(0, 12) },
        { id: 'h1_8', name: 'Mixed Snacks & Biscuits', category: 'Snacks', quantity: 4, unit: 'packets', pricePerUnit: 45, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(0, 12) },
      ],
    },
    {
      id: 'hist_2',
      title: 'Weekend Fresh Produce',
      store: 'Reliance Smart',
      date: monthsAgoIso(1, 14),
      budget: 2500,
      couponOff: 100,
      actual: null,
      items: [
        { id: 'h2_1', name: 'Onions, Potatoes & Tomatoes', category: 'Vegetables', quantity: 6, unit: 'kg', pricePerUnit: 48, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(1, 14) },
        { id: 'h2_2', name: 'Apples & Bananas', category: 'Fruits', quantity: 3, unit: 'kg', pricePerUnit: 130, discountType: 'percent', discountValue: 10, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(1, 14) },
        { id: 'h2_3', name: 'Sona Masoori Rice', category: 'Rice and grains', quantity: 10, unit: 'kg', pricePerUnit: 62, discountType: 'flat', discountValue: 40, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(1, 14) },
        { id: 'h2_4', name: 'Milk & Curd', category: 'Dairy products', quantity: 5, unit: 'packets', pricePerUnit: 35, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(1, 14) },
        { id: 'h2_5', name: 'Kitchen Foil & Tissue', category: 'Household essentials', quantity: 2, unit: 'boxes', pricePerUnit: 160, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(1, 14) },
      ],
    },
    {
      id: 'hist_3',
      title: 'Mid-Month Refill',
      store: 'BigBasket',
      date: monthsAgoIso(2, 22),
      budget: 3500,
      couponOff: 150,
      actual: null,
      items: [
        { id: 'h3_1', name: 'Basmati Rice', category: 'Rice and grains', quantity: 5, unit: 'kg', pricePerUnit: 118, discountType: 'percent', discountValue: 8, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(2, 22) },
        { id: 'h3_2', name: 'Cooking Oil', category: 'Oils', quantity: 3, unit: 'litres', pricePerUnit: 145, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(2, 22) },
        { id: 'h3_3', name: 'Coffee & Tea', category: 'Beverages', quantity: 2, unit: 'bottles', pricePerUnit: 260, discountType: 'percent', discountValue: 10, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(2, 22) },
        { id: 'h3_4', name: 'Vim Dishwash Gel', category: 'Cleaning products', quantity: 2, unit: 'bottles', pricePerUnit: 155, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(2, 22) },
        { id: 'h3_5', name: 'Paneer & Ghee', category: 'Dairy products', quantity: 2, unit: 'packets', pricePerUnit: 340, discountType: 'flat', discountValue: 50, gstRate: 0, gstMode: 'exclusive', purchased: true, addedAt: monthsAgoIso(2, 22) },
      ],
    },
  ];

  return trips.map((t) => {
    const adjustments = createDefaultAdjustments(false);
    if (t.couponOff && t.couponOff > 0) {
      adjustments.coupon = {
        code: 'SAVE' + t.couponOff,
        type: 'flat',
        value: t.couponOff,
        minBill: 500,
        maxCap: 0,
      };
    }
    if (t.actual !== undefined) {
      adjustments.actualCheckoutBill = t.actual;
    }
    const { lineResults: _unused, ...summary } = calculateBill({
      id: t.id,
      title: t.title,
      store: t.store,
      budget: t.budget,
      items: t.items,
      adjustments,
      createdAt: t.date,
      updatedAt: t.date,
    });
    return {
      id: t.id,
      title: t.title,
      store: t.store,
      date: t.date,
      budget: t.budget,
      items: t.items,
      adjustments,
      summary,
    };
  });
}

export const SEED_FREQUENT_PRODUCTS: FrequentProduct[] = [
  { id: 'fp_rice', name: 'Rice', category: 'Rice and grains', defaultQuantity: 5, unit: 'kg', defaultPrice: 60, usageCount: 14, lastUsedAt: monthsAgoIso(0, 1) },
  { id: 'fp_sugar', name: 'Sugar', category: 'Rice and grains', defaultQuantity: 2, unit: 'kg', defaultPrice: 50, usageCount: 12, lastUsedAt: monthsAgoIso(0, 2) },
  { id: 'fp_oil', name: 'Cooking Oil', category: 'Oils', defaultQuantity: 2, unit: 'litres', defaultPrice: 140, usageCount: 11, lastUsedAt: monthsAgoIso(0, 2) },
  { id: 'fp_milk', name: 'Milk', category: 'Dairy products', defaultQuantity: 2, unit: 'packets', defaultPrice: 30, usageCount: 25, lastUsedAt: monthsAgoIso(0, 1) },
  { id: 'fp_biscuits', name: 'Biscuits', category: 'Snacks', defaultQuantity: 3, unit: 'packets', defaultPrice: 30, usageCount: 9, lastUsedAt: monthsAgoIso(0, 4) },
  { id: 'fp_atta', name: 'Wheat Atta', category: 'Rice and grains', defaultQuantity: 5, unit: 'kg', defaultPrice: 46, usageCount: 10, lastUsedAt: monthsAgoIso(0, 6) },
  { id: 'fp_dal', name: 'Toor Dal', category: 'Rice and grains', defaultQuantity: 1, unit: 'kg', defaultPrice: 165, usageCount: 8, lastUsedAt: monthsAgoIso(0, 7) },
  { id: 'fp_onion', name: 'Onions', category: 'Vegetables', defaultQuantity: 2, unit: 'kg', defaultPrice: 40, usageCount: 15, lastUsedAt: monthsAgoIso(0, 3) },
  { id: 'fp_potato', name: 'Potatoes', category: 'Vegetables', defaultQuantity: 2, unit: 'kg', defaultPrice: 35, usageCount: 13, lastUsedAt: monthsAgoIso(0, 3) },
  { id: 'fp_tea', name: 'Tea Powder', category: 'Beverages', defaultQuantity: 1, unit: 'packets', defaultPrice: 180, usageCount: 7, lastUsedAt: monthsAgoIso(0, 9) },
  { id: 'fp_soap', name: 'Bath Soap', category: 'Personal care', defaultQuantity: 4, unit: 'pieces', defaultPrice: 42, usageCount: 6, lastUsedAt: monthsAgoIso(0, 10) },
  { id: 'fp_detergent', name: 'Detergent Powder', category: 'Cleaning products', defaultQuantity: 1, unit: 'kg', defaultPrice: 145, usageCount: 6, lastUsedAt: monthsAgoIso(0, 10) },
];

export const SEED_SAVED_LISTS: SavedList[] = [
  {
    id: 'saved_monthly_dmart',
    name: 'Monthly DMart Essentials',
    store: 'DMart',
    budget: 5000,
    createdAt: monthsAgoIso(0, 1),
    updatedAt: monthsAgoIso(0, 5),
    items: [
      { id: 'sl1_1', name: 'Sona Masoori Rice', category: 'Rice and grains', quantity: 10, unit: 'kg', pricePerUnit: 60, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 1) },
      { id: 'sl1_2', name: 'Wheat Atta', category: 'Rice and grains', quantity: 10, unit: 'kg', pricePerUnit: 45, discountType: 'percent', discountValue: 5, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 1) },
      { id: 'sl1_3', name: 'Cooking Oil', category: 'Oils', quantity: 5, unit: 'litres', pricePerUnit: 138, discountType: 'flat', discountValue: 40, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 1) },
      { id: 'sl1_4', name: 'Sugar', category: 'Rice and grains', quantity: 3, unit: 'kg', pricePerUnit: 48, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 1) },
      { id: 'sl1_5', name: 'Toor Dal', category: 'Rice and grains', quantity: 2, unit: 'kg', pricePerUnit: 162, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 1) },
    ],
  },
  {
    id: 'saved_weekly_fresh',
    name: 'Weekly Dairy & Veggies',
    store: 'Reliance Smart',
    budget: 1000,
    createdAt: monthsAgoIso(0, 2),
    updatedAt: monthsAgoIso(0, 2),
    items: [
      { id: 'sl2_1', name: 'Milk', category: 'Dairy products', quantity: 4, unit: 'packets', pricePerUnit: 30, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 2) },
      { id: 'sl2_2', name: 'Onions', category: 'Vegetables', quantity: 2, unit: 'kg', pricePerUnit: 42, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 2) },
      { id: 'sl2_3', name: 'Tomatoes', category: 'Vegetables', quantity: 1, unit: 'kg', pricePerUnit: 38, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 2) },
      { id: 'sl2_4', name: 'Bananas', category: 'Fruits', quantity: 1, unit: 'dozen', pricePerUnit: 60, discountType: 'none', discountValue: 0, gstRate: 0, gstMode: 'exclusive', purchased: false, addedAt: monthsAgoIso(0, 2) },
    ],
  },
];

export const SEED_COMPARISONS: PriceComparisonItem[] = [
  {
    id: 'cmp_oil',
    productName: 'Sunflower Cooking Oil',
    category: 'Oils',
    updatedAt: monthsAgoIso(0, 2),
    entries: [
      { id: 'e1', store: 'DMart', price: 132, quantity: 1, unit: 'litres', updatedAt: monthsAgoIso(0, 2) },
      { id: 'e2', store: 'Reliance Smart', price: 139, quantity: 1, unit: 'litres', updatedAt: monthsAgoIso(0, 2) },
      { id: 'e3', store: 'BigBasket', price: 145, quantity: 1, unit: 'litres', updatedAt: monthsAgoIso(0, 2) },
      { id: 'e4', store: 'More', price: 148, quantity: 1, unit: 'litres', updatedAt: monthsAgoIso(0, 2) },
    ],
  },
  {
    id: 'cmp_sugar',
    productName: 'Refined Sugar',
    category: 'Rice and grains',
    updatedAt: monthsAgoIso(0, 3),
    entries: [
      { id: 'e5', store: 'DMart', price: 47, quantity: 1, unit: 'kg', updatedAt: monthsAgoIso(0, 3) },
      { id: 'e6', store: 'Reliance Smart', price: 49, quantity: 1, unit: 'kg', updatedAt: monthsAgoIso(0, 3) },
      { id: 'e7', store: 'BigBasket', price: 54, quantity: 1, unit: 'kg', updatedAt: monthsAgoIso(0, 3) },
    ],
  },
  {
    id: 'cmp_rice',
    productName: 'Sona Masoori Rice',
    category: 'Rice and grains',
    updatedAt: monthsAgoIso(0, 4),
    entries: [
      { id: 'e8', store: 'DMart', price: 295, quantity: 5, unit: 'kg', updatedAt: monthsAgoIso(0, 4) },
      { id: 'e9', store: 'Reliance Smart', price: 310, quantity: 5, unit: 'kg', updatedAt: monthsAgoIso(0, 4) },
      { id: 'e10', store: 'More', price: 65, quantity: 1, unit: 'kg', updatedAt: monthsAgoIso(0, 4) },
    ],
  },
];

export function createInitialState(): SmartCartState {
  return {
    activeSession: createSampleDMartSession(),
    savedLists: SEED_SAVED_LISTS,
    history: buildSeedHistory(),
    frequentProducts: SEED_FREQUENT_PRODUCTS,
    comparisons: SEED_COMPARISONS,
    settings: {
      theme: 'light',
      defaultStore: 'DMart',
      defaultTripBudget: 5000,
      monthlyBudget: 12000,
      defaultGstMode: 'exclusive',
      autoRoundDefault: false,
      budgetAlertsEnabled: true,
      lastDismissedAlertKey: '',
    },
  };
}
