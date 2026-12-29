import React, { useState } from 'react';
import { Bookmark, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { BillAdjustments, BillSummary, ShoppingSession } from '../types';
import { formatINR, generateId } from '../utils/constants';

interface BillBreakdownModalProps {
  isOpen: boolean;
  session: ShoppingSession;
  summary: BillSummary;
  onClose: () => void;
  onUpdateAdjustments: (adjustments: BillAdjustments) => void;
  onSaveAsTemplate: () => void;
  onCompleteTrip: () => void;
}

export const BillBreakdownModal: React.FC<BillBreakdownModalProps> = ({
  isOpen,
  session,
  summary,
  onClose,
  onUpdateAdjustments,
  onSaveAsTemplate,
  onCompleteTrip,
}) => {
  const [newChargeLabel, setNewChargeLabel] = useState('');
  const [newChargeAmt, setNewChargeAmt] = useState('');
  const [showControls, setShowControls] = useState(false);

  if (!isOpen) return null;

  const { adjustments } = session;

  const patch = (partial: Partial<BillAdjustments>) => {
    onUpdateAdjustments({ ...adjustments, ...partial });
  };

  const addCharge = () => {
    const label = newChargeLabel.trim() || 'Carry Bag';
    const amt = Math.max(0, parseFloat(newChargeAmt) || 0);
    if (amt <= 0) return;
    patch({
      additionalCharges: [
        ...adjustments.additionalCharges,
        { id: generateId('chg'), label, amount: amt },
      ],
    });
    setNewChargeLabel('');
    setNewChargeAmt('');
  };

  const removeCharge = (id: string) => {
    patch({
      additionalCharges: adjustments.additionalCharges.filter((c) => c.id !== id),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="bill-modal-title">
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-handle" />
        <div className="modal-header">
          <div>
            <h2 className="modal-title" id="bill-modal-title">Live Bill Summary</h2>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {session.store === 'Other' && session.customStoreName ? session.customStoreName : session.store} ·{' '}
              {summary.itemCount} items · {summary.purchasedCount} checked
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close bill summary">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Core Waterfall Summary */}
          <div className="card" style={{ padding: '14px 16px' }}>
            <div className="bill-row">
              <span>Original Subtotal</span>
              <strong className="tabular">{formatINR(summary.originalSubtotal, true)}</strong>
            </div>

            <div className="bill-row discount">
              <span>Product Discounts</span>
              <span className="tabular">-{formatINR(summary.totalProductDiscount, true)}</span>
            </div>

            {summary.additionalDiscountAmount > 0 && (
              <div className="bill-row discount">
                <span>Additional Bill Discount</span>
                <span className="tabular">-{formatINR(summary.additionalDiscountAmount, true)}</span>
              </div>
            )}

            {summary.membershipDiscountAmount > 0 && (
              <div className="bill-row discount">
                <span>Membership Discount</span>
                <span className="tabular">-{formatINR(summary.membershipDiscountAmount, true)}</span>
              </div>
            )}

            {summary.couponDiscountAmount > 0 && (
              <div className="bill-row discount">
                <span>Coupon ({adjustments.coupon.code || 'APPLIED'})</span>
                <span className="tabular">-{formatINR(summary.couponDiscountAmount, true)}</span>
              </div>
            )}

            {summary.couponReason && (
              <div style={{ fontSize: '0.74rem', color: 'var(--amber-fg)', fontWeight: 600, padding: '4px 0' }}>
                {summary.couponReason}
              </div>
            )}

            <div className="bill-row divider muted">
              <span>GST (Exclusive — added)</span>
              <span className="tabular">
                {summary.estimatedExclusiveTax > 0 ? `+${formatINR(summary.estimatedExclusiveTax, true)}` : '₹0.00 (None set)'}
              </span>
            </div>

            {summary.includedTax > 0 && (
              <div className="bill-row muted" style={{ fontSize: '0.8rem' }}>
                <span>GST (Inclusive — already in MRP)</span>
                <span className="tabular">incl. {formatINR(summary.includedTax, true)}</span>
              </div>
            )}

            {summary.additionalChargesTotal > 0 && (
              <div className="bill-row muted">
                <span>Additional Charges</span>
                <span className="tabular">+{formatINR(summary.additionalChargesTotal, true)}</span>
              </div>
            )}

            {Math.abs(summary.totalRoundingDelta) > 0.001 && (
              <div className="bill-row muted">
                <span>Rounding Adjustment</span>
                <span className="tabular">
                  {summary.totalRoundingDelta > 0 ? '+' : ''}
                  {formatINR(summary.totalRoundingDelta, true)}
                </span>
              </div>
            )}

            <div className="bill-row total">
              <span>Estimated Total</span>
              <span className="tabular" id="sheet-estimated-total">
                {formatINR(summary.estimatedTotal, true)}
              </span>
            </div>

            {summary.actualCheckoutBill !== null && (
              <>
                <div className="bill-row" style={{ fontWeight: 800, color: 'var(--primary)' }}>
                  <span>Actual Checkout Bill</span>
                  <span className="tabular">{formatINR(summary.actualCheckoutBill, true)}</span>
                </div>
                <div className="bill-row" style={{ fontSize: '0.8rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Difference vs Estimate</span>
                  <span
                    className="badge"
                    style={{
                      background:
                        (summary.checkoutDifference || 0) > 0
                          ? 'var(--danger-soft)'
                          : 'var(--primary-soft)',
                      color:
                        (summary.checkoutDifference || 0) > 0
                          ? 'var(--danger-fg)'
                          : 'var(--primary-strong)',
                    }}
                  >
                    {(summary.checkoutDifference || 0) > 0 ? '+' : ''}
                    {formatINR(summary.checkoutDifference || 0, true)}
                  </span>
                </div>
              </>
            )}

            <div
              style={{
                marginTop: 10,
                padding: '9px 12px',
                borderRadius: 12,
                background: 'var(--primary-soft)',
                color: 'var(--primary-strong)',
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 800,
                fontSize: '0.88rem',
              }}
            >
              <span>Total Money Saved</span>
              <span className="tabular">
                {formatINR(summary.totalSavings, true)} ({summary.savingsPercent}%)
              </span>
            </div>
          </div>

          {/* Toggle Bill Discounts / Charges / Adjustments */}
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => setShowControls((s) => !s)}
          >
            {showControls ? 'Hide' : 'Edit'} Discounts, Charges, Rounding & Actual Bill
          </button>

          {showControls && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Additional Bill Discount */}
              <div className="card">
                <div className="form-label" style={{ marginBottom: 6 }}>Additional Bill Discount</div>
                <div className="form-row">
                  <select
                    value={adjustments.additionalDiscount.type}
                    onChange={(e) =>
                      patch({
                        additionalDiscount: {
                          ...adjustments.additionalDiscount,
                          type: e.target.value as BillAdjustments['additionalDiscount']['type'],
                        },
                      })
                    }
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
                    onChange={(e) =>
                      patch({
                        additionalDiscount: {
                          ...adjustments.additionalDiscount,
                          value: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                  />
                </div>
              </div>

              {/* Membership Discount */}
              <div className="card">
                <div className="form-label" style={{ marginBottom: 6 }}>Membership / Loyalty Discount</div>
                <div className="form-row">
                  <select
                    value={adjustments.membershipDiscount.type}
                    onChange={(e) =>
                      patch({
                        membershipDiscount: {
                          ...adjustments.membershipDiscount,
                          type: e.target.value as BillAdjustments['membershipDiscount']['type'],
                        },
                      })
                    }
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
                    onChange={(e) =>
                      patch({
                        membershipDiscount: {
                          ...adjustments.membershipDiscount,
                          value: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                  />
                </div>
              </div>

              {/* Coupon Discount */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-label">Coupon Discount</div>
                <input
                  type="text"
                  placeholder="Coupon code (e.g. SAVE100)"
                  value={adjustments.coupon.code}
                  onChange={(e) =>
                    patch({ coupon: { ...adjustments.coupon, code: e.target.value.toUpperCase() } })
                  }
                />
                <div className="form-row">
                  <select
                    value={adjustments.coupon.type}
                    onChange={(e) =>
                      patch({
                        coupon: {
                          ...adjustments.coupon,
                          type: e.target.value as BillAdjustments['coupon']['type'],
                        },
                      })
                    }
                  >
                    <option value="none">None</option>
                    <option value="flat">Flat ₹ Off</option>
                    <option value="percent">% Off</option>
                  </select>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    disabled={adjustments.coupon.type === 'none'}
                    placeholder="Coupon value"
                    value={adjustments.coupon.value || ''}
                    onChange={(e) =>
                      patch({ coupon: { ...adjustments.coupon, value: parseFloat(e.target.value) || 0 } })
                    }
                  />
                </div>
                <div className="form-row">
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    placeholder="Min bill ₹"
                    value={adjustments.coupon.minBill || ''}
                    onChange={(e) =>
                      patch({ coupon: { ...adjustments.coupon, minBill: parseFloat(e.target.value) || 0 } })
                    }
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    placeholder="Max cap ₹ (0=none)"
                    value={adjustments.coupon.maxCap || ''}
                    onChange={(e) =>
                      patch({ coupon: { ...adjustments.coupon, maxCap: parseFloat(e.target.value) || 0 } })
                    }
                  />
                </div>
              </div>

              {/* Additional Charges */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="form-label">Additional Charges (carry bag, delivery, etc.)</div>
                {adjustments.additionalCharges.map((chg) => (
                  <div key={chg.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                    <span>{chg.label}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong className="tabular">{formatINR(chg.amount, true)}</strong>
                      <button type="button" className="mini-action-btn delete" onClick={() => removeCharge(chg.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="form-row">
                  <input
                    type="text"
                    placeholder="Label (e.g. Carry bag)"
                    value={newChargeLabel}
                    onChange={(e) => setNewChargeLabel(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      placeholder="₹"
                      value={newChargeAmt}
                      onChange={(e) => setNewChargeAmt(e.target.value)}
                    />
                    <button type="button" className="btn btn-sm btn-primary" onClick={addCharge}>
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Rounding & Actual Checkout Bill */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="setting-row" style={{ padding: 0, borderBottom: 'none' }}>
                  <div>
                    <div className="setting-title" style={{ fontSize: '0.86rem' }}>Auto Round to Nearest ₹1</div>
                    <div className="setting-desc">Matches supermarket cash rounding</div>
                  </div>
                  <button
                    type="button"
                    className={`switch ${adjustments.autoRound ? 'on' : ''}`}
                    onClick={() => patch({ autoRound: !adjustments.autoRound })}
                    aria-label="Toggle auto rounding"
                  >
                    <span className="switch-knob" />
                  </button>
                </div>

                <div className="form-field">
                  <label className="form-label">Manual Adjustment (± ₹)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    placeholder="e.g. -2 or +5"
                    value={adjustments.manualRoundAdjustment || ''}
                    onChange={(e) =>
                      patch({ manualRoundAdjustment: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">Actual Checkout Bill (₹ from receipt)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    placeholder="Leave blank to use estimated total"
                    value={adjustments.actualCheckoutBill ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      patch({
                        actualCheckoutBill: val === '' ? null : Math.max(0, parseFloat(val) || 0),
                      });
                    }}
                  />
                  <span className="form-hint">
                    Compare your live estimate against the final printed counter bill.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onSaveAsTemplate}
            disabled={session.items.length === 0}
          >
            <Bookmark size={16} />
            Save List
          </button>
          <button
            type="button"
            id="complete-trip-btn"
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={session.items.length === 0}
            onClick={onCompleteTrip}
          >
            <CheckCircle2 size={17} />
            Finish & Save Trip
          </button>
        </div>
      </div>
    </div>
  );
};
