import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookmarkCheck,
  Calculator,
  ChevronUp,
  History,
  Home,
  Moon,
  Scale,
  Settings,
  ShoppingCart,
  Star,
  Store,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppSettings,
  AppView,
  BillAdjustments,
  FrequentProduct,
  GstMode,
  HistoryRecord,
  PriceComparisonItem,
  ProductDiscountType,
  ProductItem,
  ProductUnit,
  SavedList,
  ShoppingSession,
  SmartCartState,
  StoreName,
} from './types';
import {
  createEmptySession,
  createInitialState,
  createSampleDMartSession,
} from './data/seeds';
import {
  exportStateAsJson,
  loadPersistedState,
  savePersistedState,
  validateImportedState,
} from './db/storage';
import {
  calculateBill,
  evaluateBudget,
  guessCategory,
  round2,
} from './utils/calculator';
import { formatINR, generateId, STORE_COLORS, STORES } from './utils/constants';
import { DashboardView } from './components/DashboardView';
import { ShoppingCartView } from './components/ShoppingCartView';
import { ProductModal } from './components/ProductModal';
import { BillBreakdownModal } from './components/BillBreakdownModal';
import { DealsCalculatorView } from './components/DealsCalculatorView';
import { CompareView } from './components/CompareView';
import {
  FrequentProductsView,
  HistoryView,
  SavedListsView,
} from './components/HistorySavedView';
import { BudgetView, ExpensesView } from './components/BudgetExpensesView';
import { SettingsView } from './components/SettingsView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ToastItem {
  id: string;
  message: string;
  undo?: () => void;
}

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'SmartCart',
  cart: 'Shopping Cart',
  deals: 'Discount Calculator',
  compare: 'Price Comparison',
  history: 'Shopping History',
  saved: 'Saved Grocery Lists',
  budget: 'Budget Tracker',
  expenses: 'Monthly Expenses',
  frequent: 'Frequent Products',
  settings: 'Settings',
};

