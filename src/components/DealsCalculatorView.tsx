import React, { useMemo, useState } from 'react';
import { Award, Calculator, Percent, Scale, Tag } from 'lucide-react';
import {
  BillAdjustments,
  BillSummary,
  GstMode,
  ProductDiscountType,
  ProductUnit,
  ShoppingSession,
} from '../types';
import {
  calculateGstBreakdown,
  calculateLineItem,
  normalizeUnitPrice,
  round2,
} from '../utils/calculator';
import {
  DISCOUNT_LABELS,
  formatINR,
  QUICK_GST_RATES,
  UNITS,
} from '../utils/constants';

interface DealsCalculatorViewProps {
  session: ShoppingSession;
  summary: BillSummary;
  onUpdateAdjustments: (adjustments: BillAdjustments) => void;
  onAddCalculatedToCart: (name: string, qty: number, unit: ProductUnit, unitPrice: number, discountType: ProductDiscountType, discountValue: number, gstRate: number, gstMode: GstMode) => void;
}

export const DealsCalculatorView: React.FC<DealsCalculatorViewProps> = ({
  session,
  summary,
  onUpdateAdjustments,
  onAddCalculatedToCart,
}) => {
  const [subTab, setSubTab] = useState<'discount' | 'unit' | 'bill'>('discount');

  // Quick Discount & GST Calculator state
  const [price, setPrice] = useState('1000');
  const [qty, setQty] = useState('1');
  const [discType, setDiscType] = useState<ProductDiscountType>('percent');
  const [discValue, setDiscValue] = useState('20');
  const [extraDiscPct, setExtraDiscPct] = useState('0');
  const [gstRate, setGstRate] = useState('0');
  const [gstMode, setGstMode] = useState<GstMode>('exclusive');

  // Unit Price Comparator state
  const [packAPrice, setPackAPrice] = useState('115');
  const [packAQty, setPackAQty] = useState('500');
  const [packAUnit, setPackAUnit] = useState<ProductUnit>('grams');
  const [packBPrice, setPackBPrice] = useState('218');
  const [packBQty, setPackBQty] = useState('1');
  const [packBUnit, setPackBUnit] = useState<ProductUnit>('kg');

  const calcResult = useMemo(() => {
    const p = Math.max(0, parseFloat(price) || 0);
    const q = Math.max(0, parseFloat(qty) || 0);
    const d = Math.max(0, parseFloat(discValue) || 0);
    const extra = Math.min(100, Math.max(0, parseFloat(extraDiscPct) || 0));
    const g = Math.min(100, Math.max(0, parseFloat(gstRate) || 0));

    const line = calculateLineItem({
      id: 'quick',
      name: 'Calc',
      category: 'Other',
      quantity: q,
      unit: 'pieces',
      pricePerUnit: p,
      discountType: discType,
      discountValue: d,
      gstRate: 0,
      gstMode: 'exclusive',
      purchased: false,
      addedAt: '',
    });

    // Strict sequential extra discount on remaining amount (never double-counted on original!)
    const extraAmt = round2((line.afterDiscount * extra) / 100);
    const afterExtra = round2(Math.max(0, line.afterDiscount - extraAmt));
    const gst = calculateGstBreakdown(afterExtra, g, gstMode);
    const totalDiscount = round2(line.discountAmount + extraAmt);

    return {
      gross: line.grossAmount,
      primaryDiscount: line.discountAmount,
      freeUnits: line.freeUnits,
      offerHint: line.offerHint,
      afterPrimary: line.afterDiscount,
      extraAmt,
      totalDiscount,
      afterAllDiscounts: afterExtra,
      gst,
      finalPayable: gst.totalPrice,
      savingsPct: line.grossAmount > 0 ? round2((totalDiscount / line.grossAmount) * 100) : 0,
    };
  }, [price, qty, discType, discValue, extraDiscPct, gstRate, gstMode]);

  const unitComp = useMemo(() => {
    const a = normalizeUnitPrice(parseFloat(packAPrice) || 0, parseFloat(packAQty) || 1, packAUnit);
    const b = normalizeUnitPrice(parseFloat(packBPrice) || 0, parseFloat(packBQty) || 1, packBUnit);
    const sameGroup = a.baseGroup === b.baseGroup;
    let winner: 'A' | 'B' | 'tie' | null = null;
    let pctSaved = 0;
    if (sameGroup && a.unitPrice > 0 && b.unitPrice > 0) {
      if (Math.abs(a.unitPrice - b.unitPrice) < 0.01) {
        winner = 'tie';
      } else if (a.unitPrice < b.unitPrice) {
        winner = 'A';
        pctSaved = round2(((b.unitPrice - a.unitPrice) / b.unitPrice) * 100);
      } else {
        winner = 'B';
        pctSaved = round2(((a.unitPrice - b.unitPrice) / a.unitPrice) * 100);
      }
    }
    return { a, b, sameGroup, winner, pctSaved };
  }, [packAPrice, packAQty, packAUnit, packBPrice, packBQty, packBUnit]);

  const { adjustments } = session;
  const patchAdj = (partial: Partial<BillAdjustments>) => {
    onUpdateAdjustments({ ...adjustments, ...partial });
  };

  return (
    <div className="page-container">
      <div className="segmented">
        <button
          className={`segmented-btn ${subTab === 'discount' ? 'active' : ''}`}
          onClick={() => setSubTab('discount')}
        >
          Discount & GST
        </button>
        <button
          className={`segmented-btn ${subTab === 'unit' ? 'active' : ''}`}
          onClick={() => setSubTab('unit')}
        >
          Unit Price
        </button>
        <button
          className={`segmented-btn ${subTab === 'bill' ? 'active' : ''}`}
          onClick={() => setSubTab('bill')}
        >
          Cart Offers
        </button>
      </div>

      {subTab === 'discount' && (
        <section className="card card-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title"><Calculator size={18} /> Smart Discount & GST Calculator</h2>
              <p className="card-subtitle">Instant sequential calculation — zero double discounting</p>
            </div>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label className="form-label" htmlFor="calc-price">Price per Unit (₹)</label>
              <input
                id="calc-price"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="calc-qty">Quantity</label>
              <input
                id="calc-qty"
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label"><span style={{ display: 'inline-flex', gap: 5 }}><Tag size={14} /> Primary Offer</span></label>
            <div className="chip-row">
              {(['percent', 'flat', 'bogo', 'b2g1', 'b3g1'] as ProductDiscountType[]).map((dt) => (
                <button
                  key={dt}
                  className={`chip ${discType === dt ? 'active' : ''}`}
                  onClick={() => setDiscType(dt)}
                >
                  {DISCOUNT_LABELS[dt]}
                </button>
              ))}
            </div>
            {(discType === 'percent' || discType === 'flat') && (
              <input
                id="calc-disc-value"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                placeholder={discType === 'percent' ? 'e.g. 20%' : 'e.g. ₹200'}
                value={discValue}
                onChange={(e) => setDiscValue(e.target.value)}
              />
            )}
            {calcResult.offerHint && (
              <span className="form-hint" style={{ color: 'var(--amber-fg)', fontWeight: 600 }}>
                {calcResult.offerHint}
              </span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="calc-extra-pct">
              Additional Sequential Discount (%) <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>applied on balance</span>
            </label>
            <input
              id="calc-extra-pct"
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="any"
              value={extraDiscPct}
              onChange={(e) => setExtraDiscPct(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">
              <span style={{ display: 'inline-flex', gap: 5 }}><Percent size={14} /> GST Rate (User-selected, never assumed)</span>
            </label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {QUICK_GST_RATES.map((r) => (
                <button
                  key={r}
                  className={`chip ${Number(gstRate) === r ? 'active' : ''}`}
                  style={{ padding: '5px 10px' }}
                  onClick={() => setGstRate(String(r))}
                >
                  {r === 0 ? 'None' : `${r}%`}
                </button>
              ))}
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="any"
                style={{ width: 88, padding: '6px 9px', fontSize: '0.84rem' }}
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
              />
            </div>
            {Number(gstRate) > 0 && (
              <div className="segmented" style={{ marginTop: 4 }}>
                <button
                  className={`segmented-btn ${gstMode === 'exclusive' ? 'active' : ''}`}
                  onClick={() => setGstMode('exclusive')}
                >
                  GST Exclusive
                </button>
                <button
                  className={`segmented-btn ${gstMode === 'inclusive' ? 'active' : ''}`}
                  onClick={() => setGstMode('inclusive')}
                >
                  GST Inclusive
                </button>
              </div>
            )}
          </div>

          {/* Live Output Box */}
          <div className="calc-preview tabular" style={{ padding: '16px' }}>
            <div className="calc-preview-row">
              <span>Original Total</span>
              <strong>{formatINR(calcResult.gross, true)}</strong>
            </div>
            <div className="calc-preview-row" style={{ color: 'var(--primary)', fontWeight: 700 }}>
              <span>
                Primary Discount{calcResult.freeUnits > 0 ? ` (${calcResult.freeUnits} free)` : ''}
              </span>
              <span>-{formatINR(calcResult.primaryDiscount, true)}</span>
            </div>
            {calcResult.extraAmt > 0 && (
              <div className="calc-preview-row" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                <span>Additional {extraDiscPct}% (on {formatINR(calcResult.afterPrimary)})</span>
                <span>-{formatINR(calcResult.extraAmt, true)}</span>
              </div>
            )}
            {Number(gstRate) > 0 && (
              <>
                <div className="calc-preview-row" style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                  <span>Taxable Base</span>
                  <span>{formatINR(calcResult.gst.basePrice, true)}</span>
                </div>
                <div className="calc-preview-row" style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                  <span>
                    GST {gstRate}% {gstMode === 'inclusive' ? '(included)' : '(added)'} · CGST {formatINR(calcResult.gst.cgst, true)} + SGST {formatINR(calcResult.gst.sgst, true)}
                  </span>
                  <span>{formatINR(calcResult.gst.gstAmount, true)}</span>
                </div>
              </>
            )}
            <div className="calc-preview-row calc-preview-final" style={{ fontSize: '1.22rem' }}>
              <span>Final Price</span>
              <span id="quick-calc-final">{formatINR(calcResult.finalPayable, true)}</span>
            </div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)', marginTop: 2 }}>
              Total Discount: {formatINR(calcResult.totalDiscount, true)} ({calcResult.savingsPct}% saved)
            </div>
          </div>

          <button
            className="btn btn-primary btn-block"
            onClick={() =>
              onAddCalculatedToCart(
                'Calculated Item',
                parseFloat(qty) || 1,
                'pieces',
                parseFloat(price) || 0,
                discType,
                parseFloat(discValue) || 0,
                parseFloat(gstRate) || 0,
                gstMode
              )
            }
          >
            Add This Deal to Active Cart
          </button>
        </section>
      )}

      {subTab === 'unit' && (
        <section className="card card-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <h2 className="card-title"><Scale size={18} /> Unit Price Comparator</h2>
            <p className="card-subtitle">Compare small vs big packs instantly (auto-converts g↔kg, ml↔L, dozen↔pcs)</p>
          </div>

          <div className={`compare-entry ${unitComp.winner === 'A' ? 'best' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Pack A</strong>
              {unitComp.winner === 'A' && (
                <span className="badge badge-green"><Award size={12} /> Best Value ({unitComp.pctSaved}% cheaper)</span>
              )}
            </div>
            <div className="form-row-3">
              <div className="form-field">
                <label className="form-label">Price ₹</label>
                <input type="number" inputMode="decimal" value={packAPrice} onChange={(e) => setPackAPrice(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">Size</label>
                <input type="number" inputMode="decimal" value={packAQty} onChange={(e) => setPackAQty(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">Unit</label>
                <select value={packAUnit} onChange={(e) => setPackAUnit(e.target.value as ProductUnit)}>
                  {UNITS.map((u) => <option key={u.value} value={u.value}>{u.short}</option>)}
                </select>
              </div>
            </div>
            <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--primary)' }} className="tabular">
              {formatINR(unitComp.a.unitPrice, true)} per {unitComp.a.baseUnit}
            </div>
          </div>

          <div className={`compare-entry ${unitComp.winner === 'B' ? 'best' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Pack B</strong>
              {unitComp.winner === 'B' && (
                <span className="badge badge-green"><Award size={12} /> Best Value ({unitComp.pctSaved}% cheaper)</span>
              )}
            </div>
            <div className="form-row-3">
              <div className="form-field">
                <label className="form-label">Price ₹</label>
                <input type="number" inputMode="decimal" value={packBPrice} onChange={(e) => setPackBPrice(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">Size</label>
                <input type="number" inputMode="decimal" value={packBQty} onChange={(e) => setPackBQty(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">Unit</label>
                <select value={packBUnit} onChange={(e) => setPackBUnit(e.target.value as ProductUnit)}>
                  {UNITS.map((u) => <option key={u.value} value={u.value}>{u.short}</option>)}
                </select>
              </div>
            </div>
            <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--primary)' }} className="tabular">
              {formatINR(unitComp.b.unitPrice, true)} per {unitComp.b.baseUnit}
            </div>
          </div>

          {!unitComp.sameGroup && (
            <div className="alert-banner warning">
              Pack A ({unitComp.a.baseUnit}) and Pack B ({unitComp.b.baseUnit}) use different measurement types. Pick matching units to compare fairly.
            </div>
          )}
          {unitComp.winner === 'tie' && (
            <div className="alert-banner info">
              Both packs cost the exact same price per {unitComp.a.baseUnit}!
            </div>
          )}
        </section>
      )}

      {subTab === 'bill' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 6 }}>Active Cart Bill-Level Offers</h2>
            <p className="card-subtitle" style={{ marginBottom: 12 }}>
              Discounts apply sequentially: Product → Additional Bill → Membership → Coupon (zero double-discounting).
            </p>
            <div className="calc-preview tabular">
              <div className="calc-preview-row"><span>Original Subtotal</span><strong>{formatINR(summary.originalSubtotal, true)}</strong></div>
              <div className="calc-preview-row" style={{ color: 'var(--primary)' }}><span>Product Discounts</span><span>-{formatINR(summary.totalProductDiscount, true)}</span></div>
              <div className="calc-preview-row" style={{ color: 'var(--primary)' }}><span>Bill-Level Discounts</span><span>-{formatINR(summary.additionalDiscountAmount + summary.membershipDiscountAmount + summary.couponDiscountAmount, true)}</span></div>
              <div className="calc-preview-row calc-preview-final"><span>Current Payable</span><span>{formatINR(summary.finalPayable, true)}</span></div>
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="form-label">Additional Bill Discount</div>
            <div className="form-row">
              <select
                value={adjustments.additionalDiscount.type}
                onChange={(e) => patchAdj({ additionalDiscount: { ...adjustments.additionalDiscount, type: e.target.value as BillAdjustments['additionalDiscount']['type'] } })}
              >
                <option value="none">None</option>
                <option value="percent">% Off remaining</option>
                <option value="flat">Flat ₹ Off</option>
              </select>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                disabled={adjustments.additionalDiscount.type === 'none'}
                placeholder="Value"
                value={adjustments.additionalDiscount.value || ''}
                onChange={(e) => patchAdj({ additionalDiscount: { ...adjustments.additionalDiscount, value: parseFloat(e.target.value) || 0 } })}
              />
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="form-label">Membership / Store Card Discount</div>
            <div className="form-row">
              <select
                value={adjustments.membershipDiscount.type}
                onChange={(e) => patchAdj({ membershipDiscount: { ...adjustments.membershipDiscount, type: e.target.value as BillAdjustments['membershipDiscount']['type'] } })}
              >
                <option value="none">None</option>
                <option value="percent">% Off remaining</option>
                <option value="flat">Flat ₹ Off</option>
              </select>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                disabled={adjustments.membershipDiscount.type === 'none'}
                placeholder="Value"
                value={adjustments.membershipDiscount.value || ''}
                onChange={(e) => patchAdj({ membershipDiscount: { ...adjustments.membershipDiscount, value: parseFloat(e.target.value) || 0 } })}
              />
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="form-label">Coupon Code</div>
            <input
              type="text"
              placeholder="e.g. SMART100"
              value={adjustments.coupon.code}
              onChange={(e) => patchAdj({ coupon: { ...adjustments.coupon, code: e.target.value.toUpperCase() } })}
            />
            <div className="form-row">
              <select
                value={adjustments.coupon.type}
                onChange={(e) => patchAdj({ coupon: { ...adjustments.coupon, type: e.target.value as BillAdjustments['coupon']['type'] } })}
              >
                <option value="none">No Coupon</option>
                <option value="flat">Flat ₹ Off</option>
                <option value="percent">% Off</option>
              </select>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                disabled={adjustments.coupon.type === 'none'}
                placeholder="Discount value"
                value={adjustments.coupon.value || ''}
                onChange={(e) => patchAdj({ coupon: { ...adjustments.coupon, value: parseFloat(e.target.value) || 0 } })}
              />
            </div>
            <div className="form-row">
              <input
                type="number"
                inputMode="decimal"
                min="0"
                placeholder="Min bill ₹"
                value={adjustments.coupon.minBill || ''}
                onChange={(e) => patchAdj({ coupon: { ...adjustments.coupon, minBill: parseFloat(e.target.value) || 0 } })}
              />
              <input
                type="number"
                inputMode="decimal"
                min="0"
                placeholder="Max cap ₹"
                value={adjustments.coupon.maxCap || ''}
                onChange={(e) => patchAdj({ coupon: { ...adjustments.coupon, maxCap: parseFloat(e.target.value) || 0 } })}
              />
            </div>
            {summary.couponReason && (
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--amber-fg)' }}>
                {summary.couponReason}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
