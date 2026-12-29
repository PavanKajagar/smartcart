import {
  BillAdjustments,
  BillSummary,
  BudgetStatus,
  GroceryCategory,
  LineItemCalculation,
  ProductItem,
  ProductUnit,
  ShoppingSession,
  StorePriceEntry,
} from '../types';

/** Precision-safe 2-decimal rounding to avoid IEEE 754 floating-point drift. */
export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function createDefaultAdjustments(autoRound = false): BillAdjustments {
  return {
    additionalDiscount: { type: 'none', value: 0 },
    membershipDiscount: { type: 'none', value: 0 },
    coupon: { code: '', type: 'none', value: 0, minBill: 0, maxCap: 0 },
    additionalCharges: [],
    autoRound,
    manualRoundAdjustment: 0,
    actualCheckoutBill: null,
  };
}

/**
 * Calculates a single line item cleanly.
 * Each product applies strictly ONE discount mode (none/percent/flat/bogo/b2g1/b3g1)
 * so accidental double-discounting on the same line is mathematically impossible.
 */
export function calculateLineItem(item: ProductItem): LineItemCalculation {
  const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
  const unitPrice = Math.max(0, Number.isFinite(item.pricePerUnit) ? item.pricePerUnit : 0);
  const grossAmount = round2(qty * unitPrice);

  let discountAmount = 0;
  let freeUnits = 0;
  let offerHint: string | null = null;
  const val = Math.max(0, Number.isFinite(item.discountValue) ? item.discountValue : 0);

  switch (item.discountType) {
    case 'percent': {
      const pct = clamp(val, 0, 100);
      discountAmount = round2((grossAmount * pct) / 100);
      break;
    }
    case 'flat': {
      discountAmount = round2(clamp(val, 0, grossAmount));
      break;
    }
    case 'bogo': {
      const wholeQty = Math.floor(qty);
      freeUnits = Math.floor(wholeQty / 2);
      discountAmount = round2(freeUnits * unitPrice);
      if (wholeQty === 1) {
        offerHint = 'Add 1 more to get 1 free';
      } else if (wholeQty % 2 === 1 && wholeQty > 1) {
        offerHint = 'Add 1 more for another free unit';
      }
      break;
    }
    case 'b2g1': {
      const wholeQty = Math.floor(qty);
      freeUnits = Math.floor(wholeQty / 3);
      discountAmount = round2(freeUnits * unitPrice);
      const rem = wholeQty % 3;
      if (rem > 0) {
        const need = 3 - rem;
        offerHint = `Add ${need} more to unlock 1 free`;
      }
      break;
    }
    case 'b3g1': {
      const wholeQty = Math.floor(qty);
      freeUnits = Math.floor(wholeQty / 4);
      discountAmount = round2(freeUnits * unitPrice);
      const rem = wholeQty % 4;
      if (rem > 0) {
        const need = 4 - rem;
        offerHint = `Add ${need} more to unlock 1 free`;
      }
      break;
    }
    case 'none':
    default:
      discountAmount = 0;
      break;
  }

  discountAmount = round2(clamp(discountAmount, 0, grossAmount));
  const afterDiscount = round2(Math.max(0, grossAmount - discountAmount));

  const taxRate = clamp(Number.isFinite(item.gstRate) ? item.gstRate : 0, 0, 100);
  const taxMode = item.gstMode === 'inclusive' ? 'inclusive' : 'exclusive';

  let lineBasePrice = afterDiscount;
  let lineTaxBeforeBillDiscount = 0;
  let finalProductPrice = afterDiscount;

  if (taxRate > 0) {
    if (taxMode === 'exclusive') {
      lineTaxBeforeBillDiscount = round2((afterDiscount * taxRate) / 100);
      finalProductPrice = round2(afterDiscount + lineTaxBeforeBillDiscount);
    } else {
      const base = afterDiscount / (1 + taxRate / 100);
      lineBasePrice = round2(base);
      lineTaxBeforeBillDiscount = round2(afterDiscount - lineBasePrice);
      finalProductPrice = afterDiscount;
    }
  }

  return {
    id: item.id,
    grossAmount,
    discountAmount,
    afterDiscount,
    freeUnits,
    offerHint,
    taxRate,
    taxMode,
    lineBasePrice,
    lineTaxBeforeBillDiscount,
    finalProductPrice,
  };
}