export function App() {
  const [state, setState] = useState<SmartCartState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<AppView>(() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param === 'cart' || param === 'deals' || param === 'compare' || param === 'settings') {
      return param;
    }
    return 'dashboard';
  });

  // Modals & UI drawers
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProductItem | null>(null);
  const [draftProduct, setDraftProduct] = useState<Partial<ProductItem> | null>(null);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [newListModalOpen, setNewListModalOpen] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [newListStore, setNewListStore] = useState<StoreName>('DMart');
  const [newListBudget, setNewListBudget] = useState('5000');
  const [saveListModalOpen, setSaveListModalOpen] = useState(false);
  const [saveListName, setSaveListName] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState<HistoryRecord | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // PWA Install Prompt
  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstallPwa, setCanInstallPwa] = useState(false);

  // Hydrate persisted state from IndexedDB / localStorage on mount
  useEffect(() => {
    let mounted = true;
    loadPersistedState().then((loaded) => {
      if (mounted && loaded) {
        setState(loaded);
      }
      if (mounted) setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist every change automatically
  useEffect(() => {
    if (!hydrated) return;
    savePersistedState(state);
  }, [state, hydrated]);

  // Apply light/dark/system theme
  useEffect(() => {
    const applyTheme = () => {
      const mode = state.settings.theme;
      let resolved: 'light' | 'dark' = 'light';
      if (mode === 'dark') {
        resolved = 'dark';
      } else if (mode === 'system') {
        resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      document.documentElement.setAttribute('data-theme', resolved);
    };
    applyTheme();
    if (state.settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [state.settings.theme]);

  // Listen for Android Chrome PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      installPromptRef.current = e as BeforeInstallPromptEvent;
      setCanInstallPwa(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const notify = useCallback((message: string, undo?: () => void) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, undo }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, undo ? 5000 : 3200);
  }, []);

  const handleInstallPwa = async () => {
    const promptEv = installPromptRef.current;
    if (!promptEv) return;
    await promptEv.prompt();
    const { outcome } = await promptEv.userChoice;
    if (outcome === 'accepted') {
      setCanInstallPwa(false);
      installPromptRef.current = null;
      notify('SmartCart installed to your home screen!');
    }
  };

  // Live bill calculations (memoized, recalculated instantaneously)
  const summary = useMemo(() => calculateBill(state.activeSession), [state.activeSession]);
  const budgetStatus = useMemo(
    () =>
      state.settings.budgetAlertsEnabled
        ? evaluateBudget(state.activeSession.budget, summary.finalPayable)
        : {
            budget: state.activeSession.budget,
            spent: summary.finalPayable,
            remaining: round2(state.activeSession.budget - summary.finalPayable),
            percentUsed:
              state.activeSession.budget > 0
                ? round2((summary.finalPayable / state.activeSession.budget) * 100)
                : 0,
            level: 'safe' as const,
            message: null,
          },
    [state.activeSession.budget, summary.finalPayable, state.settings.budgetAlertsEnabled]
  );

  // Update helpers
  const updateSession = useCallback((updater: (prev: ShoppingSession) => ShoppingSession) => {
    setState((prev) => ({
      ...prev,
      activeSession: {
        ...updater(prev.activeSession),
        updatedAt: new Date().toISOString(),
      },
    }));
  }, []);

  const learnFrequentProduct = useCallback((item: ProductItem) => {
    setState((prev) => {
      const idx = prev.frequentProducts.findIndex(
        (fp) => fp.name.toLowerCase() === item.name.toLowerCase()
      );
      const next = [...prev.frequentProducts];
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          defaultQuantity: item.quantity,
          unit: item.unit,
          defaultPrice: item.pricePerUnit,
          category: item.category,
          usageCount: next[idx].usageCount + 1,
          lastUsedAt: new Date().toISOString(),
        };
      } else {
        next.unshift({
          id: generateId('fp'),
          name: item.name,
          category: item.category,
          defaultQuantity: item.quantity,
          unit: item.unit,
          defaultPrice: item.pricePerUnit,
          usageCount: 1,
          lastUsedAt: new Date().toISOString(),
        });
      }
      return { ...prev, frequentProducts: next.slice(0, 60) };
    });
  }, []);

  const handleSaveProduct = (item: ProductItem) => {
    if (editingItem) {
      updateSession((s) => ({
        ...s,
        items: s.items.map((it) => (it.id === item.id ? item : it)),
      }));
      notify(`Updated ${item.name}`);
    } else {
      updateSession((s) => ({
        ...s,
        items: [item, ...s.items],
      }));
      notify(`Added ${item.name} (${formatINR(item.quantity * item.pricePerUnit)})`);
    }
    learnFrequentProduct(item);
    setEditingItem(null);
    setDraftProduct(null);
  };

  const handleDuplicateItem = (item: ProductItem) => {
    const copy: ProductItem = {
      ...item,
      id: generateId('item'),
      name: `${item.name} (Copy)`,
      purchased: false,
      addedAt: new Date().toISOString(),
    };
    updateSession((s) => ({ ...s, items: [copy, ...s.items] }));
    notify(`Duplicated ${item.name}`);
  };

  const handleDeleteItem = (item: ProductItem) => {
    const prevItems = state.activeSession.items;
    updateSession((s) => ({
      ...s,
      items: s.items.filter((it) => it.id !== item.id),
    }));
    notify(`Removed ${item.name}`, () => {
      updateSession((s) => ({ ...s, items: prevItems }));
    });
  };

  const handleTogglePurchased = (id: string) => {
    updateSession((s) => ({
      ...s,
      items: s.items.map((it) => (it.id === id ? { ...it, purchased: !it.purchased } : it)),
    }));
  };

  const handleStepQuantity = (id: string, delta: number) => {
    updateSession((s) => ({
      ...s,
      items: s.items.map((it) => {
        if (it.id !== id) return it;
        const nextQty = round2(Math.max(0.5, it.quantity + delta));
        return { ...it, quantity: nextQty };
      }),
    }));
  };

  const handleQuickAddFrequent = (fp: FrequentProduct) => {
    const item: ProductItem = {
      id: generateId('item'),
      name: fp.name,
      category: fp.category,
      quantity: fp.defaultQuantity,
      unit: fp.unit,
      pricePerUnit: fp.defaultPrice,
      discountType: 'none',
      discountValue: 0,
      gstRate: 0,
      gstMode: state.settings.defaultGstMode,
      purchased: false,
      addedAt: new Date().toISOString(),
    };
    updateSession((s) => ({ ...s, items: [item, ...s.items] }));
    notify(`Quick-added ${fp.name}`);
  };

  const handleAddCalculatedToCart = (
    name: string,
    qty: number,
    unit: ProductUnit,
    unitPrice: number,
    discountType: ProductDiscountType,
    discountValue: number,
    gstRate: number,
    gstMode: GstMode
  ) => {
    const item: ProductItem = {
      id: generateId('item'),
      name,
      category: guessCategory(name),
      quantity: qty,
      unit,
      pricePerUnit: unitPrice,
      discountType,
      discountValue,
      gstRate,
      gstMode,
      purchased: false,
      addedAt: new Date().toISOString(),
    };
    updateSession((s) => ({ ...s, items: [item, ...s.items] }));
    setView('cart');
    notify('Added deal calculation to your active cart!');
  };

  const handleUpdateAdjustments = (adjustments: BillAdjustments) => {
    updateSession((s) => ({ ...s, adjustments }));
  };

  const handleOpenNewList = () => {
    setNewListStore(state.settings.defaultStore);
    setNewListBudget(String(state.settings.defaultTripBudget));
    setNewListTitle(`${state.settings.defaultStore} Shopping List`);
    setNewListModalOpen(true);
  };

  const handleConfirmNewList = (e: React.FormEvent) => {
    e.preventDefault();
    const budget = Math.max(0, parseFloat(newListBudget) || 0);
    const next = createEmptySession(newListStore, budget);
    next.title = newListTitle.trim() || `${newListStore} Shopping List`;
    next.adjustments.autoRound = state.settings.autoRoundDefault;
    setState((prev) => ({ ...prev, activeSession: next }));
    setNewListModalOpen(false);
    setView('cart');
    notify(`Started new ${newListStore} shopping list`);
  };

  const handleSaveAsTemplate = () => {
    setSaveListName(state.activeSession.title || 'My Grocery List');
    setSaveListModalOpen(true);
  };

  const handleConfirmSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = saveListName.trim();
    if (!trimmed) return;
    const saved: SavedList = {
      id: generateId('saved'),
      name: trimmed,
      store: state.activeSession.store,
      budget: state.activeSession.budget,
      items: state.activeSession.items.map((it) => ({ ...it, purchased: false })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, savedLists: [saved, ...prev.savedLists] }));
    setSaveListModalOpen(false);
    notify(`Saved "${trimmed}" to Saved Grocery Lists`);
  };

  const handleCompleteTrip = () => {
    if (state.activeSession.items.length === 0) return;
    const { lineResults: _unused, ...summaryNoLines } = summary;
    const record: HistoryRecord = {
      id: generateId('hist'),
      title: state.activeSession.title,
      store: state.activeSession.store,
      customStoreName: state.activeSession.customStoreName,
      date: new Date().toISOString(),
      budget: state.activeSession.budget,
      items: state.activeSession.items,
      adjustments: state.activeSession.adjustments,
      summary: summaryNoLines,
    };
    setState((prev) => ({
      ...prev,
      history: [record, ...prev.history],
      activeSession: {
        ...createEmptySession(prev.settings.defaultStore, prev.settings.defaultTripBudget),
        adjustments: {
          ...createEmptySession().adjustments,
          autoRound: prev.settings.autoRoundDefault,
        },
      },
    }));
    setBillModalOpen(false);
    setView('history');
    notify(`Trip saved! Total paid: ${formatINR(summary.finalPayable)}`);
  };

  const handleLoadSampleScenario = () => {
    setState((prev) => ({
      ...prev,
      activeSession: createSampleDMartSession(),
    }));
    setView('cart');
    notify('Loaded DMart sample: Subtotal ₹830, Oil 10% off (-₹28), Final ₹802');
  };

  const handleLoadSavedList = (list: SavedList, mode: 'replace' | 'merge') => {
    const clonedItems = list.items.map((it) => ({
      ...it,
      id: generateId('item'),
      purchased: false,
      addedAt: new Date().toISOString(),
    }));
    if (mode === 'replace') {
      updateSession((s) => ({
        ...s,
        title: list.name,
        store: list.store,
        budget: list.budget,
        items: clonedItems,
      }));
    } else {
      updateSession((s) => ({
        ...s,
        items: [...clonedItems, ...s.items],
      }));
    }
    setView('cart');
    notify(`${mode === 'replace' ? 'Loaded' : 'Merged'} "${list.name}"`);
  };

  const handleReshop = (rec: HistoryRecord) => {
    const clonedItems = rec.items.map((it) => ({
      ...it,
      id: generateId('item'),
      purchased: false,
      addedAt: new Date().toISOString(),
    }));
    updateSession((s) => ({
      ...s,
      title: `${rec.store} Re-shop`,
      store: rec.store,
      budget: rec.budget,
      items: clonedItems,
    }));
    setView('cart');
    notify(`Copied ${clonedItems.length} items from "${rec.title}" into cart`);
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = validateImportedState(String(reader.result || ''));
        setState(imported);
        notify('Backup restored successfully!');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to import backup file.');
      }
    };
    reader.readAsText(file);
  };

  const toggleThemeQuick = () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, theme: current === 'dark' ? 'light' : 'dark' },
    }));
  };

  const updateSettings = (partial: Partial<AppSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...partial } }));
  };

  const showLiveBar = view === 'cart' || view === 'deals';
  const activeStoreLabel =
    state.activeSession.store === 'Other' && state.activeSession.customStoreName
      ? state.activeSession.customStoreName
      : state.activeSession.store;

  const sidebarItems: Array<{ view: AppView; label: string; icon: React.ReactNode; badge?: number }> = [
    { view: 'dashboard', label: 'Dashboard', icon: <Home size={18} /> },
    { view: 'cart', label: 'Shopping Cart', icon: <ShoppingCart size={18} />, badge: summary.itemCount || undefined },
    { view: 'deals', label: 'Discount Calculator', icon: <Calculator size={18} /> },
    { view: 'compare', label: 'Price Comparison', icon: <Scale size={18} /> },
    { view: 'saved', label: 'Saved Grocery Lists', icon: <BookmarkCheck size={18} /> },
    { view: 'frequent', label: 'Frequent Products', icon: <Star size={18} /> },
    { view: 'history', label: 'Shopping History', icon: <History size={18} /> },
    { view: 'budget', label: 'Budget Tracker', icon: <Wallet size={18} /> },
    { view: 'expenses', label: 'Monthly Expenses', icon: <BarChart3 size={18} /> },
    { view: 'settings', label: 'Settings', icon: <Settings size={18} /> },
  ];

  const isDark =
    state.settings.theme === 'dark' ||
    (state.settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Primary Navigation">
        <div className="sidebar-brand">
          <img src="./icon-192.png" alt="SmartCart" className="brand-icon" />
          <div>
            <div className="brand-title">SmartCart</div>
            <div className="brand-subtitle">Shop Smart. Save More.</div>
          </div>
        </div>
        <nav className="sidebar-nav">
          {sidebarItems.map((item) => (
            <button
              key={item.view}
              id={`nav-side-${item.view}`}
              className={`sidebar-link ${view === item.view ? 'active' : ''}`}
              onClick={() => setView(item.view)}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="sidebar-badge tabular">{item.badge}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className="btn btn-primary btn-block" onClick={() => { setEditingItem(null); setDraftProduct(null); setProductModalOpen(true); }}>
            + Add Product
          </button>
        </div>
      </aside>

      {/* Main Content Region */}
      <div className={`main-region ${showLiveBar ? 'has-live-bar' : ''}`}>
        <header className="top-header">
          <div className="header-left">
            <div className="header-mobile-logo">
              <img src="./icon-192.png" alt="SmartCart" className="brand-icon" style={{ width: 34, height: 34, borderRadius: 10 }} />
            </div>
            <div className="header-title-block">
              <h1 className="header-title">{VIEW_TITLES[view]}</h1>
              {view === 'dashboard' && (
                <div className="header-tagline">Shop Smart. Calculate Instantly. Save More.</div>
              )}
            </div>
          </div>

          <div className="header-actions">
            <button
              id="store-selector-btn"
              className="store-pill"
              onClick={() => setStoreModalOpen(true)}
              title="Change store"
            >
              <Store size={14} />
              {activeStoreLabel}
            </button>
            <button
              id="theme-toggle-btn"
              className="icon-btn"
              onClick={toggleThemeQuick}
              aria-label="Toggle light and dark mode"
              title="Toggle theme"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <main style={{ flex: 1 }}>
          {view === 'dashboard' && (
            <DashboardView
              session={state.activeSession}
              summary={summary}
              budgetStatus={budgetStatus}
              historyCount={state.history.length}
              savedCount={state.savedLists.length}
              recentHistory={state.history}
              onNavigate={setView}
              onNewList={handleOpenNewList}
              onOpenAddProduct={() => { setEditingItem(null); setDraftProduct(null); setProductModalOpen(true); }}
              onOpenBillSheet={() => setBillModalOpen(true)}
              onLoadSampleScenario={handleLoadSampleScenario}
              onInspectHistory={(rec) => { setSelectedHistory(rec); setView('history'); }}
            />
          )}

          {view === 'cart' && (
            <ShoppingCartView
              session={state.activeSession}
              summary={summary}
              budgetStatus={budgetStatus}
              frequentProducts={state.frequentProducts}
              onAddClick={(draft) => { setEditingItem(null); setDraftProduct(draft || null); setProductModalOpen(true); }}
              onEditItem={(item) => { setEditingItem(item); setDraftProduct(null); setProductModalOpen(true); }}
              onDuplicateItem={handleDuplicateItem}
              onDeleteItem={handleDeleteItem}
              onTogglePurchased={handleTogglePurchased}
              onStepQuantity={handleStepQuantity}
              onQuickAddFrequent={handleQuickAddFrequent}
              onSaveAsTemplate={handleSaveAsTemplate}
              onNewList={handleOpenNewList}
              onNotify={(msg) => notify(msg)}
            />
          )}

          {view === 'deals' && (
            <DealsCalculatorView
              session={state.activeSession}
              summary={summary}
              onUpdateAdjustments={handleUpdateAdjustments}
              onAddCalculatedToCart={handleAddCalculatedToCart}
            />
          )}

          {view === 'compare' && (
            <CompareView
              comparisons={state.comparisons}
              onSaveComparisons={(comparisons: PriceComparisonItem[]) =>
                setState((prev) => ({ ...prev, comparisons }))
              }
              onNotify={(msg) => notify(msg)}
            />
          )}

          {view === 'history' && (
            <HistoryView
              history={state.history}
              selectedRecord={selectedHistory}
              onSelectRecord={setSelectedHistory}
              onReshop={handleReshop}
              onDeleteRecord={(id) => {
                setState((prev) => ({ ...prev, history: prev.history.filter((h) => h.id !== id) }));
                notify('Deleted history entry');
              }}
            />
          )}

          {view === 'saved' && (
            <SavedListsView
              savedLists={state.savedLists}
              onLoadList={handleLoadSavedList}
              onDuplicateList={(list) => {
                const copy: SavedList = {
                  ...list,
                  id: generateId('saved'),
                  name: `${list.name} (Copy)`,
                  updatedAt: new Date().toISOString(),
                };
                setState((prev) => ({ ...prev, savedLists: [copy, ...prev.savedLists] }));
                notify('Duplicated saved list');
              }}
              onDeleteList={(id) => {
                setState((prev) => ({ ...prev, savedLists: prev.savedLists.filter((l) => l.id !== id) }));
                notify('Deleted saved list');
              }}
              onSaveCurrentCart={handleSaveAsTemplate}
            />
          )}

          {view === 'frequent' && (
            <FrequentProductsView
              frequentProducts={state.frequentProducts}
              onSaveFrequent={(frequentProducts) =>
                setState((prev) => ({ ...prev, frequentProducts }))
              }
              onQuickAddToCart={handleQuickAddFrequent}
            />
          )}

          {view === 'budget' && (
            <BudgetView
              session={state.activeSession}
              summary={summary}
              budgetStatus={budgetStatus}
              history={state.history}
              settings={state.settings}
              onUpdateTripBudget={(budget) => updateSession((s) => ({ ...s, budget }))}
              onUpdateMonthlyBudget={(monthlyBudget) => updateSettings({ monthlyBudget })}
            />
          )}

          {view === 'expenses' && (
            <ExpensesView
              history={state.history}
              session={state.activeSession}
              summary={summary}
              monthlyBudget={state.settings.monthlyBudget}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              settings={state.settings}
              canInstallPwa={canInstallPwa}
              onInstallPwa={handleInstallPwa}
              onUpdateSettings={updateSettings}
              onExportBackup={() => {
                exportStateAsJson(state);
                notify('Exported SmartCart backup JSON');
              }}
              onImportBackup={handleImportBackup}
              onLoadSample={handleLoadSampleScenario}
              onClearAllData={() => setConfirmClearOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Fixed Live Bill Summary Bar */}
      {showLiveBar && (
        <div
          id="live-bill-summary-bar"
          className="live-bill-bar"
          onClick={() => setBillModalOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setBillModalOpen(true)}
          aria-label="Open full live bill summary"
        >
          <div className="live-bill-left">
            <div className="live-bill-meta tabular">
              <span>{summary.itemCount} items</span>
              <span>·</span>
              <span>Orig {formatINR(summary.originalSubtotal)}</span>
              {summary.totalSavings > 0 && (
                <>
                  <span>·</span>
                  <span style={{ color: 'var(--primary)', fontWeight: 700 }}>
                    -{formatINR(summary.totalSavings)}
                  </span>
                </>
              )}
            </div>
            <div className="live-bill-total tabular">
              <span id="live-bill-payable">{formatINR(summary.finalPayable)}</span>
              <span className="live-bill-saved">
                {summary.actualCheckoutBill !== null ? 'Actual Bill' : 'Est. Payable'}
              </span>
            </div>
          </div>
          <div className="live-bill-cta">
            Bill
            <ChevronUp size={16} />
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Bottom Navigation">
        <button
          id="nav-bot-dashboard"
          className={`bottom-nav-btn ${view === 'dashboard' ? 'active' : ''}`}
          onClick={() => setView('dashboard')}
        >
          <span className="nav-pill"><Home size={20} /></span>
          <span>Home</span>
        </button>
        <button
          id="nav-bot-cart"
          className={`bottom-nav-btn ${view === 'cart' ? 'active' : ''}`}
          onClick={() => setView('cart')}
        >
          <span className="nav-pill">
            <ShoppingCart size={20} />
            {summary.itemCount > 0 && <span className="nav-count-badge tabular">{summary.itemCount}</span>}
          </span>
          <span>Cart</span>
        </button>
        <button
          id="nav-bot-deals"
          className={`bottom-nav-btn ${view === 'deals' ? 'active' : ''}`}
          onClick={() => setView('deals')}
        >
          <span className="nav-pill"><Calculator size={20} /></span>
          <span>Deals</span>
        </button>
        <button
          id="nav-bot-compare"
          className={`bottom-nav-btn ${view === 'compare' ? 'active' : ''}`}
          onClick={() => setView('compare')}
        >
          <span className="nav-pill"><Scale size={20} /></span>
          <span>Compare</span>
        </button>
        <button
          id="nav-bot-settings"
          className={`bottom-nav-btn ${['settings', 'history', 'saved', 'budget', 'expenses', 'frequent'].includes(view) ? 'active' : ''}`}
          onClick={() => setView(view === 'settings' ? 'expenses' : 'settings')}
        >
          <span className="nav-pill"><Settings size={20} /></span>
          <span>More</span>
        </button>
      </nav>

      {/* Product Add/Edit Modal */}
      <ProductModal
        isOpen={productModalOpen}
        editingItem={editingItem}
        initialDraft={draftProduct}
        defaultGstMode={state.settings.defaultGstMode}
        frequentProducts={state.frequentProducts}
        onClose={() => { setProductModalOpen(false); setEditingItem(null); setDraftProduct(null); }}
        onSave={handleSaveProduct}
      />

      {/* Full Live Bill Breakdown Sheet */}
      <BillBreakdownModal
        isOpen={billModalOpen}
        session={state.activeSession}
        summary={summary}
        onClose={() => setBillModalOpen(false)}
        onUpdateAdjustments={handleUpdateAdjustments}
        onSaveAsTemplate={() => { setBillModalOpen(false); handleSaveAsTemplate(); }}
        onCompleteTrip={handleCompleteTrip}
      />

      {/* Store Selector Modal */}
      {storeModalOpen && (
        <div className="modal-backdrop" onClick={() => setStoreModalOpen(false)} role="dialog" aria-modal="true">
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-handle" />
            <div className="modal-header">
              <h2 className="modal-title">Select Supermarket / Store</h2>
              <button className="icon-btn" onClick={() => setStoreModalOpen(false)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {STORES.map((store) => {
                  const selected = state.activeSession.store === store;
                  return (
                    <button
                      key={store}
                      className={`compare-entry ${selected ? 'best' : ''}`}
                      onClick={() => {
                        updateSession((s) => ({ ...s, store }));
                        if (store !== 'Other') setStoreModalOpen(false);
                        notify(`Switched store to ${store}`);
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
                        <span className="tag-dot" style={{ background: STORE_COLORS[store] }} />
                        {store}
                      </span>
                      {selected && <span className="badge badge-green">Active</span>}
                    </button>
                  );
                })}
                {state.activeSession.store === 'Other' && (
                  <div className="form-field" style={{ marginTop: 6 }}>
                    <label className="form-label">Custom Store Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Local Kirana, Star Bazaar"
                      value={state.activeSession.customStoreName || ''}
                      onChange={(e) => updateSession((s) => ({ ...s, customStoreName: e.target.value }))}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Shopping List Modal */}
      {newListModalOpen && (
        <div className="modal-backdrop" onClick={() => setNewListModalOpen(false)} role="dialog" aria-modal="true">
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-handle" />
            <div className="modal-header">
              <h2 className="modal-title">New Shopping List</h2>
              <button className="icon-btn" onClick={() => setNewListModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleConfirmNewList}>
              <div className="modal-body">
                <div className="form-field">
                  <label className="form-label">List Name</label>
                  <input type="text" value={newListTitle} onChange={(e) => setNewListTitle(e.target.value)} required />
                </div>
                <div className="form-row">
                  <div className="form-field">
                    <label className="form-label">Store</label>
                    <select value={newListStore} onChange={(e) => setNewListStore(e.target.value as StoreName)}>
                      {STORES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label">Budget (₹)</label>
                    <input type="number" inputMode="decimal" min="0" value={newListBudget} onChange={(e) => setNewListBudget(e.target.value)} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setNewListModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Start Shopping</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Save List as Template Modal */}
      {saveListModalOpen && (
        <div className="modal-backdrop" onClick={() => setSaveListModalOpen(false)} role="dialog" aria-modal="true">
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-handle" />
            <div className="modal-header">
              <h2 className="modal-title">Save Grocery List</h2>
              <button className="icon-btn" onClick={() => setSaveListModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleConfirmSaveTemplate}>
              <div className="modal-body">
                <div className="form-field">
                  <label className="form-label">Template Name</label>
                  <input type="text" value={saveListName} onChange={(e) => setSaveListName(e.target.value)} required autoFocus />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setSaveListModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save List</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Reset Data Modal */}
      {confirmClearOpen && (
        <div className="modal-backdrop" onClick={() => setConfirmClearOpen(false)} role="dialog" aria-modal="true">
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-handle" />
            <div className="modal-header">
              <h2 className="modal-title">Reset All Data?</h2>
              <button className="icon-btn" onClick={() => setConfirmClearOpen(false)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                This will clear your active cart, history, saved lists, and price comparisons from this device and start fresh. Consider exporting a JSON backup first.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setConfirmClearOpen(false)}>Cancel</button>
              <button
                className="btn btn-danger"
                style={{ flex: 1 }}
                onClick={() => {
                  setState({
                    activeSession: createEmptySession('DMart', 5000),
                    savedLists: [],
                    history: [],
                    frequentProducts: [],
                    comparisons: [],
                    settings: state.settings,
                  });
                  setConfirmClearOpen(false);
                  setView('dashboard');
                  notify('All local data cleared');
                }}
              >
                Reset Everything
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toasts with Undo */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.message}</span>
            {t.undo && (
              <button
                className="toast-undo"
                onClick={() => {
                  t.undo?.();
                  setToasts((prev) => prev.filter((x) => x.id !== t.id));
                }}
              >
                UNDO
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
