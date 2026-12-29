import React, { useMemo } from 'react';
import { AlertTriangle, BarChart3, CheckCircle2, Wallet } from 'lucide-react';
import {
  AppSettings,
  BillSummary,
  BudgetStatus,
  GroceryCategory,
  HistoryRecord,
  ShoppingSession,
  StoreName,
} from '../types';
import { evaluateBudget } from '../utils/calculator';
import {
  CATEGORY_COLORS,
  formatINR,
  formatMonthShort,
  STORE_COLORS,
} from '../utils/constants';

/* ---------------- BUDGET TRACKER VIEW ---------------- */
interface BudgetViewProps {
  session: ShoppingSession;
  summary: BillSummary;
  budgetStatus: BudgetStatus;
  history: HistoryRecord[];
  settings: AppSettings;
  onUpdateTripBudget: (budget: number) => void;
  onUpdateMonthlyBudget: (budget: number) => void;
}

export const BudgetView: React.FC<BudgetViewProps> = ({
  session,
  summary,
  budgetStatus,
  history,
  settings,
  onUpdateTripBudget,
  onUpdateMonthlyBudget,
}) => {
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const currentMonthHistorySpend = history
    .filter((h) => h.date.slice(0, 7) === currentMonthKey)
    .reduce((sum, h) => sum + h.summary.finalPayable, 0);
  const monthlyProjected = currentMonthHistorySpend + summary.finalPayable;
  const monthlyStatus = evaluateBudget(settings.monthlyBudget, monthlyProjected);

  const thresholds = [50, 75, 90, 100];

  const getFillClass = (lvl: BudgetStatus['level']) =>
    lvl === 'exceeded'
      ? 'over'
      : lvl === 'warn90'
        ? 'warn-90'
        : lvl === 'warn75'
          ? 'warn-75'
          : lvl === 'warn50'
            ? 'warn-50'
            : '';

  return (
    <div className="page-container">
      {/* Current Trip Budget */}
      <section className="card card-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title"><Wallet size={18} /> Current Trip Budget ({session.store})</h2>
            <p className="card-subtitle">Real-time tracking with automatic alerts at 50%, 75%, 90% & 100%</p>
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="trip-budget-input">Set Shopping Budget (₹)</label>
          <input
            id="trip-budget-input"
            type="number"
            inputMode="decimal"
            min="0"
            step="100"
            value={session.budget || ''}
            onChange={(e) => onUpdateTripBudget(Math.max(0, parseFloat(e.target.value) || 0))}
          />
          <div className="chip-row" style={{ marginTop: 4 }}>
            {[1000, 2000, 3000, 5000, 8000, 10000].map((amt) => (
              <button
                key={amt}
                className={`chip ${session.budget === amt ? 'active' : ''}`}
                onClick={() => onUpdateTripBudget(amt)}
              >
                {formatINR(amt)}
              </button>
            ))}
          </div>
        </div>

        <div className="stat-grid-3">
          <div className="stat-tile">
            <div className="stat-tile-label">Budget Amount</div>
            <div className="stat-tile-val tabular">{formatINR(session.budget)}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">Current Total</div>
            <div className="stat-tile-val primary tabular">{formatINR(summary.finalPayable)}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">{budgetStatus.remaining < 0 ? 'Exceeded By' : 'Remaining Balance'}</div>
            <div className={`stat-tile-val tabular ${budgetStatus.remaining < 0 ? 'danger' : ''}`}>
              {formatINR(Math.abs(budgetStatus.remaining))}
            </div>
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
            <span>Budget Consumed</span>
            <span className="tabular">{budgetStatus.percentUsed}%</span>
          </div>
          <div className="progress-track" style={{ height: 12 }}>
            <div
              className={`progress-fill ${getFillClass(budgetStatus.level)}`}
              style={{ width: `${Math.min(100, budgetStatus.percentUsed)}%` }}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {thresholds.map((t) => {
            const reached = budgetStatus.percentUsed >= t;
            return (
              <div
                key={t}
                style={{
                  padding: '8px 6px',
                  borderRadius: 10,
                  textAlign: 'center',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  background: reached
                    ? t >= 100
                      ? 'var(--danger-soft)'
                      : 'var(--amber-soft)'
                    : 'var(--bg-elevated)',
                  color: reached
                    ? t >= 100
                      ? 'var(--danger-fg)'
                      : 'var(--amber-fg)'
                    : 'var(--text-muted)',
                }}
              >
                {reached ? (t >= 100 ? <AlertTriangle size={13} style={{ display: 'block', margin: '0 auto 2px' }} /> : <CheckCircle2 size={13} style={{ display: 'block', margin: '0 auto 2px' }} />) : null}
                {t}%{t === 100 ? '+' : ''}
              </div>
            );
          })}
        </div>

        {budgetStatus.message && (
          <div className={`alert-banner ${budgetStatus.level === 'exceeded' ? 'danger' : budgetStatus.level === 'warn90' || budgetStatus.level === 'warn75' ? 'warning' : 'info'}`}>
            {budgetStatus.message}
          </div>
        )}
      </section>

      {/* Monthly Grocery Budget */}
      <section className="card card-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 className="card-title">Monthly Grocery Budget</h2>
        <div className="form-field">
          <label className="form-label" htmlFor="monthly-budget-input">Monthly Limit (₹)</label>
          <input
            id="monthly-budget-input"
            type="number"
            inputMode="decimal"
            min="0"
            step="500"
            value={settings.monthlyBudget || ''}
            onChange={(e) => onUpdateMonthlyBudget(Math.max(0, parseFloat(e.target.value) || 0))}
          />
        </div>
        <div className="stat-grid-2">
          <div className="stat-tile">
            <div className="stat-tile-label">Completed This Month</div>
            <div className="stat-tile-val tabular">{formatINR(currentMonthHistorySpend)}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">Incl. Active Cart</div>
            <div className={`stat-tile-val tabular ${monthlyStatus.level === 'exceeded' ? 'danger' : 'primary'}`}>
              {formatINR(monthlyProjected)}
            </div>
          </div>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, marginBottom: 6 }}>
            <span>Monthly Usage</span>
            <span className="tabular">{monthlyStatus.percentUsed}%</span>
          </div>
          <div className="progress-track" style={{ height: 11 }}>
            <div
              className={`progress-fill ${getFillClass(monthlyStatus.level)}`}
              style={{ width: `${Math.min(100, monthlyStatus.percentUsed)}%` }}
            />
          </div>
        </div>
      </section>
    </div>
  );
};