/**
 * Computes the complete shopping bill using a strict sequential waterfall:
 *   1. Original Subtotal (sum of line gross shelf amounts)
 *   2. Product-level Discounts (mutually exclusive per product)
 *   3. Additional Bill-level Discount (applied on remaining amount)
 *   4. Membership / Loyalty Discount (applied on remaining amount)
 *   5. Coupon Discount (applied on remaining amount, respecting min-bill & cap)
 *   6. Pro-rated GST (never assumed; only computed if user sets gstRate > 0)
 *   7. Additional Charges (carry bag, delivery, etc.)
 *   8. Auto-rounding / Manual Adjustment
 *   9. Estimated Total vs. Actual Checkout Bill (clearly separated)
 */
export function calculateBill(session: ShoppingSession): BillSummary {
  const { items, adjustments } = session;
  const lineResults: Record<string, LineItemCalculation> = {};

  let originalSubtotal = 0;
  let totalProductDiscount = 0;
  let totalQuantity = 0;
  let purchasedCount = 0;

  for (const item of items) {
    const line = calculateLineItem(item);
    lineResults[item.id] = line;
    originalSubtotal += line.grossAmount;
    totalProductDiscount += line.discountAmount;
    totalQuantity += Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    if (item.purchased) purchasedCount += 1;
  }

  originalSubtotal = round2(originalSubtotal);
  totalProductDiscount = round2(Math.min(totalProductDiscount, originalSubtotal));
  totalQuantity = round2(totalQuantity);
  const afterProductDiscounts = round2(Math.max(0, originalSubtotal - totalProductDiscount));

  // Step 3: Additional bill-level discount
  let additionalDiscountAmount = 0;
  if (adjustments.additionalDiscount.type === 'percent') {
    const pct = clamp(adjustments.additionalDiscount.value, 0, 100);
    additionalDiscountAmount = round2((afterProductDiscounts * pct) / 100);
  } else if (adjustments.additionalDiscount.type === 'flat') {
    additionalDiscountAmount = round2(
      clamp(adjustments.additionalDiscount.value, 0, afterProductDiscounts)
    );
  }
  const afterAdditionalDiscount = round2(
    Math.max(0, afterProductDiscounts - additionalDiscountAmount)
  );

  // Step 4: Membership discount
  let membershipDiscountAmount = 0;
  if (adjustments.membershipDiscount.type === 'percent') {
    const pct = clamp(adjustments.membershipDiscount.value, 0, 100);
    membershipDiscountAmount = round2((afterAdditionalDiscount * pct) / 100);
  } else if (adjustments.membershipDiscount.type === 'flat') {
    membershipDiscountAmount = round2(
      clamp(adjustments.membershipDiscount.value, 0, afterAdditionalDiscount)
    );
  }
  const afterMembershipDiscount = round2(
    Math.max(0, afterAdditionalDiscount - membershipDiscountAmount)
  );

  // Step 5: Coupon discount (with optional min bill & max cap)
  let couponDiscountAmount = 0;
  let couponApplied = false;
  let couponReason: string | null = null;
  const coupon = adjustments.coupon;

  if (coupon.type !== 'none' && coupon.value > 0) {
    const minBill = Math.max(0, Number.isFinite(coupon.minBill) ? coupon.minBill : 0);
    if (afterMembershipDiscount < minBill) {
      couponReason = `Add ₹${round2(minBill - afterMembershipDiscount)} more to unlock ${coupon.code || 'coupon'}`;
    } else {
      let raw = 0;
      if (coupon.type === 'percent') {
        raw = (afterMembershipDiscount * clamp(coupon.value, 0, 100)) / 100;
      } else {
        raw = Math.max(0, coupon.value);
      }
      if (coupon.maxCap > 0) {
        raw = Math.min(raw, coupon.maxCap);
      }
      couponDiscountAmount = round2(clamp(raw, 0, afterMembershipDiscount));
      couponApplied = couponDiscountAmount > 0;
    }
  }

  const subtotalAfterAllDiscounts = round2(
    Math.max(0, afterMembershipDiscount - couponDiscountAmount)
  );

  const totalDiscount = round2(
    Math.min(
      originalSubtotal,
      totalProductDiscount +
        additionalDiscountAmount +
        membershipDiscountAmount +
        couponDiscountAmount
    )
  );

  // Step 6: Pro-rated GST across bill-discounted amounts
  const billDiscountFactor =
    afterProductDiscounts > 0 ? subtotalAfterAllDiscounts / afterProductDiscounts : 1;

  let estimatedExclusiveTax = 0;
  let includedTax = 0;

  for (const item of items) {
    const line = lineResults[item.id];
    if (!line || line.taxRate <= 0) continue;
    const effectiveAmount = line.afterDiscount * billDiscountFactor;
    if (line.taxMode === 'exclusive') {
      estimatedExclusiveTax += (effectiveAmount * line.taxRate) / 100;
    } else {
      const base = effectiveAmount / (1 + line.taxRate / 100);
      includedTax += effectiveAmount - base;
    }
  }

  estimatedExclusiveTax = round2(estimatedExclusiveTax);
  includedTax = round2(includedTax);
  const totalTax = round2(estimatedExclusiveTax + includedTax);

  // Step 7: Additional charges
  const additionalChargesTotal = round2(
    adjustments.additionalCharges.reduce(
      (sum, charge) => sum + Math.max(0, Number.isFinite(charge.amount) ? charge.amount : 0),
      0
    )
  );

  // Step 8: Rounding adjustment
  const preRoundTotal = round2(
    subtotalAfterAllDiscounts + estimatedExclusiveTax + additionalChargesTotal
  );
  const autoRoundDelta = adjustments.autoRound
    ? round2(Math.round(preRoundTotal) - preRoundTotal)
    : 0;
  const manualRoundDelta = Number.isFinite(adjustments.manualRoundAdjustment)
    ? round2(adjustments.manualRoundAdjustment)
    : 0;
  const totalRoundingDelta = round2(autoRoundDelta + manualRoundDelta);
  const estimatedTotal = round2(Math.max(0, preRoundTotal + totalRoundingDelta));

  // Step 9: Actual checkout bill (if entered at cashier counter)
  const actualCheckoutBill =
    adjustments.actualCheckoutBill !== null &&
    Number.isFinite(adjustments.actualCheckoutBill) &&
    adjustments.actualCheckoutBill >= 0
      ? round2(adjustments.actualCheckoutBill)
      : null;

  const checkoutDifference =
    actualCheckoutBill !== null ? round2(actualCheckoutBill - estimatedTotal) : null;
  const finalPayable = actualCheckoutBill !== null ? actualCheckoutBill : estimatedTotal;

  const totalSavings = round2(totalDiscount);
  const savingsPercent =
    originalSubtotal > 0 ? round2((totalSavings / originalSubtotal) * 100) : 0;

  return {
    itemCount: items.length,
    purchasedCount,
    totalQuantity,
    originalSubtotal,
    totalProductDiscount,
    afterProductDiscounts,
    additionalDiscountAmount,
    afterAdditionalDiscount,
    membershipDiscountAmount,
    afterMembershipDiscount,
    couponDiscountAmount,
    couponApplied,
    couponReason,
    subtotalAfterAllDiscounts,
    totalDiscount,
    estimatedExclusiveTax,
    includedTax,
    totalTax,
    additionalChargesTotal,
    preRoundTotal,
    autoRoundDelta,
    manualRoundDelta,
    totalRoundingDelta,
    estimatedTotal,
    actualCheckoutBill,
    checkoutDifference,
    finalPayable,
    totalSavings,
    savingsPercent,
    lineResults,
  };
}

