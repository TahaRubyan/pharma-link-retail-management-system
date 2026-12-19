# Retail Medical Store Management System & POS

[![React](https://img.shields.io/badge/React-18.2.0-blue.svg)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4.21-purple.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.3.5-06B6D4.svg)](https://tailwindcss.com/)
[![Tests](https://img.shields.io/badge/Tests-126%2F126%20Passed-brightgreen.svg)]()

An offline-first, single-store **Retail Medical Store Management System & Point of Sale (POS)** built with **React 18**, **Vite 5**, **Tailwind CSS v4**, and **SheetJS (`xlsx`)**.

Currently configured to run in **Local Browser DB mode** (`localStorage` with JSON backup/restore and one-click sample data seeding) so the entire application works smoothly offline with zero external dependencies. Optional Supabase cloud sync hooks remain ready via `.env` (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`) for future cloud deployment.

---

## Core Modules (14 Screens)

| Module | Shortcut | Access | Highlights |
| :--- | :--- | :--- | :--- |
| **Executive Dashboard** | `Alt+1` | Admin / Cashier | Cash Received Today, Est. Profit, Low Stock & Near-Expiry alerts, 7-day trend graph |
| **Retail POS Billing** | `Alt+2` | Admin / Cashier | Zero-mouse billing, omni-search, Box/Strip/Tablet units, Rx toggle, 80mm thermal & A4 print |
| **Stock & Inventory** | `Alt+3` | Admin / Cashier | 11-column catalog, FEFO batches, PDF export, **Admin-only Bulk Excel (`.xlsx`/`.xls`/`.csv`) Import + Tally Popup** |
| **Sales History & Returns** | `Alt+4` | Admin / Cashier | Search invoices, 80mm/A4 reprint, partial/full returns with double-refund guard & stock restore |
| **Customer Debt (Khata)** | `Alt+5` | Admin | Credit sales, partial/full settlements, printable statements, 1-click WhatsApp reminders |
| **Patients & Rx Logs** | `Alt+6` | Admin | Patient prescription history & doctor records |
| **Narcotics Register** | `Alt+7` | Admin | DRAP Form 6/7 controlled-substance dispensing register & PDF export |
| **Sales & Movement Analytics** | `Alt+8` | Admin / Cashier | Period sales analytics, velocity & batch traceability |
| **Expiry Radar** | `Alt+9` | Admin / Cashier | Expired & near-expiry (`< 6 months`) monitoring & print report |
| **Daily Shift Closing** | `Alt+0` | Admin / Cashier | Opening float, live cash reconciliation (sales + Khata recoveries − returns), printable Z-Reports |
| **Suppliers & Inward POs** | `Alt+V` | Admin / Cashier | Distributor management, inward POs with dynamic tax presets, supplier ledgers |
| **Audit & Security Logs** | `Alt+L` | Admin | Tamper-visible log of edits, deletions, returns, shifts & staff actions + CSV export / print |
| **Settings & Printers** | `Alt+G` | Admin | Horizontal multi-dropdown navbar: Store & Receipt, Printer & PWA, Staff & Roles, Mock Data & JSON Backup |

---

## Key Engineering Highlights

- **100% Tailwind CSS v4:** Modern utility-first design system with preserved isolated `@media print` engines for 80mm thermal receipts and A4 PDFs.
- **Integer-Paisa Financial Arithmetic (`src/utils/arithmetic.js`):** Eliminates IEEE-754 floating-point drift across carts, taxes, Khata balances, inward POs, returns, and shift closing Z-Reports.
- **Bulk Excel Stock Import (`src/utils/excelStockParser.js`):** Lazy-loaded SheetJS (`xlsx`) parser with downloadable `.xlsx` template (`excel sample/Retail_Stock_Import_Template.xlsx`), fuzzy distributor header mapping, serial date normalization, duplicate invoice protection, inline-editable tally table, Paper Invoice Total variance check, and collision-free atomic bulk inwarding.
- **Zero-Mouse Keyboard Engine (`src/utils/keyboardShortcuts.js`):**
  - `Ctrl + K`: Quick Command & Screen Jump Palette
  - `Ctrl + /`: Live Keyboard Shortcuts Cheat Sheet
  - `Alt + ↑ / ↓`: Step across sidebar modules without hijacking browser history
  - `Alt + S`: Focus active page search bar
  - `Shift + ← / →`: Switch tabs or table pages
  - **POS Billing:** `F2`/`Alt+S` Search → `↑↓ + Enter` Add → `Ctrl+↑↓` Select Row → `Ctrl+←→` Adjust Qty → `Alt+U` Unit Cycle → `Alt+R` Toggle Rx → `Alt+P` Cash Tendered → `Alt+C`/`F9` Cash Print | `Alt+D` Khata | `Alt+X`/`F1` Clear
  - **Invoices Table:** `↑↓` Highlight → `Enter` Breakdown | `Alt+T` 80mm Reprint | `Alt+A` A4 Reprint | `Alt+B` Return

---

## Tech Stack

- **Frontend:** React `18.2.0`, Vite `5.4.21`, Tailwind CSS `v4.3.5`, Lucide React Icons
- **State & Persistence:** React Context API + Offline-First Local DB (`localStorage` via `storageManager`)
- **Spreadsheets:** SheetJS (`xlsx`, lazy-loaded async chunk)
- **Optional Backend (Future):** Supabase (`@supabase/supabase-js` hooks via `.env.example` & `supabase/schema.sql`)
- **Deployment:** Vercel (static SPA with `vercel.json` headers & SPA rewrites)

---

## Quick Start (Local Development)

```bash
# Install dependencies
npm install

# Start local development server (opens http://localhost:5175)
npm run dev
```

### Default Local Testing Credentials

| Role | Username | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Retail Admin** | `admin` | `admin123` | Full store access including Bulk Excel Import, Khata, Audit Logs & Settings |
| **Counter Cashier** | `cashier` | `cashier123` | POS, Stock (view), Invoices & Returns, Suppliers, Analytics, Expiry & Shift Closing |

To load demo medicines, batches, customers, invoices, and a sample balanced shift, sign in as **Admin** and go to **Settings → Data & System → Load Sample Retail Data**.

---

## Automated Verification (13 Suites — 126 Tests)

```bash
npm test                 # Run all 13 verification suites (126/126 tests)

npm run test:unit        # Pricing, taxes, FEFO, A4 print isolation
npm run test:integration # Cross-context POS, PO, Khata, mock data flows
npm run test:e2e         # Retail counter, Khata, PO inward, RBAC journeys
npm run test:interface   # DOM interactions, static JSX & Context export audits
npm run test:cross-browser
npm run test:responsive
npm run test:visual
npm run test:perf        # Latency & bundle size budgets
npm run test:usability
npm run test:a11y        # WCAG 2.1 AA checks
npm run test:stress      # 100k arithmetic ops, 25k batches, 5k carts
npm run test:excel       # .xlsx parsing, mapping, dates, 1k-item atomic bulk
npm run test:ops         # Keyboard safety, double-return guard, audit CSV
```

## Production Build

```bash
npm run build
npm run preview
```
