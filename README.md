# Retail Medical Store Management System & POS

[![React](https://img.shields.io/badge/React-18.2.0-blue.svg)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4.21-purple.svg)](https://vitejs.dev/)
[![Tests](https://img.shields.io/badge/Tests-80%2F80%20Passed-brightgreen.svg)]()

**Retail Medical Store Management System & POS** is an offline-first, single-store pharmacy management and point-of-sale application built with React and Vite.

It handles counter billing (loose tablets, strips, and boxes), FEFO batch tracking, customer credit (Khata / Udhar), patient prescription logs, controlled substances registers, supplier purchase orders, expiry radar alerts, and store settings — with isolated local storage out of the box and environment-based backend integration (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`) ready when you attach your own database.

---

## 🏗️ Core Retail Modules

### 1. Retail POS & Smart Counter
- **Unit Dispensing Math**: Converts packaging hierarchies (Boxes -> Strips -> Loose Tablets) with automatic per-unit price calculation.
- **FEFO Batch Allocation**: Prioritizes earliest expiring batches automatically on cart addition.
- **Omni-Search Bar**: Instant lookup across Brand Names, Generic Formulations, Barcodes, and 4-Digit Item Codes.
- **Customer & Patient Rx**: Patient drawer for Schedule-H and Narcotic tracking (Prescribing Doctor, PMC Reg #, Patient CNIC).
- **Thermal (80mm) & A4 Invoicing**: Hotkey-triggered (F9/F10) receipt preview and print formatting.

### 2. Customer Directory & Khata (Credit / Udhar)
- **Customer Debt Tracking**: Track counter credit sales, partial/full payments, and settled billing cycles.
- **WhatsApp Billing Statements**: Generate one-click itemized credit statements for customers.

### 3. Stock, Suppliers & Retail Inward POs
- **Stock & Loose Units Catalog**: Track shelf locations, box counts, loose tablet pools, and batch details.
- **Retail Inward Purchase Orders**: Add stock batches with distributor billing and payment tracking.
- **Expiry Radar**: Monitor expired and near-expiry (<6 months) inventory batches.

### 4. Patients & Controlled Substances Register
- **Patient Rx Logs**: Store patient histories, diagnoses, and prescribing physicians.
- **Narcotics / Controlled Register**: Track Schedule-H, Narcotic, and Steroid sales chronologically.

### 5. Analytics & Store Settings
- **Sales & Movement Analytics**: Daily/period sales logs, traceability, and item velocity reports.
- **Store Profile, 80mm Printer & Staff Roles**: Configure store details, receipt footer, staff accounts, and JSON backup/restore.

---

## 🔒 Security & Isolation

- **Role-Based Access Control (RBAC)**: Strict permission boundaries between **Retail Admin** (full store access) and **Counter Cashier** (POS, stock, suppliers, analytics, expiry).
- **Isolated Frontend Storage**: Runs locally in browser `localStorage` with one-click **Load Mock Data** / **Clear Mock Data** controls in the top bar.
- **Environment-Based Backend Config**: Copy `.env.example` to `.env` when you are ready to connect your own Supabase backend.

---

## 🚀 Quick Start & Local Setup

### Prerequisites
- Node.js 18.0.0 or higher
- npm 9.0.0 or higher

### Installation
```bash
# Install dependencies
npm install

# Start local development server
npm run dev
```

The application will run on `http://localhost:5173`.

---

## 🧪 Testing & Quality Assurance

Run the 10-dimension automated verification suite:

```bash
# Run all 80 automated tests
npm test

# Run individual test suites
npm run test:unit          # Pricing math, FEFO, validators
npm run test:integration   # Cross-context POS, PO, Khata workflows
npm run test:e2e           # End-to-end customer & admin journeys
npm run test:interface     # DOM layout, sidebar collapse, static audits
npm run test:cross-browser # CSS3 standards, storage fallbacks, Intl math
npm run test:responsive    # Mobile, tablet, desktop viewports
npm run test:visual        # WCAG AA contrast & design token consistency
npm run test:perf          # Search latency & bundle budget checks
npm run test:usability     # Counter checkout efficiency & field guidance
npm run test:a11y          # WCAG 2.1 AA accessibility standards
```

---

## 📦 Production Build

```bash
# Build optimized production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 🔑 Default Credentials for Testing

| Role | Username | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Retail Admin** | `admin` | `admin123` | Full Retail Medical Store Dashboard & Settings |
| **Counter Cashier** | `cashier` | `cashier123` | Retail POS, Stock, Suppliers, Analytics & Expiry |