/** Budget alert calculation (50%, 75%, 90%, Exceeded). */
export function evaluateBudget(budget: number, spent: number): BudgetStatus {
  const safeBudget = Math.max(0, Number.isFinite(budget) ? budget : 0);
  const safeSpent = Math.max(0, Number.isFinite(spent) ? spent : 0);
  const remaining = round2(safeBudget - safeSpent);
  const percentUsed = safeBudget > 0 ? round2((safeSpent / safeBudget) * 100) : 0;

  if (safeBudget <= 0) {
    return { budget: 0, spent: safeSpent, remaining: 0, percentUsed: 0, level: 'safe', message: null };
  }
  if (safeSpent > safeBudget) {
    return {
      budget: safeBudget,
      spent: safeSpent,
      remaining,
      percentUsed,
      level: 'exceeded',
      message: `Budget exceeded by ₹${round2(safeSpent - safeBudget).toLocaleString('en-IN')}!`,
    };
  }
  if (percentUsed >= 90) {
    return {
      budget: safeBudget,
      spent: safeSpent,
      remaining,
      percentUsed,
      level: 'warn90',
      message: `${percentUsed.toFixed(0)}% of your budget used. Only ₹${remaining.toLocaleString('en-IN')} left.`,
    };
  }
  if (percentUsed >= 75) {
    return {
      budget: safeBudget,
      spent: safeSpent,
      remaining,
      percentUsed,
      level: 'warn75',
      message: `Heads up: ${percentUsed.toFixed(0)}% of your budget is consumed.`,
    };
  }
  if (percentUsed >= 50) {
    return {
      budget: safeBudget,
      spent: safeSpent,
      remaining,
      percentUsed,
      level: 'warn50',
      message: `Halfway there — ${percentUsed.toFixed(0)}% of your budget used.`,
    };
  }
  return { budget: safeBudget, spent: safeSpent, remaining, percentUsed, level: 'safe', message: null };
}

