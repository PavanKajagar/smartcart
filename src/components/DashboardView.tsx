import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  History,
  Plus,
  Settings,
  ShoppingCart,
  Sparkles,
  Store,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import { AppView, BillSummary, BudgetStatus, HistoryRecord, ShoppingSession } from '../types';
import { formatDateShort, formatINR, formatNumber, STORE_COLORS } from '../utils/constants';

interface DashboardViewProps {
  session: ShoppingSession;
  summary: BillSummary;
  budgetStatus: BudgetStatus;
  historyCount: number;
  savedCount: number;
  recentHistory: HistoryRecord[];
  onNavigate: (view: AppView) => void;
  onNewList: () => void;
  onOpenAddProduct: () => void;
  onOpenBillSheet: () => void;
  onLoadSampleScenario: () => void;
  onInspectHistory: (record: HistoryRecord) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  session,
  summary,
  budgetStatus,
  historyCount,
  savedCount,
  recentHistory,
  onNavigate,
  onNewList,
  onOpenAddProduct,
  onOpenBillSheet,
  onLoadSampleScenario,
  onInspectHistory,
}) => {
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

  const storeLabel =
    session.store === 'Other' && session.customStoreName
      ? session.customStoreName
      : session.store;

  const actions: Array<{
    id: string;
    title: string;
    desc: string;
    icon: React.ReactNode;
    tone: '' | 'amber' | 'teal' | 'danger';
    onClick: () => void;
  }> = [
    {
      id: 'dash-new-list',
      title: 'New Shopping List',
      desc: 'Start a fresh trip',
      icon: <Plus size={20} />,
      tone: '',
      onClick: onNewList,
    },
    {
      id: 'dash-continue',
      title: 'Continue Shopping',
      desc: `${summary.itemCount} item${summary.itemCount === 1 ? '' : 's'} in cart`,
      icon: <ShoppingCart size={20} />,
      tone: '',
      onClick: () => onNavigate('cart'),
    },
    {
      id: 'dash-history',
      title: 'My Shopping History',
      desc: `${historyCount} past trip${historyCount === 1 ? '' : 's'}`,
      icon: <History size={20} />,
      tone: 'teal',
      onClick: () => onNavigate('history'),
    },
    {
      id: 'dash-saved',
      title: 'Saved Grocery Lists',
      desc: `${savedCount} reusable list${savedCount === 1 ? '' : 's'}`,
      icon: <BookmarkCheck size={20} />,
      tone: 'teal',
      onClick: () => onNavigate('saved'),
    },
    {
      id: 'dash-discount-calc',
      title: 'Discount Calculator',
      desc: '%, flat, BOGO & GST',
      icon: <Calculator size={20} />,
      tone: 'amber',
      onClick: () => onNavigate('deals'),
    },
    {
      id: 'dash-budget',
      title: 'Budget Tracker',
      desc: session.budget > 0 ? `${formatINR(session.budget)} trip cap` : 'Set spending limit',
      icon: <Wallet size={20} />,
      tone: budgetStatus.level === 'exceeded' ? 'danger' : 'amber',
      onClick: () => onNavigate('budget'),
    },
    {
      id: 'dash-expenses',
      title: 'Monthly Expenses',
      desc: 'Charts & store splits',
      icon: <BarChart3 size={20} />,
      tone: '',
      onClick: () => onNavigate('expenses'),
    },
    {
      id: 'dash-settings',
      title: 'Settings',
      desc: 'Theme, backup & PWA',
      icon: <Settings size={20} />,
      tone: 'teal',
      onClick: () => onNavigate('settings'),
    },
  ];

  return (
    <div className="page-container">
      {/* Live Hero Summary Card */}
      <section className="hero-card" aria-label="Current Shopping Summary">
        <div className="hero-top">
          <div>
            <div className="hero-label">
              {storeLabel} · {summary.actualCheckoutBill !== null ? 'Actual Checkout Bill' : 'Final Payable Amount'}
            </div>
            <div className="hero-amount tabular" id="dashboard-final-payable">
              {formatINR(summary.finalPayable)}
            </div>
          </div>
          <div className="hero-saved-pill tabular" id="dashboard-total-saved">
            <TrendingDown size={15} />
            Saved {formatINR(summary.totalSavings)}
            {summary.savingsPercent > 0 ? ` (${summary.savingsPercent}%)` : ''}
          </div>
        </div>

        <div className="hero-stats-grid">
          <div className="hero-stat">
            <div className="hero-stat-label">Items Added</div>
            <div className="hero-stat-val tabular" id="dashboard-item-count">
              {summary.itemCount}
              {summary.itemCount > 0 ? (
                <span style={{ fontSize: '0.72rem', fontWeight: 600, opacity: 0.78 }}>
                  {' '}({summary.purchasedCount} ✓)
                </span>
              ) : null}
            </div>
          </div>
          <div className="hero-stat">
            <div className="hero-stat-label">Total Quantity</div>
            <div className="hero-stat-val tabular" id="dashboard-total-qty">
              {formatNumber(summary.totalQuantity)}
            </div>
          </div>
          <div className="hero-stat">
            <div className="hero-stat-label">Original Price</div>
            <div className="hero-stat-val tabular" id="dashboard-original-subtotal">
              {formatINR(summary.originalSubtotal)}
            </div>
          </div>
          <div className="hero-stat">
            <div className="hero-stat-label">Total Discount</div>
            <div className="hero-stat-val tabular" id="dashboard-total-discount">
              -{formatINR(summary.totalDiscount)}
            </div>
          </div>
        </div>

        {session.budget > 0 && (
          <div className="hero-budget">
            <div className="hero-budget-row">
              <span>
                Budget: <strong>{formatINR(session.budget)}</strong>
              </span>
              <span className="tabular">
                {budgetStatus.level === 'exceeded'
                  ? `Over by ${formatINR(Math.abs(budgetStatus.remaining))}`
                  : `${formatINR(budgetStatus.remaining)} left (${budgetStatus.percentUsed}%)`}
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

        <div className="hero-actions">
          <button
            id="hero-continue-shopping-btn"
            className="btn btn-white"
            onClick={() => onNavigate('cart')}
          >
            <ShoppingCart size={18} />
            Continue Shopping
          </button>
          <button
            id="hero-add-product-btn"
            className="btn btn-glass"
            onClick={onOpenAddProduct}
          >
            <Plus size={18} />
            Add Product
          </button>
          <button
            id="hero-bill-breakdown-btn"
            className="btn btn-glass"
            onClick={onOpenBillSheet}
          >
            Bill Breakdown
          </button>
        </div>
      </section>

      {/* Budget Alert Banner */}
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
          {budgetStatus.level === 'exceeded' || budgetStatus.level === 'warn90' ? (
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          ) : (
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          )}
          <div className="alert-banner-body">{budgetStatus.message}</div>
          <button
            className="btn btn-sm btn-secondary"
            onClick={() => onNavigate('budget')}
          >
            Adjust
          </button>
        </div>
      )}

      {/* 8-Tile Main Dashboard Actions */}
      <h2 className="section-heading">Quick Actions</h2>
      <div className="dashboard-grid">
        {actions.map((action) => (
          <button
            key={action.id}
            id={action.id}
            className="dash-tile"
            onClick={action.onClick}
          >
            <div className={`dash-tile-icon ${action.tone}`}>{action.icon}</div>
            <div>
              <div className="dash-tile-title">{action.title}</div>
              <div className="dash-tile-desc">{action.desc}</div>
            </div>
          </button>
        ))}
      </div>

      {/* Smart Extras Strip */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="dash-tile-icon amber">
            <Sparkles size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Try DMart Sample Basket</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Rice ₹300 · Sugar ₹100 · Oil ₹280 (10% off) · Milk ₹60 · Biscuits ₹90 = ₹802
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            id="dash-compare-prices-btn"
            className="btn btn-sm btn-secondary"
            onClick={() => onNavigate('compare')}
          >
            <Store size={15} />
            Compare Prices
          </button>
          <button
            id="dash-load-sample-btn"
            className="btn btn-sm btn-outline-primary"
            onClick={onLoadSampleScenario}
          >
            Load Sample
          </button>
        </div>
      </div>

      {/* Recent Shopping History Preview */}
      {recentHistory.length > 0 && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Shopping Trips</h2>
              <p className="card-subtitle">Tap any trip to view receipt or re-shop</p>
            </div>
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => onNavigate('history')}
            >
              View All <ArrowRight size={14} />
            </button>
          </div>
          <div>
            {recentHistory.slice(0, 3).map((rec) => (
              <button
                key={rec.id}
                className="list-item-row"
                style={{ width: '100%', textAlign: 'left' }}
                onClick={() => onInspectHistory(rec)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                  <span
                    className="tag-dot"
                    style={{ background: STORE_COLORS[rec.store] || '#059669' }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      {rec.store === 'Other' && rec.customStoreName ? rec.customStoreName : rec.store} · {rec.title}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {formatDateShort(rec.date)} · {rec.summary.itemCount} items
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.94rem' }} className="tabular">
                    {formatINR(rec.summary.finalPayable)}
                  </div>
                  {rec.summary.totalSavings > 0 && (
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)' }}>
                      Saved {formatINR(rec.summary.totalSavings)}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
