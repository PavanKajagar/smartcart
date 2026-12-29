import React, { useRef } from 'react';
import {
  Download,
  Moon,
  RotateCcw,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppSettings, GstMode, StoreName, ThemeMode } from '../types';
import { STORES } from '../utils/constants';

interface SettingsViewProps {
  settings: AppSettings;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onLoadSample: () => void;
  onClearAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  canInstallPwa,
  onInstallPwa,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onLoadSample,
  onClearAllData,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="page-container">
      {/* Appearance */}
      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 10 }}>Appearance</h2>
        <div className="segmented">
          {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
            <button
              key={mode}
              id={`theme-${mode}-btn`}
              className={`segmented-btn ${settings.theme === mode ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ theme: mode })}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              {mode === 'light' && <Sun size={14} />}
              {mode === 'dark' && <Moon size={14} />}
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </section>

      {/* Shopping Preferences */}
      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 6 }}>Shopping Preferences</h2>

        <div className="setting-row">
          <div>
            <div className="setting-title">Default Store</div>
            <div className="setting-desc">Pre-selected store for new shopping lists</div>
          </div>
          <select
            style={{ width: 156 }}
            value={settings.defaultStore}
            onChange={(e) => onUpdateSettings({ defaultStore: e.target.value as StoreName })}
          >
            {STORES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">Default Trip Budget (₹)</div>
            <div className="setting-desc">Used when starting a new shopping list</div>
          </div>
          <input
            style={{ width: 120, textAlign: 'right' }}
            type="number"
            inputMode="decimal"
            min="0"
            value={settings.defaultTripBudget}
            onChange={(e) => onUpdateSettings({ defaultTripBudget: Math.max(0, parseFloat(e.target.value) || 0) })}
          />
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">Default GST Mode</div>
            <div className="setting-desc">Applied only when you enter a GST rate (never assumed)</div>
          </div>
          <select
            style={{ width: 132 }}
            value={settings.defaultGstMode}
            onChange={(e) => onUpdateSettings({ defaultGstMode: e.target.value as GstMode })}
          >
            <option value="exclusive">Exclusive</option>
            <option value="inclusive">Inclusive</option>
          </select>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">Auto-Round New Bills</div>
            <div className="setting-desc">Round estimated payable total to nearest ₹1</div>
          </div>
          <button
            className={`switch ${settings.autoRoundDefault ? 'on' : ''}`}
            onClick={() => onUpdateSettings({ autoRoundDefault: !settings.autoRoundDefault })}
            aria-label="Toggle auto rounding default"
          >
            <span className="switch-knob" />
          </button>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">Budget Alerts</div>
            <div className="setting-desc">Warn at 50%, 75%, 90% and when exceeded</div>
          </div>
          <button
            className={`switch ${settings.budgetAlertsEnabled ? 'on' : ''}`}
            onClick={() => onUpdateSettings({ budgetAlertsEnabled: !settings.budgetAlertsEnabled })}
            aria-label="Toggle budget alerts"
          >
            <span className="switch-knob" />
          </button>
        </div>
      </section>

      {/* Android PWA Installation */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h2 className="card-title"><Smartphone size={18} /> Install on Android Phone</h2>
          {canInstallPwa && (
            <button className="btn btn-sm btn-primary" onClick={onInstallPwa}>
              Install App
            </button>
          )}
        </div>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
          <li>Open SmartCart in <strong>Google Chrome</strong> on your Android phone.</li>
          <li>Tap the <strong>three-dot menu (⋮)</strong> in the top-right corner.</li>
          <li>Tap <strong>&ldquo;Add to Home screen&rdquo;</strong> or <strong>&ldquo;Install app&rdquo;</strong>.</li>
          <li>Confirm — SmartCart launches fullscreen and works offline inside supermarkets!</li>
        </ol>
      </section>

      {/* Data & Backup */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 className="card-title">Backup & Data Management</h2>
        <p className="card-subtitle">
          All shopping lists, prices, and history are stored locally on your device for instant offline access.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="btn btn-sm btn-secondary" onClick={onExportBackup}>
            <Download size={15} /> Export JSON Backup
          </button>
          <button className="btn btn-sm btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> Import Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportBackup(file);
              e.target.value = '';
            }}
          />
          <button className="btn btn-sm btn-outline-primary" onClick={onLoadSample}>
            <Sparkles size={15} /> Load DMart Sample
          </button>
          <button className="btn btn-sm btn-danger-soft" onClick={onClearAllData}>
            <Trash2 size={15} /> Reset All Data
          </button>
        </div>
        <div className="inline-note" style={{ marginTop: 4 }}>
          <RotateCcw size={13} /> Currency formatted in Indian Rupees (₹, en-IN numbering).
        </div>
      </section>
    </div>
  );
};