/** Normalize unit prices to comparable base units (kg, L, piece, etc.). */
export function normalizeUnitPrice(
  price: number,
  quantity: number,
  unit: ProductUnit
): { unitPrice: number; baseUnit: string; baseGroup: string } {
  const safePrice = Math.max(0, price);
  const safeQty = Math.max(0.0001, quantity);

  switch (unit) {
    case 'grams':
      return { unitPrice: round2(safePrice / (safeQty / 1000)), baseUnit: 'kg', baseGroup: 'weight' };
    case 'kg':
      return { unitPrice: round2(safePrice / safeQty), baseUnit: 'kg', baseGroup: 'weight' };
    case 'ml':
      return { unitPrice: round2(safePrice / (safeQty / 1000)), baseUnit: 'L', baseGroup: 'volume' };
    case 'litres':
      return { unitPrice: round2(safePrice / safeQty), baseUnit: 'L', baseGroup: 'volume' };
    case 'dozen':
      return { unitPrice: round2(safePrice / (safeQty * 12)), baseUnit: 'pc', baseGroup: 'count' };
    case 'pieces':
      return { unitPrice: round2(safePrice / safeQty), baseUnit: 'pc', baseGroup: 'count' };
    case 'packets':
      return { unitPrice: round2(safePrice / safeQty), baseUnit: 'pkt', baseGroup: 'packet' };
    case 'boxes':
      return { unitPrice: round2(safePrice / safeQty), baseUnit: 'box', baseGroup: 'box' };
    case 'bottles':
      return { unitPrice: round2(safePrice / safeQty), baseUnit: 'btl', baseGroup: 'bottle' };
    case 'sachets':
      return { unitPrice: round2(safePrice / safeQty), baseUnit: 'sch', baseGroup: 'sachet' };
    default:
      return { unitPrice: round2(safePrice / safeQty), baseUnit: unit, baseGroup: unit };
  }
}

