import React, { useState } from 'react';
import {
  BookmarkCheck,
  Copy,
  History,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  FrequentProduct,
  GroceryCategory,
  HistoryRecord,
  ProductUnit,
  SavedList,
} from '../types';
import {
  CATEGORIES,
  formatDateShort,
  formatINR,
  generateId,
  STORE_COLORS,
  UNIT_SHORT,
  UNITS,
} from '../utils/constants';

/* ---------------- SHOPPING HISTORY VIEW ---------------- */
interface HistoryViewProps {
  history: HistoryRecord[];
  selectedRecord: HistoryRecord | null;
  onSelectRecord: (rec: HistoryRecord | null) => void;
  onReshop: (rec: HistoryRecord) => void;
  onDeleteRecord: (id: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  selectedRecord,
  onSelectRecord,
  onReshop,
  onDeleteRecord,
}) => {
  const totalSpent = history.reduce((sum, r) => sum + r.summary.finalPayable, 0);
  const totalSaved = history.reduce((sum, r) => sum + r.summary.totalSavings, 0);

  return (
    <div className="page-container">
      <div className="stat-grid-3">
        <div className="card stat-tile">
          <div className="stat-tile-label">Total Trips</div>
          <div className="stat-tile-val tabular">{history.length}</div>
        </div>
        <div className="card stat-tile">
          <div className="stat-tile-label">Total Spent</div>
          <div className="stat-tile-val tabular">{formatINR(totalSpent)}</div>
        </div>
        <div className="card stat-tile">
          <div className="stat-tile-label">Total Saved</div>
          <div className="stat-tile-val primary tabular">{formatINR(totalSaved)}</div>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon"><History size={26} /></div>
          <h3 className="empty-title">No shopping history yet</h3>
          <p className="empty-desc">Finish a shopping trip from your Live Bill Summary to track receipts and monthly expenses.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {history.map((rec) => (
            <div key={rec.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <button
                  style={{ textAlign: 'left', flex: 1, minWidth: 0 }}
                  onClick={() => onSelectRecord(rec)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="tag-dot" style={{ background: STORE_COLORS[rec.store] }} />
                    <strong style={{ fontSize: '0.96rem' }}>
                      {rec.store === 'Other' && rec.customStoreName ? rec.customStoreName : rec.store} · {rec.title}
                    </strong>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
                    {formatDateShort(rec.date)} · {rec.summary.itemCount} items
                    {rec.summary.actualCheckoutBill !== null && (
                      <span className="badge badge-teal" style={{ marginLeft: 6 }}>Actual Receipt</span>
                    )}
                  </div>
                </button>
                <div style={{ textAlign: 'right' }} className="tabular">
                  <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{formatINR(rec.summary.finalPayable)}</div>
                  {rec.summary.totalSavings > 0 && (
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--primary)' }}>
                      Saved {formatINR(rec.summary.totalSavings)}
                    </div>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, paddingTop: 8, borderTop: '1px dashed var(--border)' }}>
                <button className="btn btn-sm btn-secondary" onClick={() => onSelectRecord(rec)}>
                  View Receipt
                </button>
                <button className="btn btn-sm btn-outline-primary" onClick={() => onReshop(rec)}>
                  <RefreshCw size={13} /> Re-shop
                </button>
                <button
                  className="mini-action-btn delete"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => onDeleteRecord(rec.id)}
                  aria-label="Delete history record"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Receipt Detail Modal */}
      {selectedRecord && (
        <div className="modal-backdrop" onClick={() => onSelectRecord(null)} role="dialog" aria-modal="true">
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-handle" />
            <div className="modal-header">
              <div>
                <h2 className="modal-title">{selectedRecord.title}</h2>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {selectedRecord.store} · {formatDateShort(selectedRecord.date)}
                </div>
              </div>
              <button className="icon-btn" onClick={() => onSelectRecord(null)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <div className="card">
                {selectedRecord.items.map((it) => (
                  <div key={it.id} className="bill-row" style={{ borderBottom: '1px dashed var(--border)' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{it.name}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {it.quantity} {UNIT_SHORT[it.unit]} × {formatINR(it.pricePerUnit)}
                      </div>
                    </div>
                    <strong className="tabular">{formatINR(it.quantity * it.pricePerUnit)}</strong>
                  </div>
                ))}
                <div className="bill-row muted" style={{ marginTop: 8 }}>
                  <span>Original Subtotal</span>
                  <span className="tabular">{formatINR(selectedRecord.summary.originalSubtotal, true)}</span>
                </div>
                <div className="bill-row discount">
                  <span>Total Discounts</span>
                  <span className="tabular">-{formatINR(selectedRecord.summary.totalDiscount, true)}</span>
                </div>
                {selectedRecord.summary.estimatedExclusiveTax > 0 && (
                  <div className="bill-row muted">
                    <span>Exclusive GST</span>
                    <span className="tabular">+{formatINR(selectedRecord.summary.estimatedExclusiveTax, true)}</span>
                  </div>
                )}
                <div className="bill-row total">
                  <span>{selectedRecord.summary.actualCheckoutBill !== null ? 'Actual Checkout Bill' : 'Final Payable'}</span>
                  <span className="tabular">{formatINR(selectedRecord.summary.finalPayable, true)}</span>
                </div>
                {selectedRecord.summary.actualCheckoutBill !== null && (
                  <div className="bill-row muted" style={{ fontSize: '0.8rem' }}>
                    <span>Estimated was {formatINR(selectedRecord.summary.estimatedTotal, true)}</span>
                    <span className="tabular">
                      Diff: {(selectedRecord.summary.checkoutDifference || 0) > 0 ? '+' : ''}
                      {formatINR(selectedRecord.summary.checkoutDifference || 0, true)}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => onSelectRecord(null)}>Close</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { onReshop(selectedRecord); onSelectRecord(null); }}>
                <RefreshCw size={16} /> Load Into Active Cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------------- SAVED GROCERY LISTS VIEW ---------------- */
interface SavedListsViewProps {
  savedLists: SavedList[];
  onLoadList: (list: SavedList, mode: 'replace' | 'merge') => void;
  onDuplicateList: (list: SavedList) => void;
  onDeleteList: (id: string) => void;
  onSaveCurrentCart: () => void;
}

export const SavedListsView: React.FC<SavedListsViewProps> = ({
  savedLists,
  onLoadList,
  onDuplicateList,
  onDeleteList,
  onSaveCurrentCart,
}) => (
  <div className="page-container">
    <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <div>
        <h2 className="card-title"><BookmarkCheck size={18} /> Saved Grocery Lists</h2>
        <p className="card-subtitle">Reuse monthly essentials or weekly produce baskets in one tap</p>
      </div>
      <button className="btn btn-sm btn-primary" onClick={onSaveCurrentCart}>
        <Plus size={14} /> Save Current Cart
      </button>
    </div>

    {savedLists.length === 0 ? (
      <div className="card empty-state">
        <div className="empty-icon"><BookmarkCheck size={26} /></div>
        <h3 className="empty-title">No saved lists yet</h3>
        <p className="empty-desc">Save your active shopping list to reuse it on your next DMart or supermarket visit.</p>
      </div>
    ) : (
      savedLists.map((list) => {
        const est = list.items.reduce((sum, i) => sum + i.quantity * i.pricePerUnit, 0);
        return (
          <section key={list.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="tag-dot" style={{ background: STORE_COLORS[list.store] }} />
                  <h3 className="card-title">{list.name}</h3>
                </div>
                <div className="card-subtitle">
                  {list.store} · {list.items.length} items · Est. {formatINR(est)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button className="mini-action-btn" onClick={() => onDuplicateList(list)} title="Duplicate list">
                  <Copy size={15} />
                </button>
                <button className="mini-action-btn delete" onClick={() => onDeleteList(list.id)} title="Delete list">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {list.items.slice(0, 5).map((i) => i.name).join(', ')}
              {list.items.length > 5 ? ` +${list.items.length - 5} more` : ''}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sm btn-primary" onClick={() => onLoadList(list, 'replace')}>
                Load List
              </button>
              <button className="btn btn-sm btn-secondary" onClick={() => onLoadList(list, 'merge')}>
                Merge into Cart
              </button>
            </div>
          </section>
        );
      })
    )}
  </div>
);

/* ---------------- FREQUENT PRODUCTS VIEW ---------------- */
interface FrequentProductsViewProps {
  frequentProducts: FrequentProduct[];
  onSaveFrequent: (items: FrequentProduct[]) => void;
  onQuickAddToCart: (fp: FrequentProduct) => void;
}

export const FrequentProductsView: React.FC<FrequentProductsViewProps> = ({
  frequentProducts,
  onSaveFrequent,
  onQuickAddToCart,
}) => {
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState<ProductUnit>('kg');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<GroceryCategory>('Other');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item: FrequentProduct = {
      id: generateId('fp'),
      name: name.trim(),
      category,
      defaultQuantity: Math.max(0.1, parseFloat(qty) || 1),
      unit,
      defaultPrice: Math.max(0, parseFloat(price) || 0),
      usageCount: 1,
      lastUsedAt: new Date().toISOString(),
    };
    onSaveFrequent([item, ...frequentProducts]);
    setName('');
    setPrice('');
  };

  return (
    <div className="page-container">
      <form className="card" onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 className="card-title"><Star size={18} /> Add Frequently Purchased Staple</h2>
        <div className="form-row">
          <input type="text" placeholder="Product name" value={name} onChange={(e) => setName(e.target.value)} required />
          <select value={category} onChange={(e) => setCategory(e.target.value as GroceryCategory)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="form-row-3">
          <input type="number" inputMode="decimal" step="any" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
          <select value={unit} onChange={(e) => setUnit(e.target.value as ProductUnit)}>
            {UNITS.map((u) => <option key={u.value} value={u.value}>{u.short}</option>)}
          </select>
          <input type="number" inputMode="decimal" step="any" placeholder="₹ / unit" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-sm btn-primary" style={{ alignSelf: 'flex-end' }}>
          <Plus size={15} /> Save Staple
        </button>
      </form>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 8 }}>Your Grocery Staples ({frequentProducts.length})</h3>
        {frequentProducts.map((fp) => (
          <div key={fp.id} className="list-item-row">
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{fp.name}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {fp.defaultQuantity} {UNIT_SHORT[fp.unit]} @ {formatINR(fp.defaultPrice)} · {fp.category}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button className="btn btn-sm btn-outline-primary" onClick={() => onQuickAddToCart(fp)}>
                <Plus size={13} /> Cart
              </button>
              <button
                className="mini-action-btn delete"
                onClick={() => onSaveFrequent(frequentProducts.filter((x) => x.id !== fp.id))}
                aria-label={`Remove ${fp.name}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
