import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  Copy,
  Edit2,
  Mic,
  MicOff,
  Minus,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  X,
} from 'lucide-react';
import {
  BillSummary,
  BudgetStatus,
  FrequentProduct,
  GroceryCategory,
  ProductItem,
  ShoppingSession,
} from '../types';
import { parseVoiceProduct } from '../utils/calculator';
import {
  CATEGORY_COLORS,
  DISCOUNT_LABELS,
  formatINR,
  formatNumber,
  UNIT_SHORT,
} from '../utils/constants';

interface ShoppingCartViewProps {
  session: ShoppingSession;
  summary: BillSummary;
  budgetStatus: BudgetStatus;
  frequentProducts: FrequentProduct[];
  onAddClick: (draft?: Partial<ProductItem>) => void;
  onEditItem: (item: ProductItem) => void;
  onDuplicateItem: (item: ProductItem) => void;
  onDeleteItem: (item: ProductItem) => void;
  onTogglePurchased: (id: string) => void;
  onStepQuantity: (id: string, delta: number) => void;
  onQuickAddFrequent: (fp: FrequentProduct) => void;
  onSaveAsTemplate: () => void;
  onNewList: () => void;
  onNotify: (msg: string) => void;
}

interface SpeechRecResult {
  results: { [index: number]: { [index: number]: { transcript: string } } };
}
interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecResult) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export const ShoppingCartView: React.FC<ShoppingCartViewProps> = ({
  session,
  summary,
  budgetStatus,
  frequentProducts,
  onAddClick,
  onEditItem,
  onDuplicateItem,
  onDeleteItem,
  onTogglePurchased,
  onStepQuantity,
  onQuickAddFrequent,
  onSaveAsTemplate,
  onNewList,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | GroceryCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'purchased'>('all');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecInstance | null>(null);

  const usedCategories = useMemo(() => {
    const set = new Set<GroceryCategory>();
    session.items.forEach((item) => set.add(item.category));
    return Array.from(set);
  }, [session.items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return session.items.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (statusFilter === 'pending' && item.purchased) return false;
      if (statusFilter === 'purchased' && !item.purchased) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [session.items, search, selectedCategory, statusFilter]);

  const topFrequent = useMemo(
    () => [...frequentProducts].sort((a, b) => b.usageCount - a.usageCount).slice(0, 10),
    [frequentProducts]
  );

  const handleVoiceEntry = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      onNotify('Voice entry is not supported on this browser. Try Chrome on Android.');
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setIsListening(true);
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        const parsed = parseVoiceProduct(transcript);
        if (parsed) {
          onAddClick({
            name: parsed.name,
            quantity: parsed.quantity,
            unit: parsed.unit,
            pricePerUnit: parsed.pricePerUnit,
            category: parsed.category,
          });
          onNotify(`Heard: "${transcript}"`);
        } else {
          onNotify(`Could not parse "${transcript}". Try: "2 kg sugar 100"`);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        onNotify('Voice capture stopped. Check microphone permissions.');
      };
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
      onNotify('Could not start voice recognition.');
    }
  };

  const progressClass =
    budgetStatus.level === 'exceeded'
      ? 'over'
      : budgetStatus.level === 'warn90'
        ? 'warn-90'
        : budgetStatus.level === 'warn75'
          ? 'warn-75'
          : budgetStatus.level === 'warn50'
            ? 'warn-50'
            : '';

  return (
    <div className="page-container">
      {/* Compact Session & Budget Header */}
      <section className="card" style={{ padding: '14px 16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem' }}>{session.title}</div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {summary.itemCount} items · {summary.purchasedCount} checked · Qty {formatNumber(summary.totalQuantity)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="btn btn-sm btn-secondary"
              onClick={onSaveAsTemplate}
              disabled={session.items.length === 0}
              title="Save as reusable list"
            >
              <Bookmark size={14} />
              Save
            </button>
            <button
              className="btn btn-sm btn-secondary"
              onClick={onNewList}
              title="Start new list"
            >
              New
            </button>
            <button
              id="cart-add-product-btn"
              className="btn btn-sm btn-primary desktop-only"
              onClick={() => onAddClick()}
            >
              <Plus size={15} />
              Add Product
            </button>
          </div>
        </div>

        {session.budget > 0 && (
          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 6, fontWeight: 600 }}>
              <span style={{ color: 'var(--text-secondary)' }}>
                Budget {formatINR(session.budget)} ({budgetStatus.percentUsed}%)
              </span>
              <span
                className="tabular"
                style={{
                  color: budgetStatus.level === 'exceeded' ? 'var(--danger)' : 'var(--primary)',
                }}
              >
                {budgetStatus.level === 'exceeded'
                  ? `Over by ${formatINR(Math.abs(budgetStatus.remaining))}`
                  : `${formatINR(budgetStatus.remaining)} left`}
              </span>
            </div>
            <div className="progress-track">
              <div
                className={`progress-fill ${progressClass}`}
                style={{ width: `${Math.min(100, budgetStatus.percentUsed)}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Budget Alert */}
      {budgetStatus.message && (
        <div
          className={`alert-banner ${
            budgetStatus.level === 'exceeded'
              ? 'danger'
              : budgetStatus.level === 'warn90' || budgetStatus.level === 'warn75'
                ? 'warning'
                : 'info'
          }`}
          role="alert"
        >
          <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
          <div className="alert-banner-body">{budgetStatus.message}</div>
        </div>
      )}

      {/* Search + Voice Entry */}
      <div className="search-bar-row">
        <div className="search-input-wrap">
          <Search size={17} className="search-icon" />
          <input
            id="cart-search-input"
            type="text"
            placeholder="Search products or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              aria-label="Clear search"
              onClick={() => setSearch('')}
              style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <button
          id="voice-entry-btn"
          className={`voice-btn ${isListening ? 'listening' : ''}`}
          onClick={handleVoiceEntry}
          title='Voice add (e.g. "2 kg sugar 100")'
          aria-label="Voice-based product entry"
        >
          {isListening ? <MicOff size={19} /> : <Mic size={19} />}
        </button>
      </div>

      {/* Quick-Add Frequently Purchased Items */}
      {topFrequent.length > 0 && (
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>
            Quick Add Staples
          </div>
          <div className="chip-row">
            {topFrequent.map((fp) => (
              <button
                key={fp.id}
                className="chip quick-add"
                onClick={() => onQuickAddFrequent(fp)}
              >
                <Plus size={13} />
                {fp.name}
                <span style={{ opacity: 0.72, fontSize: '0.72rem' }}>
                  {formatINR(fp.defaultPrice * fp.defaultQuantity)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Status Filter + Category Filter Chips */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="segmented">
          <button
            className={`segmented-btn ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All ({summary.itemCount})
          </button>
          <button
            className={`segmented-btn ${statusFilter === 'pending' ? 'active' : ''}`}
            onClick={() => setStatusFilter('pending')}
          >
            To Buy ({summary.itemCount - summary.purchasedCount})
          </button>
          <button
            className={`segmented-btn ${statusFilter === 'purchased' ? 'active' : ''}`}
            onClick={() => setStatusFilter('purchased')}
          >
            In Trolley ({summary.purchasedCount})
          </button>
        </div>

        {usedCategories.length > 1 && (
          <div className="chip-row">
            <button
              className={`chip ${selectedCategory === 'All' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('All')}
            >
              All Categories
            </button>
            {usedCategories.map((cat) => (
              <button
                key={cat}
                className={`chip ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                <span className="tag-dot" style={{ background: CATEGORY_COLORS[cat] }} />
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Product List */}
      {filteredItems.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">
            <ShoppingBasket size={26} />
          </div>
          <h3 className="empty-title">
            {session.items.length === 0 ? 'Your shopping list is empty' : 'No matching items'}
          </h3>
          <p className="empty-desc">
            {session.items.length === 0
              ? 'Tap Add Product or use Quick Add staples above to start calculating your bill in real time.'
              : 'Try clearing your search or category filter.'}
          </p>
          {session.items.length === 0 && (
            <button className="btn btn-primary" onClick={() => onAddClick()}>
              <Plus size={17} />
              Add First Product
            </button>
          )}
        </div>
      ) : (
        <div className="product-list">
          {filteredItems.map((item) => {
            const line = summary.lineResults[item.id];
            if (!line) return null;
            const unitShort = UNIT_SHORT[item.unit] || item.unit;
            const hasDiscount = line.discountAmount > 0;
            const discountBadge =
              item.discountType === 'percent' && item.discountValue > 0
                ? `${item.discountValue}% OFF`
                : item.discountType === 'flat' && item.discountValue > 0
                  ? `${formatINR(item.discountValue)} OFF`
                  : item.discountType !== 'none'
                    ? DISCOUNT_LABELS[item.discountType]
                    : null;

            return (
              <article
                key={item.id}
                className={`product-card ${item.purchased ? 'purchased' : ''}`}
                data-product-name={item.name}
              >
                <div className="product-card-top">
                  <button
                    className={`check-circle ${item.purchased ? 'checked' : ''}`}
                    onClick={() => onTogglePurchased(item.id)}
                    aria-label={item.purchased ? `Mark ${item.name} as not purchased` : `Mark ${item.name} as purchased`}
                  >
                    {item.purchased && <Check size={14} strokeWidth={3} />}
                  </button>

                  <div className="product-info" onClick={() => onEditItem(item)} style={{ cursor: 'pointer' }}>
                    <div className="product-name">{item.name}</div>
                    <div className="product-meta tabular">
                      <span>
                        {formatNumber(item.quantity)} {unitShort} × {formatINR(item.pricePerUnit)}
                      </span>
                      <span>·</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <span className="tag-dot" style={{ background: CATEGORY_COLORS[item.category], width: 7, height: 7 }} />
                        {item.category}
                      </span>
                    </div>
                    {(discountBadge || line.taxRate > 0 || line.offerHint) && (
                      <div className="product-badges">
                        {discountBadge && (
                          <span className="badge badge-green">
                            {discountBadge}
                            {line.freeUnits > 0 ? ` (${line.freeUnits} free)` : ''}
                          </span>
                        )}
                        {line.taxRate > 0 && (
                          <span className="badge badge-teal">
                            GST {line.taxRate}% {line.taxMode === 'inclusive' ? 'incl.' : 'excl.'}
                          </span>
                        )}
                        {line.offerHint && (
                          <span className="badge badge-amber">{line.offerHint}</span>
                        )}
                      </div>
                    )}
                    {item.notes && (
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 4 }}>
                        {item.notes}
                      </div>
                    )}
                  </div>

                  <div className="product-price-col tabular">
                    <div className="product-final-price">
                      {formatINR(line.finalProductPrice)}
                    </div>
                    {hasDiscount && (
                      <>
                        <div className="product-orig-price">{formatINR(line.grossAmount)}</div>
                        <div className="product-saved-tag">Save {formatINR(line.discountAmount)}</div>
                      </>
                    )}
                  </div>
                </div>

                <div className="product-card-bottom">
                  <div className="stepper" aria-label={`Adjust quantity for ${item.name}`}>
                    <button
                      className="stepper-btn"
                      onClick={() => onStepQuantity(item.id, -1)}
                      aria-label="Decrease quantity"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="stepper-val tabular">
                      {formatNumber(item.quantity)} {unitShort}
                    </span>
                    <button
                      className="stepper-btn"
                      onClick={() => onStepQuantity(item.id, 1)}
                      aria-label="Increase quantity"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <div className="product-actions">
                    <button
                      className="mini-action-btn"
                      onClick={() => onEditItem(item)}
                      title="Edit product"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      className="mini-action-btn"
                      onClick={() => onDuplicateItem(item)}
                      title="Duplicate product"
                      aria-label={`Duplicate ${item.name}`}
                    >
                      <Copy size={16} />
                    </button>
                    <button
                      className="mini-action-btn delete"
                      onClick={() => onDeleteItem(item)}
                      title="Delete product"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Mobile Floating Add Product Button */}
      <button
        id="cart-fab-add"
        className="fab"
        onClick={() => onAddClick()}
      >
        <Plus size={20} strokeWidth={2.5} />
        Add Product
      </button>
    </div>
  );
};