export function findBestStoreEntry(entries: StorePriceEntry[]): {
  bestEntryId: string | null;
  normalizedMap: Record<string, { unitPrice: number; baseUnit: string; baseGroup: string }>;
  maxSavingsPerUnit: number;
} {
  const normalizedMap: Record<string, { unitPrice: number; baseUnit: string; baseGroup: string }> = {};
  if (entries.length === 0) {
    return { bestEntryId: null, normalizedMap, maxSavingsPerUnit: 0 };
  }

  let bestEntryId: string | null = null;
  let minPrice = Infinity;
  let maxPrice = 0;

  for (const entry of entries) {
    const norm = normalizeUnitPrice(entry.price, entry.quantity, entry.unit);
    normalizedMap[entry.id] = norm;
    if (norm.unitPrice < minPrice) {
      minPrice = norm.unitPrice;
      bestEntryId = entry.id;
    }
    if (norm.unitPrice > maxPrice) {
      maxPrice = norm.unitPrice;
    }
  }

  return {
    bestEntryId,
    normalizedMap,
    maxSavingsPerUnit: round2(Math.max(0, maxPrice - minPrice)),
  };
}

/** Smart GST standalone calculation helper (never assumes rate). */
export function calculateGstBreakdown(
  amount: number,
  rate: number,
  mode: 'exclusive' | 'inclusive'
): { basePrice: number; gstAmount: number; cgst: number; sgst: number; totalPrice: number } {
  const safeAmt = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const safeRate = clamp(Number.isFinite(rate) ? rate : 0, 0, 100);

  if (safeRate === 0) {
    return { basePrice: round2(safeAmt), gstAmount: 0, cgst: 0, sgst: 0, totalPrice: round2(safeAmt) };
  }

  if (mode === 'exclusive') {
    const gstAmount = round2((safeAmt * safeRate) / 100);
    const totalPrice = round2(safeAmt + gstAmount);
    const half = round2(gstAmount / 2);
    return { basePrice: round2(safeAmt), gstAmount, cgst: half, sgst: round2(gstAmount - half), totalPrice };
  } else {
    const basePrice = round2(safeAmt / (1 + safeRate / 100));
    const gstAmount = round2(safeAmt - basePrice);
    const half = round2(gstAmount / 2);
    return { basePrice, gstAmount, cgst: half, sgst: round2(gstAmount - half), totalPrice: round2(safeAmt) };
  }
}

/** Guess category from common Indian grocery product names. */
export function guessCategory(name: string): GroceryCategory {
  const n = name.toLowerCase();
  if (/(tomato|onion|potato|spinach|palak|carrot|chilli|mirchi|bhindi|cabbage|garlic|ginger|coriander|beans|veg)/.test(n)) {
    return 'Vegetables';
  }
  if (/(apple|banana|mango|orange|grape|papaya|pomegranate|lemon|fruit)/.test(n)) {
    return 'Fruits';
  }
  if (/(rice|atta|flour|wheat|dal|lentil|toor|moong|chana|sugar|salt|besan|poha|suji|rava|grain|rajma|oats)/.test(n)) {
    return 'Rice and grains';
  }
  if (/(milk|curd|dahi|paneer|butter|ghee|cheese|yogurt|cream|lassi|dairy)/.test(n)) {
    return 'Dairy products';
  }
  if (/(oil|sunflower|mustard|groundnut|olive|fortune|saffola)/.test(n)) {
    return 'Oils';
  }
  if (/(biscuit|chips|namkeen|maggi|noodle|chocolate|cookie|cake|snack|mixture|kurkure|parle|britannia)/.test(n)) {
    return 'Snacks';
  }
  if (/(tea|chai|coffee|juice|cola|water|drink|bournvita|horlicks|beverage|soda)/.test(n)) {
    return 'Beverages';
  }
  if (/(soap|shampoo|toothpaste|brush|lotion|cream|face|hair|deodorant|razor|tissue|colgate|dove)/.test(n)) {
    return 'Personal care';
  }
  if (/(detergent|surf|ariel|vim|harpic|lizol|phenyl|cleaner|bleach|wash|mop|scrub)/.test(n)) {
    return 'Cleaning products';
  }
  if (/(foil|bag|battery|bulb|candle|match|napkin|paper|container|broom|wipe)/.test(n)) {
    return 'Household essentials';
  }
  return 'Other';
}

