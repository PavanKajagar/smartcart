import { describe, expect, it } from 'bun:test';
import {
  calculateBill,
  calculateGstBreakdown,
  calculateLineItem,
  createDefaultAdjustments,
  evaluateBudget,
  findBestStoreEntry,
  normalizeUnitPrice,
  parseVoiceProduct,
} from '../src/utils/calculator';
import { createSampleDMartSession } from '../src/data/seeds';
import { ProductItem, ShoppingSession } from '../src/types';

function makeItem(overrides: Partial<ProductItem>): ProductItem {
  return {
    id: overrides.id || 'test_item',
    name: overrides.name || 'Test Item',
    category: overrides.category || 'Other',
    quantity: overrides.quantity ?? 1,
    unit: overrides.unit || 'pieces',
    pricePerUnit: overrides.pricePerUnit ?? 100,
    discountType: overrides.discountType || 'none',
    discountValue: overrides.discountValue ?? 0,
    gstRate: overrides.gstRate ?? 0,
    gstMode: overrides.gstMode || 'exclusive',
    purchased: overrides.purchased ?? false,
    addedAt: '2026-12-29T00:00:00Z',
  };
}

describe('SmartCart Calculation Engine', () => {
  it('verifies the exact DMart sample scenario (₹830 -> ₹802 -> ₹1,002)', () => {
    const session = createSampleDMartSession();
    const summary = calculateBill(session);

    expect(summary.itemCount).toBe(5);
    expect(summary.originalSubtotal).toBe(830);
    expect(summary.totalProductDiscount).toBe(28);
    expect(summary.finalPayable).toBe(802);
    expect(summary.totalSavings).toBe(28);
    expect(summary.lineResults['sample_oil'].discountAmount).toBe(28);
    expect(summary.lineResults['sample_oil'].finalProductPrice).toBe(252);

    // Add another product worth ₹200 -> subtotal ₹1,030, final ₹1,002
    session.items.push(makeItem({ id: 'extra_200', name: 'Ghee', quantity: 1, pricePerUnit: 200 }));
    const updated = calculateBill(session);
    expect(updated.originalSubtotal).toBe(1030);
    expect(updated.totalProductDiscount).toBe(28);
    expect(updated.finalPayable).toBe(1002);
  });

  it('computes percentage discount accurately (₹1,000 @ 20% = ₹800)', () => {
    const res = calculateLineItem(
      makeItem({ pricePerUnit: 1000, discountType: 'percent', discountValue: 20 })
    );
    expect(res.grossAmount).toBe(1000);
    expect(res.discountAmount).toBe(200);
    expect(res.finalProductPrice).toBe(800);
  });

  it('clamps flat discount so it never exceeds item gross price', () => {
    const res = calculateLineItem(
      makeItem({ pricePerUnit: 150, quantity: 1, discountType: 'flat', discountValue: 500 })
    );
    expect(res.discountAmount).toBe(150);
    expect(res.finalProductPrice).toBe(0);
  });

  it('computes BOGO, B2G1, and B3G1 accurately with hints', () => {
    const bogo1 = calculateLineItem(makeItem({ quantity: 1, pricePerUnit: 100, discountType: 'bogo' }));
    expect(bogo1.freeUnits).toBe(0);
    expect(bogo1.discountAmount).toBe(0);
    expect(bogo1.offerHint).toContain('Add 1 more');

    const bogo2 = calculateLineItem(makeItem({ quantity: 2, pricePerUnit: 100, discountType: 'bogo' }));
    expect(bogo2.freeUnits).toBe(1);
    expect(bogo2.discountAmount).toBe(100);
    expect(bogo2.finalProductPrice).toBe(100);

    const b2g1 = calculateLineItem(makeItem({ quantity: 3, pricePerUnit: 90, discountType: 'b2g1' }));
    expect(b2g1.freeUnits).toBe(1);
    expect(b2g1.discountAmount).toBe(90);
    expect(b2g1.finalProductPrice).toBe(180);

    const b3g1 = calculateLineItem(makeItem({ quantity: 4, pricePerUnit: 50, discountType: 'b3g1' }));
    expect(b3g1.freeUnits).toBe(1);
    expect(b3g1.discountAmount).toBe(50);
    expect(b3g1.finalProductPrice).toBe(150);
  });

  it('applies waterfall discounts sequentially without double-discounting', () => {
    const session: ShoppingSession = {
      id: 'waterfall',
      title: 'Test',
      store: 'DMart',
      budget: 5000,
      createdAt: '',
      updatedAt: '',
      items: [
        makeItem({ id: 'a', pricePerUnit: 1000, discountType: 'percent', discountValue: 10 }), // ₹900
      ],
      adjustments: {
        ...createDefaultAdjustments(false),
        additionalDiscount: { type: 'percent', value: 10 }, // 10% of 900 = ₹90 -> ₹810
        membershipDiscount: { type: 'flat', value: 10 }, // ₹800
        coupon: { code: 'SAVE10', type: 'percent', value: 20, minBill: 500, maxCap: 100 }, // 20% of 800 = 160, capped at ₹100 -> ₹700
      },
    };
    const sum = calculateBill(session);
    expect(sum.originalSubtotal).toBe(1000);
    expect(sum.totalProductDiscount).toBe(100);
    expect(sum.additionalDiscountAmount).toBe(90);
    expect(sum.membershipDiscountAmount).toBe(10);
    expect(sum.couponDiscountAmount).toBe(100);
    expect(sum.totalDiscount).toBe(300);
    expect(sum.finalPayable).toBe(700);
  });

  it('blocks coupon below minimum bill threshold', () => {
    const session: ShoppingSession = {
      id: 'minbill',
      title: 'Test',
      store: 'BigBasket',
      budget: 2000,
      createdAt: '',
      updatedAt: '',
      items: [makeItem({ pricePerUnit: 400 })],
      adjustments: {
        ...createDefaultAdjustments(false),
        coupon: { code: 'BIG50', type: 'flat', value: 50, minBill: 500, maxCap: 0 },
      },
    };
    const sum = calculateBill(session);
    expect(sum.couponApplied).toBe(false);
    expect(sum.couponDiscountAmount).toBe(0);
    expect(sum.couponReason).toContain('₹100');
  });

  it('handles GST exclusive and inclusive properly without assuming a default rate', () => {
    const none = calculateGstBreakdown(500, 0, 'exclusive');
    expect(none.gstAmount).toBe(0);
    expect(none.totalPrice).toBe(500);

    const excl = calculateGstBreakdown(1000, 18, 'exclusive');
    expect(excl.gstAmount).toBe(180);
    expect(excl.cgst).toBe(90);
    expect(excl.sgst).toBe(90);
    expect(excl.totalPrice).toBe(1180);

    const incl = calculateGstBreakdown(1180, 18, 'inclusive');
    expect(incl.basePrice).toBe(1000);
    expect(incl.gstAmount).toBe(180);
    expect(incl.totalPrice).toBe(1180);
  });

  it('handles additional charges, auto-rounding, and actual checkout variance', () => {
    const session: ShoppingSession = {
      id: 'checkout',
      title: 'Test',
      store: 'DMart',
      budget: 5000,
      createdAt: '',
      updatedAt: '',
      items: [makeItem({ pricePerUnit: 99.6 })],
      adjustments: {
        ...createDefaultAdjustments(true),
        additionalCharges: [{ id: 'bag', label: 'Carry Bag', amount: 15 }],
        actualCheckoutBill: 112,
      },
    };
    const sum = calculateBill(session);
    expect(sum.preRoundTotal).toBe(114.6);
    expect(sum.autoRoundDelta).toBe(0.4);
    expect(sum.estimatedTotal).toBe(115);
    expect(sum.actualCheckoutBill).toBe(112);
    expect(sum.checkoutDifference).toBe(-3);
    expect(sum.finalPayable).toBe(112);
  });

  it('avoids decimal floating-point drift (0.1 + 0.2 = 0.3)', () => {
    const session: ShoppingSession = {
      id: 'float',
      title: 'Decimals',
      store: 'Other',
      budget: 0,
      createdAt: '',
      updatedAt: '',
      items: [
        makeItem({ id: 'd1', pricePerUnit: 0.1 }),
        makeItem({ id: 'd2', pricePerUnit: 0.2 }),
      ],
      adjustments: createDefaultAdjustments(false),
    };
    expect(calculateBill(session).originalSubtotal).toBe(0.3);
  });

  it('evaluates budget thresholds accurately (50%, 75%, 90%, Exceeded)', () => {
    expect(evaluateBudget(1000, 400).level).toBe('safe');
    expect(evaluateBudget(1000, 500).level).toBe('warn50');
    expect(evaluateBudget(1000, 750).level).toBe('warn75');
    expect(evaluateBudget(1000, 900).level).toBe('warn90');
    expect(evaluateBudget(1000, 1200).level).toBe('exceeded');
    expect(evaluateBudget(1000, 1200).remaining).toBe(-200);
  });

  it('normalizes unit prices and finds the cheapest store accurately', () => {
    const p500g = normalizeUnitPrice(115, 500, 'grams');
    const p1kg = normalizeUnitPrice(218, 1, 'kg');
    expect(p500g.unitPrice).toBe(230);
    expect(p1kg.unitPrice).toBe(218);

    const best = findBestStoreEntry([
      { id: '1', store: 'DMart', price: 295, quantity: 5, unit: 'kg', updatedAt: '' },
      { id: '2', store: 'More', price: 65, quantity: 1, unit: 'kg', updatedAt: '' },
    ]);
    expect(best.bestEntryId).toBe('1');
    expect(best.maxSavingsPerUnit).toBe(6);
  });

  it('parses Indian grocery voice transcripts cleanly', () => {
    const p1 = parseVoiceProduct('2 kg sugar 100');
    expect(p1?.name).toBe('Sugar');
    expect(p1?.quantity).toBe(2);
    expect(p1?.unit).toBe('kg');
    expect(p1?.pricePerUnit).toBe(50);

    const p2 = parseVoiceProduct('rice 5 kg 300 rupees');
    expect(p2?.name).toBe('Rice');
    expect(p2?.quantity).toBe(5);
    expect(p2?.pricePerUnit).toBe(60);

    const p3 = parseVoiceProduct('milk 60');
    expect(p3?.name).toBe('Milk');
    expect(p3?.quantity).toBe(1);
    expect(p3?.pricePerUnit).toBe(60);
  });
});