/* ---------------- MONTHLY EXPENSES & ANALYTICS VIEW ---------------- */
interface ExpensesViewProps {
  history: HistoryRecord[];
  session: ShoppingSession;
  summary: BillSummary;
  monthlyBudget: number;
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  history,
  session,
  summary,
  monthlyBudget,
}) => {
  const analytics = useMemo(() => {
    const now = new Date();
    const months: { ym: string; label: string; spend: number; saved: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({ ym, label: formatMonthShort(ym), spend: 0, saved: 0 });
    }

    const storeTotals = new Map<StoreName, number>();
    const catTotals = new Map<GroceryCategory, number>();

    let grandSpend = 0;
    let grandSaved = 0;

    for (const rec of history) {
      const ym = rec.date.slice(0, 7);
      const m = months.find((x) => x.ym === ym);
      if (m) {
        m.spend += rec.summary.finalPayable;
        m.saved += rec.summary.totalSavings;
      }
      grandSpend += rec.summary.finalPayable;
      grandSaved += rec.summary.totalSavings;
      storeTotals.set(rec.store, (storeTotals.get(rec.store) || 0) + rec.summary.finalPayable);
      for (const it of rec.items) {
        catTotals.set(it.category, (catTotals.get(it.category) || 0) + it.quantity * it.pricePerUnit);
      }
    }

    // Also include active cart in current month projection preview
    const curMonth = months[months.length - 1];
    if (curMonth && summary.finalPayable > 0) {
      curMonth.spend += summary.finalPayable;
      curMonth.saved += summary.totalSavings;
      grandSpend += summary.finalPayable;
      grandSaved += summary.totalSavings;
      storeTotals.set(session.store, (storeTotals.get(session.store) || 0) + summary.finalPayable);
      for (const it of session.items) {
        catTotals.set(it.category, (catTotals.get(it.category) || 0) + it.quantity * it.pricePerUnit);
      }
    }

    const maxMonthSpend = Math.max(monthlyBudget > 0 ? monthlyBudget : 0, ...months.map((m) => m.spend), 1000);
    const stores = Array.from(storeTotals.entries()).sort((a, b) => b[1] - a[1]);
    const categories = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1]);

    return { months, maxMonthSpend, stores, categories, grandSpend, grandSaved };
  }, [history, session, summary, monthlyBudget]);

  const totalStoreAmt = analytics.stores.reduce((s, [, v]) => s + v, 0) || 1;
  const totalCatAmt = analytics.categories.reduce((s, [, v]) => s + v, 0) || 1;

  return (
    <div className="page-container">
      <div className="stat-grid-2">
        <div className="card stat-tile">
          <div className="stat-tile-label">6-Month Spend (incl. cart)</div>
          <div className="stat-tile-val tabular">{formatINR(analytics.grandSpend)}</div>
        </div>
        <div className="card stat-tile">
          <div className="stat-tile-label">Total Discounts Saved</div>
          <div className="stat-tile-val primary tabular">{formatINR(analytics.grandSaved)}</div>
        </div>
      </div>

      {/* Monthly Bar Chart */}
      <section className="card card-lg">
        <div className="card-header">
          <div>
            <h2 className="card-title"><BarChart3 size={18} /> Monthly Grocery Expenses</h2>
            <p className="card-subtitle">
              Last 6 months{monthlyBudget > 0 ? ` · Monthly target ${formatINR(monthlyBudget)}` : ''}
            </p>
          </div>
        </div>
        <div className="chart-bars">
          {analytics.months.map((m) => {
            const pct = Math.min(100, Math.round((m.spend / analytics.maxMonthSpend) * 100));
            const over = monthlyBudget > 0 && m.spend > monthlyBudget;
            return (
              <div key={m.ym} className="chart-bar-col">
                <div className="chart-bar-val tabular">
                  {m.spend > 0 ? (m.spend >= 1000 ? `₹${(m.spend / 1000).toFixed(1)}k` : `₹${Math.round(m.spend)}`) : '₹0'}
                </div>
                <div className="chart-bar-track">
                  <div
                    className={`chart-bar-fill ${over ? 'over' : ''}`}
                    style={{ height: `${Math.max(m.spend > 0 ? 6 : 0, pct)}%` }}
                    title={`${m.label}: ${formatINR(m.spend)} (Saved ${formatINR(m.saved)})`}
                  />
                </div>
                <div className="chart-bar-label">{m.label}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Store-wise Spend */}
      <section className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>Spend by Store</h3>
        {analytics.stores.length === 0 ? (
          <div className="card-subtitle">No spending recorded yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {analytics.stores.map(([store, amount]) => {
              const pct = Math.round((amount / totalStoreAmt) * 100);
              return (
                <div key={store}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 5 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700 }}>
                      <span className="tag-dot" style={{ background: STORE_COLORS[store] }} />
                      {store}
                    </span>
                    <span className="tabular" style={{ fontWeight: 700 }}>
                      {formatINR(amount)} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({pct}%)</span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: STORE_COLORS[store] }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Category-wise Spend */}
      <section className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>Spend by Category</h3>
        {analytics.categories.length === 0 ? (
          <div className="card-subtitle">No items recorded yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {analytics.categories.map(([cat, amount]) => {
              const pct = Math.round((amount / totalCatAmt) * 100);
              return (
                <div key={cat}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 5 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 600 }}>
                      <span className="tag-dot" style={{ background: CATEGORY_COLORS[cat] }} />
                      {cat}
                    </span>
                    <span className="tabular" style={{ fontWeight: 700 }}>
                      {formatINR(amount)} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({pct}%)</span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: CATEGORY_COLORS[cat] }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