const UNIT_ALIAS_MAP: Record<string, ProductUnit> = {
  kg: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  g: 'grams',
  gm: 'grams',
  gms: 'grams',
  gram: 'grams',
  grams: 'grams',
  l: 'litres',
  ltr: 'litres',
  ltrs: 'litres',
  liter: 'litres',
  liters: 'litres',
  litre: 'litres',
  litres: 'litres',
  ml: 'ml',
  packet: 'packets',
  packets: 'packets',
  pkt: 'packets',
  pack: 'packets',
  packs: 'packets',
  piece: 'pieces',
  pieces: 'pieces',
  pc: 'pieces',
  pcs: 'pieces',
  box: 'boxes',
  boxes: 'boxes',
  dozen: 'dozen',
  bottle: 'bottles',
  bottles: 'bottles',
  sachet: 'sachets',
  sachets: 'sachets',
};

/**
 * Parses spoken Indian grocery phrases such as:
 *   "2 kg sugar 100"
 *   "rice 5 kg 300 rupees"
 *   "cooking oil 2 litres for 280"
 *   "milk 60"
 */
export function parseVoiceProduct(transcript: string): {
  name: string;
  quantity: number;
  unit: ProductUnit;
  pricePerUnit: number;
  enteredAsTotal: boolean;
  category: GroceryCategory;
} | null {
  const cleaned = transcript
    .toLowerCase()
    .replace(/₹|rs\.?|rupees?|for|worth|price|cost|at/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  const tokens = cleaned.split(' ');
  const numbers: { idx: number; val: number }[] = [];
  let unit: ProductUnit = 'packets';
  const unitIndices = new Set<number>();

  tokens.forEach((tok, idx) => {
    const numMatch = tok.match(/^(\d+(?:\.\d+)?)$/);
    if (numMatch) {
      numbers.push({ idx, val: parseFloat(numMatch[1]) });
      return;
    }
    // Handle combined like "5kg" or "500g"
    const combo = tok.match(/^(\d+(?:\.\d+)?)([a-z]+)$/);
    if (combo && UNIT_ALIAS_MAP[combo[2]]) {
      numbers.push({ idx, val: parseFloat(combo[1]) });
      unit = UNIT_ALIAS_MAP[combo[2]];
      unitIndices.add(idx);
      return;
    }
    if (UNIT_ALIAS_MAP[tok]) {
      unit = UNIT_ALIAS_MAP[tok];
      unitIndices.add(idx);
    }
  });

  let quantity = 1;
  let totalPrice = 0;

  if (numbers.length >= 2) {
    quantity = numbers[0].val > 0 ? numbers[0].val : 1;
    totalPrice = numbers[numbers.length - 1].val;
  } else if (numbers.length === 1) {
    totalPrice = numbers[0].val;
  }

  const removeIdx = new Set<number>([...unitIndices, ...numbers.map((n) => n.idx)]);
  const nameWords = tokens.filter((_, i) => !removeIdx.has(i));
  const rawName = nameWords.join(' ').trim();
  if (!rawName) return null;

  const name = rawName.replace(/\b\w/g, (c) => c.toUpperCase());
  const pricePerUnit = quantity > 0 ? round2(totalPrice / quantity) : totalPrice;

  return {
    name,
    quantity,
    unit,
    pricePerUnit,
    enteredAsTotal: numbers.length >= 2,
    category: guessCategory(name),
  };
}
