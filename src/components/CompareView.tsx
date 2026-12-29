import React, { useState } from 'react';
import { Award, Plus, Scale, Trash2, X } from 'lucide-react';
import {
  GroceryCategory,
  PriceComparisonItem,
  ProductUnit,
  StoreName,
} from '../types';
import { findBestStoreEntry } from '../utils/calculator';
import {
  CATEGORIES,
  formatINR,
  generateId,
  STORE_COLORS,
  STORES,
  UNIT_SHORT,
  UNITS,
} from '../utils/constants';

interface CompareViewProps {
  comparisons: PriceComparisonItem[];
  onSaveComparisons: (items: PriceComparisonItem[]) => void;
  onNotify: (msg: string) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  comparisons,
  onSaveComparisons,
  onNotify,
}) => {
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<GroceryCategory>('Rice and grains');
  const [addingForId, setAddingForId] = useState<string | null>(null);
  const [entryStore, setEntryStore] = useState<StoreName>('DMart');
  const [entryPrice, setEntryPrice] = useState('');
  const [entryQty, setEntryQty] = useState('1');
  const [entryUnit, setEntryUnit] = useState<ProductUnit>('kg');

  const createComparison = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prodName.trim();
    if (!trimmed) return;
    const item: PriceComparisonItem = {
      id: generateId('cmp'),
      productName: trimmed,
      category: prodCategory,
      entries: [],
      updatedAt: new Date().toISOString(),
    };
    onSaveComparisons([item, ...comparisons]);
    setProdName('');
    setShowNewProduct(false);
    setAddingForId(item.id);
    onNotify(`Added "${trimmed}" for price comparison.`);
  };

  const addEntry = (e: React.FormEvent, cmpId: string) => {
    e.preventDefault();
    const p = Math.max(0, parseFloat(entryPrice) || 0);
    const q = Math.max(0.01, parseFloat(entryQty) || 1);
    if (p <= 0) return;

    const updated = comparisons.map((cmp) => {
      if (cmp.id !== cmpId) return cmp;
      const entry = {
        id: generateId('ent'),
        store: entryStore,
        price: p,
        quantity: q,
        unit: entryUnit,
        updatedAt: new Date().toISOString(),
      };
      return { ...cmp, entries: [...cmp.entries, entry], updatedAt: new Date().toISOString() };
    });
    onSaveComparisons(updated);
    setEntryPrice('');
    setAddingForId(null);
    onNotify(`Saved ${entryStore} price.`);
  };

  const deleteEntry = (cmpId: string, entryId: string) => {
    onSaveComparisons(
      comparisons.map((cmp) =>
        cmp.id === cmpId ? { ...cmp, entries: cmp.entries.filter((x) => x.id !== entryId) } : cmp
      )
    );
  };

  const deleteComparison = (cmpId: string) => {
    onSaveComparisons(comparisons.filter((cmp) => cmp.id !== cmpId));
    onNotify('Removed price comparison.');
  };

  return (
    <div className="page-container">
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 className="card-title"><Scale size={18} /> Store Price Comparison</h2>
          <p className="card-subtitle">Compare the same grocery item across DMart, Reliance Smart, More & BigBasket</p>
        </div>
        <button className="btn btn-sm btn-primary" onClick={() => setShowNewProduct((s) => !s)}>
          <Plus size={15} /> Compare Product
        </button>
      </div>

      {showNewProduct && (
        <form className="card" onSubmit={createComparison} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-label">New Product to Compare</div>
          <div className="form-row">
            <input
              type="text"
              placeholder="e.g. Toor Dal, Atta, Detergent"
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              autoFocus
            />
            <select value={prodCategory} onChange={(e) => setProdCategory(e.target.value as GroceryCategory)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowNewProduct(false)}>Cancel</button>
            <button type="submit" className="btn btn-sm btn-primary">Create</button>
          </div>
        </form>
      )}

      {comparisons.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon"><Scale size={26} /></div>
          <h3 className="empty-title">No price comparisons yet</h3>
          <p className="empty-desc">Add a grocery item to compare its price per kg/L across stores.</p>
        </div>
      ) : (
        comparisons.map((cmp) => {
          const { bestEntryId, normalizedMap, maxSavingsPerUnit } = findBestStoreEntry(cmp.entries);
          return (
            <section className="card" key={cmp.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h3 className="card-title">{cmp.productName}</h3>
                  <div className="card-subtitle">
                    {cmp.category}
                    {maxSavingsPerUnit > 0 ? ` · Save up to ${formatINR(maxSavingsPerUnit, true)} per unit` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setAddingForId(addingForId === cmp.id ? null : cmp.id)}
                  >
                    <Plus size={14} /> Store Price
                  </button>
                  <button className="mini-action-btn delete" onClick={() => deleteComparison(cmp.id)} aria-label="Delete comparison">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {addingForId === cmp.id && (
                <form
                  onSubmit={(e) => addEntry(e, cmp.id)}
                  style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <div className="form-row">
                    <select value={entryStore} onChange={(e) => setEntryStore(e.target.value as StoreName)}>
                      {STORES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      placeholder="Price ₹"
                      value={entryPrice}
                      onChange={(e) => setEntryPrice(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-row">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0.01"
                      placeholder="Quantity"
                      value={entryQty}
                      onChange={(e) => setEntryQty(e.target.value)}
                    />
                    <select value={entryUnit} onChange={(e) => setEntryUnit(e.target.value as ProductUnit)}>
                      {UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-sm btn-secondary" onClick={() => setAddingForId(null)}>
                      <X size={14} />
                    </button>
                    <button type="submit" className="btn btn-sm btn-primary">Add Price</button>
                  </div>
                </form>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {cmp.entries.length === 0 ? (
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    No store prices added yet. Tap &ldquo;+ Store Price&rdquo; above.
                  </div>
                ) : (
                  cmp.entries.map((entry) => {
                    const isBest = entry.id === bestEntryId && cmp.entries.length > 1;
                    const norm = normalizedMap[entry.id];
                    return (
                      <div key={entry.id} className={`compare-entry ${isBest ? 'best' : ''}`}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="tag-dot" style={{ background: STORE_COLORS[entry.store] }} />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                              {entry.store}
                              {isBest && (
                                <span className="badge badge-green">
                                  <Award size={11} /> Lowest
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }} className="tabular">
                              {entry.quantity} {UNIT_SHORT[entry.unit]} pack
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ textAlign: 'right' }} className="tabular">
                            <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{formatINR(entry.price)}</div>
                            {norm && (
                              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: isBest ? 'var(--primary)' : 'var(--text-muted)' }}>
                                {formatINR(norm.unitPrice, true)}/{norm.baseUnit}
                              </div>
                            )}
                          </div>
                          <button className="mini-action-btn delete" onClick={() => deleteEntry(cmp.id, entry.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
};
