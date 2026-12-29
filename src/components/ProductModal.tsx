import React, { useEffect, useMemo, useState } from 'react';
import { Percent, Tag, X } from 'lucide-react';
import {
  FrequentProduct,
  GroceryCategory,
  GstMode,
  ProductDiscountType,
  ProductItem,
  ProductUnit,
} from '../types';
import { calculateLineItem, guessCategory, round2 } from '../utils/calculator';
import {
  CATEGORIES,
  DISCOUNT_LABELS,
  formatINR,
  generateId,
  QUICK_GST_RATES,
  UNITS,
} from '../utils/constants';

interface ProductModalProps {
  isOpen: boolean;
  editingItem: ProductItem | null;
  initialDraft?: Partial<ProductItem> | null;
  defaultGstMode: GstMode;
  frequentProducts: FrequentProduct[];
  onClose: () => void;
  onSave: (item: ProductItem) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  editingItem,
  initialDraft,
  defaultGstMode,
  frequentProducts,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<GroceryCategory>('Other');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<ProductUnit>('packets');
  const [priceInputMode, setPriceInputMode] = useState<'unit' | 'total'>('unit');
  const [priceValue, setPriceValue] = useState('');
  const [discountType, setDiscountType] = useState<ProductDiscountType>('none');
  const [discountValue, setDiscountValue] = useState('');
  const [gstRate, setGstRate] = useState('0');
  const [gstMode, setGstMode] = useState<GstMode>(defaultGstMode);
  const [purchased, setPurchased] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setShowSuggestions(false);
    if (editingItem) {
      setName(editingItem.name);
      setCategory(editingItem.category);
      setQuantity(String(editingItem.quantity));
      setUnit(editingItem.unit);
      setPriceInputMode('unit');
      setPriceValue(String(editingItem.pricePerUnit));
      setDiscountType(editingItem.discountType);
      setDiscountValue(editingItem.discountValue > 0 ? String(editingItem.discountValue) : '');
      setGstRate(String(editingItem.gstRate || 0));
      setGstMode(editingItem.gstMode);
      setPurchased(editingItem.purchased);
      setNotes(editingItem.notes || '');
    } else if (initialDraft) {
      const qty = initialDraft.quantity ?? 1;
      setName(initialDraft.name || '');
      setCategory(initialDraft.category || guessCategory(initialDraft.name || ''));
      setQuantity(String(qty));
      setUnit(initialDraft.unit || 'packets');
      setPriceInputMode('unit');
      setPriceValue(initialDraft.pricePerUnit !== undefined ? String(initialDraft.pricePerUnit) : '');
      setDiscountType(initialDraft.discountType || 'none');
      setDiscountValue(initialDraft.discountValue ? String(initialDraft.discountValue) : '');
      setGstRate(String(initialDraft.gstRate ?? 0));
      setGstMode(initialDraft.gstMode || defaultGstMode);
      setPurchased(Boolean(initialDraft.purchased));
      setNotes(initialDraft.notes || '');
    } else {
      setName('');
      setCategory('Other');
      setQuantity('1');
      setUnit('packets');
      setPriceInputMode('unit');
      setPriceValue('');
      setDiscountType('none');
      setDiscountValue('');
      setGstRate('0');
      setGstMode(defaultGstMode);
      setPurchased(false);
      setNotes('');
    }
  }, [isOpen, editingItem, initialDraft, defaultGstMode]);

  const parsedQty = Math.max(0, parseFloat(quantity) || 0);
  const parsedPrice = Math.max(0, parseFloat(priceValue) || 0);
  const computedUnitPrice = useMemo(() => {
    if (priceInputMode === 'total') {
      return parsedQty > 0 ? round2(parsedPrice / parsedQty) : 0;
    }
    return round2(parsedPrice);
  }, [priceInputMode, parsedQty, parsedPrice]);

  const preview = useMemo(() => {
    const temp: ProductItem = {
      id: 'preview',
      name: name || 'Item',
      category,
      quantity: parsedQty,
      unit,
      pricePerUnit: computedUnitPrice,
      discountType,
      discountValue: parseFloat(discountValue) || 0,
      gstRate: parseFloat(gstRate) || 0,
      gstMode,
      purchased,
      addedAt: '',
    };
    return calculateLineItem(temp);
  }, [name, category, parsedQty, unit, computedUnitPrice, discountType, discountValue, gstRate, gstMode, purchased]);

  const suggestions = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (!q || editingItem) return [];
    return frequentProducts
      .filter((fp) => fp.name.toLowerCase().includes(q) && fp.name.toLowerCase() !== q)
      .slice(0, 5);
  }, [name, frequentProducts, editingItem]);

  if (!isOpen) return null;

  const handlePickSuggestion = (fp: FrequentProduct) => {
    setName(fp.name);
    setCategory(fp.category);
    setQuantity(String(fp.defaultQuantity));
    setUnit(fp.unit);
    setPriceInputMode('unit');
    setPriceValue(String(fp.defaultPrice));
    setShowSuggestions(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a product name.');
      return;
    }
    if (parsedQty <= 0) {
      setError('Quantity must be greater than 0.');
      return;
    }
    if (parsedPrice < 0 || Number.isNaN(parseFloat(priceValue))) {
      setError('Please enter a valid price.');
      return;
    }
    const dVal = parseFloat(discountValue) || 0;
    if (discountType === 'percent' && (dVal < 0 || dVal > 100)) {
      setError('Percentage discount must be between 0% and 100%.');
      return;
    }
    if (discountType === 'flat' && dVal > preview.grossAmount) {
      setError(`Flat discount cannot exceed the product price (${formatINR(preview.grossAmount)}).`);
      return;
    }
    const gRate = parseFloat(gstRate) || 0;
    if (gRate < 0 || gRate > 100) {
      setError('GST rate must be between 0% and 100%.');
      return;
    }

    const item: ProductItem = {
      id: editingItem ? editingItem.id : generateId('item'),
      name: trimmed,
      category,
      quantity: round2(parsedQty),
      unit,
      pricePerUnit: computedUnitPrice,
      discountType,
      discountValue: discountType === 'percent' || discountType === 'flat' ? round2(dVal) : 0,
      gstRate: round2(gRate),
      gstMode,
      purchased,
      notes: notes.trim() || undefined,
      addedAt: editingItem ? editingItem.addedAt : new Date().toISOString(),
    };
    onSave(item);
    onClose();
  };

  const discountTypes: ProductDiscountType[] = ['none', 'percent', 'flat', 'bogo', 'b2g1', 'b3g1'];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-handle" />
        <div className="modal-header">
          <h2 className="modal-title" id="product-modal-title">
            {editingItem ? 'Edit Grocery Product' : 'Add Grocery Product'}
          </h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div className="modal-body">
            {error && (
              <div className="alert-banner danger" role="alert">
                {error}
              </div>
            )}

            {/* Product Name with Autocomplete */}
            <div className="form-field autocomplete-wrap">
              <label className="form-label" htmlFor="prod-name-input">
                Product Name *
              </label>
              <input
                id="prod-name-input"
                type="text"
                placeholder="e.g. Rice, Cooking Oil, Milk, Sugar"
                value={name}
                autoFocus
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!editingItem && val.trim().length >= 3) {
                    const guessed = guessCategory(val);
                    if (guessed !== 'Other') setCategory(guessed);
                  }
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="autocomplete-list">
                  {suggestions.map((fp) => (
                    <button
                      type="button"
                      key={fp.id}
                      className="autocomplete-item"
                      onMouseDown={() => handlePickSuggestion(fp)}
                    >
                      <span>
                        <strong>{fp.name}</strong>{' '}
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                          ({fp.defaultQuantity} {fp.unit})
                        </span>
                      </span>
                      <span className="tabular" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {formatINR(fp.defaultPrice)}/{fp.unit}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quantity, Unit & Category */}
            <div className="form-row">
              <div className="form-field">
                <label className="form-label" htmlFor="prod-qty-input">Quantity *</label>
                <input
                  id="prod-qty-input"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="prod-unit-select">Unit</label>
                <select
                  id="prod-unit-select"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as ProductUnit)}
                >
                  {UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Price Entry Mode (Unit vs Total) */}
            <div className="form-field">
              <div className="form-label">
                <span>{priceInputMode === 'unit' ? `Price per ${unit} (₹) *` : 'Total Shelf Price (₹) *'}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`chip ${priceInputMode === 'unit' ? 'active' : ''}`}
                    style={{ padding: '3px 9px', fontSize: '0.7rem' }}
                    onClick={() => {
                      if (priceInputMode === 'total' && parsedQty > 0 && parsedPrice > 0) {
                        setPriceValue(String(round2(parsedPrice / parsedQty)));
                      }
                      setPriceInputMode('unit');
                    }}
                  >
                    Per {unit}
                  </button>
                  <button
                    type="button"
                    className={`chip ${priceInputMode === 'total' ? 'active' : ''}`}
                    style={{ padding: '3px 9px', fontSize: '0.7rem' }}
                    onClick={() => {
                      if (priceInputMode === 'unit' && parsedQty > 0 && parsedPrice > 0) {
                        setPriceValue(String(round2(parsedPrice * parsedQty)));
                      }
                      setPriceInputMode('total');
                    }}
                  >
                    Total Price
                  </button>
                </div>
              </div>
              <input
                id="prod-price-input"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder={priceInputMode === 'unit' ? 'e.g. 60' : 'e.g. 300'}
                value={priceValue}
                onChange={(e) => setPriceValue(e.target.value)}
              />
              {priceInputMode === 'total' && parsedQty > 0 && parsedPrice > 0 && (
                <span className="form-hint tabular">
                  Calculated unit price: {formatINR(computedUnitPrice)} per {unit}
                </span>
              )}
            </div>

            {/* Category */}
            <div className="form-field">
              <label className="form-label" htmlFor="prod-category-select">Category</label>
              <select
                id="prod-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as GroceryCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Product-Level Discount (Mutually Exclusive — prevents double discounting!) */}
            <div className="form-field">
              <label className="form-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Tag size={14} /> Product Discount / Offer
                </span>
                <span style={{ fontWeight: 500, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  One offer per item
                </span>
              </label>
              <div className="chip-row">
                {discountTypes.map((dt) => (
                  <button
                    type="button"
                    key={dt}
                    className={`chip ${discountType === dt ? 'active' : ''}`}
                    onClick={() => {
                      setDiscountType(dt);
                      if (dt !== 'percent' && dt !== 'flat') setDiscountValue('');
                    }}
                  >
                    {DISCOUNT_LABELS[dt]}
                  </button>
                ))}
              </div>
              {(discountType === 'percent' || discountType === 'flat') && (
                <input
                  id="prod-discount-value"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  max={discountType === 'percent' ? 100 : undefined}
                  placeholder={discountType === 'percent' ? 'Discount % (e.g. 10)' : 'Discount amount in ₹ (e.g. 50)'}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              )}
              {preview.offerHint && (
                <span className="form-hint" style={{ color: 'var(--amber-fg)', fontWeight: 600 }}>
                  Tip: {preview.offerHint}
                </span>
              )}
            </div>

            {/* Optional GST Rate (NEVER assumed automatically!) */}
            <div className="form-field">
              <label className="form-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Percent size={14} /> GST Rate (Optional — not assumed)
                </span>
              </label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {QUICK_GST_RATES.map((rate) => (
                  <button
                    type="button"
                    key={rate}
                    className={`chip ${Number(gstRate) === rate ? 'active' : ''}`}
                    style={{ padding: '5px 10px' }}
                    onClick={() => setGstRate(String(rate))}
                  >
                    {rate === 0 ? 'None' : `${rate}%`}
                  </button>
                ))}
                <input
                  id="prod-gst-input"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  max="100"
                  placeholder="Custom %"
                  value={gstRate}
                  onChange={(e) => setGstRate(e.target.value)}
                  style={{ width: 92, padding: '6px 9px', fontSize: '0.84rem' }}
                />
              </div>
              {Number(gstRate) > 0 && (
                <div className="segmented" style={{ marginTop: 4 }}>
                  <button
                    type="button"
                    className={`segmented-btn ${gstMode === 'exclusive' ? 'active' : ''}`}
                    onClick={() => setGstMode('exclusive')}
                  >
                    GST Exclusive (+ tax)
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn ${gstMode === 'inclusive' ? 'active' : ''}`}
                    onClick={() => setGstMode('inclusive')}
                  >
                    GST Inclusive (in MRP)
                  </button>
                </div>
              )}
            </div>

            {/* Notes & Purchased Checkbox */}
            <div className="form-field">
              <label className="form-label" htmlFor="prod-notes-input">Notes (optional)</label>
              <input
                id="prod-notes-input"
                type="text"
                placeholder="Brand, aisle, pack size..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={purchased}
                onChange={(e) => setPurchased(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--primary)' }}
              />
              Already picked / in physical trolley
            </label>

            {/* Live Calculation Preview */}
            <div className="calc-preview tabular">
              <div className="calc-preview-row">
                <span style={{ color: 'var(--text-secondary)' }}>
                  Gross ({parsedQty} × {formatINR(computedUnitPrice)})
                </span>
                <strong>{formatINR(preview.grossAmount)}</strong>
              </div>
              {preview.discountAmount > 0 && (
                <div className="calc-preview-row" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                  <span>
                    Discount{preview.freeUnits > 0 ? ` (${preview.freeUnits} free)` : ''}
                  </span>
                  <span>-{formatINR(preview.discountAmount)}</span>
                </div>
              )}
              {preview.lineTaxBeforeBillDiscount > 0 && (
                <div className="calc-preview-row" style={{ color: 'var(--text-secondary)' }}>
                  <span>
                    GST ({preview.taxRate}% {preview.taxMode})
                  </span>
                  <span>
                    {preview.taxMode === 'exclusive' ? '+' : 'incl. '}
                    {formatINR(preview.lineTaxBeforeBillDiscount)}
                  </span>
                </div>
              )}
              <div className="calc-preview-row calc-preview-final">
                <span>Final Product Price</span>
                <span>{formatINR(preview.finalProductPrice)}</span>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} style={{ flex: 0.7 }}>
              Cancel
            </button>
            <button type="submit" id="save-product-btn" className="btn btn-primary" style={{ flex: 1.5 }}>
              {editingItem ? 'Update Product' : 'Add to Cart'} · {formatINR(preview.finalProductPrice)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
