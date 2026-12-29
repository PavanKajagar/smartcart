# SmartCart – Intelligent Shopping Calculator

**Shop Smart. Calculate Instantly. Save More.**

A modern, mobile-first, offline-capable Progressive Web App (PWA) designed for real-world grocery shopping at **DMart, Reliance Smart, More, BigBasket**, and local supermarkets in India (`₹` currency with `en-IN` formatting).

## Features

- **Main Dashboard**: Live KPI summary (items added, total quantity, original price, total discount, final payable amount, total money saved), budget progress bar, 8 quick-action tiles, and recent shopping history.
- **Grocery Shopping List**: Add, edit, duplicate, and delete products (with undo), unit/total-price entry toggle, purchased checklist, quantity steppers, search, category filter, quick-add staples, and voice-based product entry (`Web Speech API`).
- **Non-Double-Counted Discount Engine**: One mutually exclusive offer per item (`% Off`, `Flat ₹`, `Buy 1 Get 1`, `Buy 2 Get 1`, `Buy 3 Get 1`), plus strict sequential bill-level waterfall (`Product → Additional Bill → Membership → Coupon`).
- **Live Bill Summary Bar**: Always-visible fixed summary while shopping; expands into full breakdown with optional GST (inclusive/exclusive, user-selected rate — never assumed), additional charges (e.g., carry bags), auto-rounding, manual adjustment, and **Estimated Total vs Actual Checkout Bill** comparison.
- **Budget Tracker**: Trip and monthly grocery budgets with visual progress gauges and alerts at **50%**, **75%**, **90%**, and **Exceeded**.
- **Smart Extras**: Store price comparison with normalized unit pricing (`₹/kg`, `₹/L`, `₹/pc`), unit-price pack comparator, saved reusable grocery lists, frequently purchased staples, shopping history with receipts & re-shop, and 6-month expense analytics charts.
- **Offline Persistence & Backup**: IndexedDB primary storage with synchronous `localStorage` backup plus JSON export/import and Android PWA installability.

## Running Locally

```bash
# Install dependencies (use bun or npm)
bun install

# Run unit tests (verifies DMart ₹830 -> ₹802 -> ₹1,002 scenario & all formulas)
bun test

# Build production bundle
npm run build

# Start production server on http://localhost:8080
npm start
```

For development with hot reload:

```bash
npm run dev
```

## Installing on an Android Phone (PWA)

1. Host/deploy SmartCart on an **HTTPS URL** (such as Google Cloud Run) — Android Chrome requires HTTPS (or `localhost` via USB debugging) to enable offline service worker installation.
2. Open the SmartCart URL in **Google Chrome** on your Android phone.
3. Tap the **⋮** menu (top right) and select **Add to Home screen** or **Install app** (or tap the **Install App** button inside **Settings**).
4. Launch SmartCart from your home screen — it opens fullscreen and works offline inside supermarkets even with weak mobile signal.
