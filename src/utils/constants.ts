import { GroceryCategory, ProductDiscountType, ProductUnit, StoreName } from '../types';

export const STORES: StoreName[] = [
  'DMart',
  'Reliance Smart',
  'More',
  'BigBasket',
  'Other',
];

export const STORE_COLORS: Record<StoreName, string> = {
  DMart: '#059669',
  'Reliance Smart': '#0284C7',
  More: '#D97706',
  BigBasket: '#65A30D',
  Other: '#64748B',
};

export const CATEGORIES: GroceryCategory[] = [
  'Vegetables',
  'Fruits',
  'Rice and grains',
  'Dairy products',
  'Oils',
  'Snacks',
  'Beverages',
  'Personal care',
  'Cleaning products',
  'Household essentials',
  'Other',
];

export const CATEGORY_COLORS: Record<GroceryCategory, string> = {
  Vegetables: '#16A34A',
  Fruits: '#EA580C',
  'Rice and grains': '#CA8A04',
  'Dairy products': '#0EA5E9',
  Oils: '#D97706',
  Snacks: '#DB2777',
  Beverages: '#0D9488',
  'Personal care': '#E11D48',
  'Cleaning products': '#2563EB',
  'Household essentials': '#475569',
  Other: '#64748B',
};

export const UNITS: { value: ProductUnit; label: string; short: string }[] = [
  { value: 'kg', label: 'Kilograms (kg)', short: 'kg' },
  { value: 'grams', label: 'Grams (g)', short: 'g' },
  { value: 'litres', label: 'Litres (L)', short: 'L' },
  { value: 'ml', label: 'Millilitres (ml)', short: 'ml' },
  { value: 'packets', label: 'Packets', short: 'pkt' },
  { value: 'pieces', label: 'Pieces', short: 'pc' },
  { value: 'boxes', label: 'Boxes', short: 'box' },
  { value: 'dozen', label: 'Dozen', short: 'dz' },
  { value: 'bottles', label: 'Bottles', short: 'btl' },
  { value: 'sachets', label: 'Sachets', short: 'sch' },
];

export const UNIT_SHORT: Record<ProductUnit, string> = {
  kg: 'kg',
  grams: 'g',
  litres: 'L',
  ml: 'ml',
  packets: 'pkt',
  pieces: 'pc',
  boxes: 'box',
  dozen: 'dz',
  bottles: 'btl',
  sachets: 'sch',
};

export const DISCOUNT_LABELS: Record<ProductDiscountType, string> = {
  none: 'No Discount',
  percent: '% Off',
  flat: 'Flat ₹ Off',
  bogo: 'Buy 1 Get 1',
  b2g1: 'Buy 2 Get 1',
  b3g1: 'Buy 3 Get 1',
};

export const QUICK_GST_RATES = [0, 5, 12, 18, 28];

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrExactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number, showPaise = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round((safe + Number.EPSILON) * 100) / 100;
  if (showPaise || Math.abs(rounded % 1) > 0.001) {
    return inrExactFormatter.format(rounded);
  }
  return inrFormatter.format(rounded);
}

export function formatNumber(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return Number.isInteger(safe) ? String(safe) : String(Math.round(safe * 100) / 100);
}

export function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatMonthShort(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
}

export function generateId(prefix = 'sc'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
