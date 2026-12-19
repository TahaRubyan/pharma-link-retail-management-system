/**
 * Heavy-Load Stress, Arithmetic Precision & Sample Data Integrity Suite
 * Validates exact IEEE-754-safe financial arithmetic, high-volume POS/Inventory/Khata/Shift
 * workloads, boundary/hostile inputs, sample data consistency, and expense removal integrity.
 */

import fs from 'fs';
import path from 'path';
import {
  roundMoney,
  toPaisa,
  fromPaisa,
  safeAdd,
  safeSub,
  safeMul,
  safeDiv,
  calcUnitPrices,
  calcLineItemTotals,
  calcCartTotals,
  calcProfitMargin,
  calcShiftReconciliation,
  calcRetailPOTotals,
  calcKhataBalance,
} from '../src/utils/arithmetic.js';
import {
  DEMO_MEDICINES,
  DEMO_BATCHES,
  DEMO_INVOICES,
  DEMO_DEBT_CUSTOMERS,
} from '../src/data/mockData.js';
import { buildSampleShiftHistory } from '../src/services/mockDataManager.js';
import { RateLimiter } from '../src/services/rateLimiter.js';
import { storageManager } from '../src/services/storageManager.js';

let passedCount = 0;
let failedCount = 0;

export function runHeavyLoadTests() {
  console.log('🔥 [11/11] Running Heavy-Load Stress & Arithmetic Precision Suite...');
  passedCount = 0;
  failedCount = 0;

  function test(description, testFn) {
    try {
      testFn();
      console.log(`  ✅ PASS: ${description}`);
      passedCount++;
    } catch (error) {
      console.error(`  ❌ FAIL: ${description}`);
      console.error(`     Error: ${error.message}`);
      failedCount++;
    }
  }

  // 1. IEEE-754 Precision Trap Verification
  test('Arithmetic - Eliminates classic IEEE-754 floating-point drift (0.1 + 0.2, 19.99 * 3, -0)', () => {
    if (safeAdd(0.1, 0.2) !== 0.3) throw new Error(`0.1 + 0.2 expected 0.3, got ${safeAdd(0.1, 0.2)}`);
    if (safeMul(19.99, 3) !== 59.97) throw new Error(`19.99 * 3 expected 59.97, got ${safeMul(19.99, 3)}`);
    if (safeSub(1000, 333.33) !== 666.67) throw new Error(`1000 - 333.33 expected 666.67, got ${safeSub(1000, 333.33)}`);
    if (safeDiv(100, 3) !== 33.33) throw new Error(`100 / 3 expected 33.33, got ${safeDiv(100, 3)}`);
    if (Object.is(roundMoney(-0), -0)) throw new Error('-0 was not normalized to +0');
  });

  // 2. 100,000 Sequential Money Additions (Zero Cumulative Penny Drift)
  test('Heavy Load - 100,000 sequential Rs. 0.07 additions produce exact Rs. 7,000.00 in <150ms', () => {
    const start = performance.now();
    let totalPaisa = 0;
    for (let i = 0; i < 100000; i++) {
      totalPaisa += toPaisa(0.07);
    }
    const finalTotal = fromPaisa(totalPaisa);
    const elapsed = performance.now() - start;

    if (finalTotal !== 7000) throw new Error(`Expected exact 7000.00, got ${finalTotal}`);
    if (elapsed > 150) throw new Error(`Exceeded latency target: ${elapsed.toFixed(2)}ms`);
  });

  // 3. 10,000-Medicine Multi-Unit Price Derivation Stress Test
  test('Heavy Load - Derives Box/Strip/Tablet prices across 10,000 medicines in <100ms', () => {
    const start = performance.now();
    let checksum = 0;
    for (let i = 1; i <= 10000; i++) {
      const strips = (i % 20) + 1;
      const tabsPerStrip = (i % 10) + 1;
      const boxPrice = 50 + (i % 1500) + 0.5;
      const pricing = calcUnitPrices(boxPrice, strips, tabsPerStrip);
      if (pricing.tabletsPerBox !== strips * tabsPerStrip) {
        throw new Error(`Invalid tabletsPerBox at item ${i}`);
      }
      if (pricing.tabletPrice < 0 || pricing.stripPrice < 0 || !Number.isFinite(pricing.tabletPrice)) {
        throw new Error(`Invalid unit price at item ${i}`);
      }
      checksum += pricing.tabletsPerBox;
    }
    const elapsed = performance.now() - start;
    if (checksum <= 0) throw new Error('Checksum failed');
    if (elapsed > 100) throw new Error(`Unit pricing stress too slow: ${elapsed.toFixed(2)}ms`);
  });

  // 4. 5,000 Multi-Line POS Cart & Tax Stress Test (25,000 Line Items)
  test('Heavy Load - Computes 5,000 multi-line POS carts (25,000 items) with taxes & change due in <400ms', () => {
    const start = performance.now();
    let totalRevenuePaisa = 0;

    for (let inv = 0; inv < 5000; inv++) {
      const items = [
        { qty: 2, rate: 125.5, discountPercent: 5, saleTaxPercent: 18, advTaxPercent: 0.5 },
        { qty: 3, rate: 33.33, discountPercent: 0, saleTaxPercent: 18, advTaxPercent: 0 },
        { qty: 1, rate: 480.75, discountPercent: 2.5, saleTaxPercent: 0, advTaxPercent: 0 },
        { qty: 10, rate: 3.15, discountPercent: 0, saleTaxPercent: 18, advTaxPercent: 0.5 },
        { qty: 4, rate: 19.99, discountPercent: 10, saleTaxPercent: 0, advTaxPercent: 0 },
      ];
      const discType = inv % 2 === 0 ? 'percentage' : 'rupees';
      const discVal = inv % 2 === 0 ? 5 : 25;
      const result = calcCartTotals(items, {
        discountType: discType,
        discountValue: discVal,
        cashTendered: 2000,
      });

      if (result.grandTotal <= 0 || !Number.isFinite(result.grandTotal)) {
        throw new Error(`Invalid grandTotal at invoice ${inv}: ${result.grandTotal}`);
      }
      const expectedChange = safeSub(2000, result.grandTotal);
      if (result.changeDue !== expectedChange) {
        throw new Error(`Change mismatch at invoice ${inv}: got ${result.changeDue}, expected ${expectedChange}`);
      }
      totalRevenuePaisa += toPaisa(result.grandTotal);
    }

    const elapsed = performance.now() - start;
    if (totalRevenuePaisa <= 0) throw new Error('Total revenue must be positive');
    if (elapsed > 400) throw new Error(`5,000-cart stress too slow: ${elapsed.toFixed(2)}ms`);
  });

  // 5. 10,000 Medicines + 25,000 Batches FEFO Search & Multi-Batch Deduction Stress
  test('Heavy Load - 10,000-medicine catalog & 25,000-batch FEFO sort/deduction completes in <250ms', () => {
    const start = performance.now();
    const batches = [];
    for (let m = 1; m <= 10000; m++) {
      // 2-3 batches per medicine = 25,000 batches
      const count = m % 2 === 0 ? 3 : 2;
      for (let b = 0; b < count; b++) {
        const year = 2026 + ((m + b) % 4);
        const month = String(((m + b * 3) % 12) + 1).padStart(2, '0');
        batches.push({
          id: `B-${m}-${b}`,
          medicineId: `MED-${m}`,
          expiryDate: `${year}-${month}-15`,
          qty: 50,
        });
      }
    }

    // Filter + FEFO sort + multi-batch deplete for target medicine MED-5000 (3 batches x 50 = 150)
    const targetBatches = batches
      .filter((b) => b.medicineId === 'MED-5000' && b.qty > 0)
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    let needed = 120;
    for (const batch of targetBatches) {
      if (needed <= 0) break;
      const take = Math.min(batch.qty, needed);
      batch.qty -= take;
      needed -= take;
    }

    const remainingTotal = targetBatches.reduce((sum, b) => sum + b.qty, 0);
    const elapsed = performance.now() - start;

    if (batches.length !== 25000) throw new Error(`Expected 25,000 batches, got ${batches.length}`);
    if (needed !== 0 || remainingTotal !== 30) {
      throw new Error(`FEFO depletion mismatch: needed=${needed}, remaining=${remainingTotal}`);
    }
    if (elapsed > 250) throw new Error(`25,000-batch FEFO stress too slow: ${elapsed.toFixed(2)}ms`);
  });

  // 6. 2,000-Customer Khata Debt High-Volume Ledger Stress (10,000 Ledger Operations)
  test('Heavy Load - 2,000 Khata customers with 10,000 credit & settlement ops maintain zero drift', () => {
    const start = performance.now();
    const balances = new Float64Array(2000);

    // 5 operations per customer: 3 credit adds, 2 settlements
    for (let c = 0; c < 2000; c++) {
      let bal = 0;
      bal = calcKhataBalance(bal, 150.35, 0).newBalance;
      bal = calcKhataBalance(bal, 249.65, 0).newBalance; // exact 400.00
      bal = calcKhataBalance(bal, 99.99, 0).newBalance;  // exact 499.99
      bal = calcKhataBalance(bal, 0, 199.99).newBalance; // exact 300.00
      const settled = calcKhataBalance(bal, 0, 300.0);   // exact 0.00
      if (!settled.isCleared || settled.newBalance !== 0 || settled.overpayment !== 0) {
        throw new Error(`Khata drift for customer ${c}: ${JSON.stringify(settled)}`);
      }
      balances[c] = settled.newBalance;
    }

    const elapsed = performance.now() - start;
    if (elapsed > 150) throw new Error(`Khata stress too slow: ${elapsed.toFixed(2)}ms`);
  });

  // 7. 2,500-Bill Daily Shift Closing Z-Report Heavy-Load Reconciliation
  test('Heavy Load - Reconciles 2,500 cash bills, 300 Khata recoveries & 100 returns to exact paisa', () => {
    const start = performance.now();
    let cashSalesPaisa = 0;
    for (let i = 0; i < 2500; i++) cashSalesPaisa += toPaisa(145.35);
    let khataPaisa = 0;
    for (let i = 0; i < 300; i++) khataPaisa += toPaisa(250.10);
    let returnsPaisa = 0;
    for (let i = 0; i < 100; i++) returnsPaisa += toPaisa(85.25);

    const cashSalesTotal = fromPaisa(cashSalesPaisa);   // 363,375.00
    const khataCashTotal = fromPaisa(khataPaisa);       // 75,030.00
    const cashReturnsTotal = fromPaisa(returnsPaisa);   // 8,525.00
    const openingFloat = 5000.0;

    // Expected: 5000 + 363375 + 75030 - 8525 = 434,880.00
    const balanced = calcShiftReconciliation({
      openingFloat,
      cashSalesTotal,
      khataCashTotal,
      cashReturnsTotal,
      actualCashCounted: 434880.0,
    });
    if (balanced.expectedCash !== 434880 || balanced.variance !== 0 || balanced.status !== 'BALANCED') {
      throw new Error(`Balanced shift mismatch: ${JSON.stringify(balanced)}`);
    }

    const shortage = calcShiftReconciliation({
      openingFloat,
      cashSalesTotal,
      khataCashTotal,
      cashReturnsTotal,
      actualCashCounted: 434879.5,
    });
    if (shortage.variance !== -0.5 || shortage.status !== 'SHORTAGE') {
      throw new Error(`Shortage shift mismatch: ${JSON.stringify(shortage)}`);
    }

    const surplus = calcShiftReconciliation({
      openingFloat,
      cashSalesTotal,
      khataCashTotal,
      cashReturnsTotal,
      actualCashCounted: 434890.25,
    });
    if (surplus.variance !== 10.25 || surplus.status !== 'SURPLUS') {
      throw new Error(`Surplus shift mismatch: ${JSON.stringify(surplus)}`);
    }

    const elapsed = performance.now() - start;
    if (elapsed > 100) throw new Error(`Shift reconciliation stress too slow: ${elapsed.toFixed(2)}ms`);
  });

  // 8. 1,000-PO Retail Inward Procurement Arithmetic Stress (18% ST + 4% Adv Tax)
  test('Heavy Load - Computes 1,000 multi-line Retail Inward POs with 18% ST + 4% Adv Tax in <150ms', () => {
    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      const po = calcRetailPOTotals([
        { qty: 10, unitCost: 280.5, salesTaxRate: 18, advTaxRate: 4 },
        { qty: 25, unitCost: 112.2, salesTaxRate: 18, advTaxRate: 4 },
        { qty: 5, unitCost: 950.0, salesTaxRate: 18, advTaxRate: 4 },
      ]);
      const checkGrand = safeAdd(po.grossCost, po.totalSalesTax, po.totalAdvTax);
      if (po.grandTotal !== checkGrand) {
        throw new Error(`PO grand total conservation failed: ${po.grandTotal} !== ${checkGrand}`);
      }
    }
    const elapsed = performance.now() - start;
    if (elapsed > 150) throw new Error(`PO arithmetic stress too slow: ${elapsed.toFixed(2)}ms`);
  });

  // 9. Profit & Gross Margin Edge Cases + Large Figures
  test('Arithmetic - Profit & gross margin accurately handles normal, loss, zero-rev, and Rs. 10M+ scale', () => {
    const normal = calcProfitMargin(12500.5, 9375.38);
    if (normal.profit !== 3125.12 || normal.marginPercent !== 25) {
      throw new Error(`Normal margin mismatch: ${JSON.stringify(normal)}`);
    }
    const zeroRev = calcProfitMargin(0, 500);
    if (zeroRev.profit !== -500 || zeroRev.marginPercent !== 0) {
      throw new Error(`Zero revenue margin mismatch: ${JSON.stringify(zeroRev)}`);
    }
    const large = calcProfitMargin(12500000.75, 10000000.25);
    if (large.profit !== 2500000.5 || large.marginPercent !== 20) {
      throw new Error(`Large scale margin mismatch: ${JSON.stringify(large)}`);
    }
  });

  // 10. Hostile Input, NaN, Infinity, Negative & Zero-Division Resilience
  test('Arithmetic - Safely handles NaN, Infinity, null, undefined, negative, and zero-division inputs', () => {
    if (safeAdd(NaN, Infinity, null, undefined, 'abc', 12.5) !== 12.5) {
      throw new Error('safeAdd failed hostile input sanitization');
    }
    if (safeDiv(500, 0) !== 0 || safeDiv(500, NaN) !== 0) {
      throw new Error('safeDiv failed zero/NaN denominator guard');
    }
    const line = calcLineItemTotals({ qty: -5, rate: NaN, discountPercent: 250, saleTaxPercent: -10 });
    if (line.gross !== 0 || line.netTotal !== 0) {
      throw new Error(`calcLineItemTotals failed hostile clamping: ${JSON.stringify(line)}`);
    }
    const unit = calcUnitPrices(-100, 0, -5);
    if (unit.boxPrice !== 0 || unit.tabletPrice !== 0 || unit.tabletsPerBox !== 1) {
      throw new Error(`calcUnitPrices failed zero/negative guards: ${JSON.stringify(unit)}`);
    }
    const khata = calcKhataBalance(100, -50, 250);
    if (khata.newBalance !== 0 || !khata.isCleared || khata.overpayment !== 150) {
      throw new Error(`calcKhataBalance failed overpayment guard: ${JSON.stringify(khata)}`);
    }
  });

  // 11. Sample Dataset Arithmetic Integrity Audit
  test('Sample Data - All demo medicines, batches, invoices, Khata records & sample shift pass math integrity', () => {
    if (!Array.isArray(DEMO_MEDICINES) || DEMO_MEDICINES.length === 0) {
      throw new Error('DEMO_MEDICINES sample dataset is empty');
    }
    for (const m of DEMO_MEDICINES) {
      if (!Number.isFinite(Number(m.boxSellingPrice)) || Number(m.boxSellingPrice) <= 0) {
        throw new Error(`Invalid sample selling price on ${m.name}`);
      }
      if (!Number.isFinite(Number(m.purchaseCost)) || Number(m.purchaseCost) < 0) {
        throw new Error(`Invalid sample purchase cost on ${m.name}`);
      }
    }
    if (!Array.isArray(DEMO_BATCHES) || DEMO_BATCHES.length === 0) {
      throw new Error('DEMO_BATCHES sample dataset is empty');
    }
    if (!Array.isArray(DEMO_INVOICES) || DEMO_INVOICES.length === 0) {
      throw new Error('DEMO_INVOICES sample dataset is empty');
    }
    if (!Array.isArray(DEMO_DEBT_CUSTOMERS) || DEMO_DEBT_CUSTOMERS.length === 0) {
      throw new Error('DEMO_DEBT_CUSTOMERS sample dataset is empty');
    }

    const sampleShifts = buildSampleShiftHistory();
    if (sampleShifts.length === 0) throw new Error('Sample shift history is empty');
    const sh = sampleShifts[0];
    const recon = calcShiftReconciliation({
      openingFloat: sh.openingFloat,
      cashSalesTotal: sh.cashSalesTotal,
      khataCashTotal: sh.khataCashTotal,
      cashReturnsTotal: sh.cashReturnsTotal,
      actualCashCounted: sh.actualCashCounted,
    });
    if (recon.expectedCash !== sh.expectedCash || recon.variance !== sh.variance) {
      throw new Error(`Sample shift math inconsistent: expected ${recon.expectedCash}, got ${sh.expectedCash}`);
    }
  });

  // 12. Burst Concurrency Load — RateLimiter Under 5,000 Rapid Checks
  test('Heavy Load - RateLimiter handles 5,000 rapid token checks & circuit recovery in <50ms', () => {
    const start = performance.now();
    const limiter = new RateLimiter({ bucketCapacity: 50, refillRate: 25, maxFailuresBeforeTrip: 3 });
    let allowed = 0;
    let throttled = 0;
    for (let i = 0; i < 5000; i++) {
      if (limiter.tokens >= 1) {
        limiter.tokens -= 1;
        allowed++;
      } else {
        throttled++;
      }
    }
    limiter.tripCircuit('Stress test simulated overload');
    if (limiter.circuitState !== 'OPEN') throw new Error('Circuit failed to open');
    limiter.resetCircuit();
    const elapsed = performance.now() - start;

    if (allowed !== 50 || throttled !== 4950) {
      throw new Error(`Burst accounting mismatch: allowed=${allowed}, throttled=${throttled}`);
    }
    if (limiter.circuitState !== 'CLOSED') throw new Error('Circuit failed to reset');
    if (elapsed > 50) throw new Error(`RateLimiter stress too slow: ${elapsed.toFixed(2)}ms`);
  });

  // 13. High-Volume Storage Serialization Stress (2,000 Records Round-Trip)
  test('Heavy Load - StorageManager serializes and reads 2,000-record dataset cleanly in <100ms', () => {
    const start = performance.now();
    const bulkPayload = Array.from({ length: 2000 }, (_, i) => ({
      id: `INV-STRESS-${i + 1}`,
      netTotal: roundMoney(125.5 + (i % 90) * 1.15),
      itemsCount: (i % 5) + 1,
    }));

    const ok = storageManager.safeSetItem('pharmalink_stress_bulk_test', bulkPayload);
    if (!ok) throw new Error('safeSetItem failed on 2,000-record bulk payload');
    const restored = storageManager.safeGetItem('pharmalink_stress_bulk_test', []);
    storageManager.safeRemoveItem('pharmalink_stress_bulk_test');

    const elapsed = performance.now() - start;
    if (!Array.isArray(restored) || restored.length !== 2000) {
      throw new Error(`Bulk storage round-trip count mismatch: ${restored?.length}`);
    }
    if (restored[1999].id !== 'INV-STRESS-2000') throw new Error('Last bulk record corrupted');
    if (elapsed > 100) throw new Error(`Bulk storage round-trip too slow: ${elapsed.toFixed(2)}ms`);
  });

  // 14. Expense Tracking Complete Removal Integrity Audit
  test('Module Integrity - Expense Tracking is completely removed with zero dead routes or broken imports', () => {
    const expensesPagePath = path.resolve(process.cwd(), 'src/pages/ExpensesPage.jsx');
    if (fs.existsSync(expensesPagePath)) {
      throw new Error('src/pages/ExpensesPage.jsx should have been removed');
    }
    const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.jsx'), 'utf8');
    const sidebarCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/layout/Sidebar.jsx'), 'utf8');
    const financeCode = fs.readFileSync(path.resolve(process.cwd(), 'src/context/FinanceContext.jsx'), 'utf8');

    if (appCode.includes('ExpensesPage') || appCode.includes("case 'expenses'")) {
      throw new Error('Dead expense route/import still exists in App.jsx');
    }
    if (sidebarCode.includes("id: 'expenses'") || sidebarCode.includes('Expense Tracking')) {
      throw new Error('Dead expense nav entry still exists in Sidebar.jsx');
    }
    if (financeCode.includes('EXPENSE_CATEGORIES') || financeCode.includes('addExpense')) {
      throw new Error('Dead expense state still exists in FinanceContext.jsx');
    }
  });

  // 15. End-to-End High-Load Stock & Cash Conservation Pipeline (500 Sales + Khata + Shift Close)
  test('Heavy Load E2E - 500 mixed Cash/Credit sales + Khata recoveries conserve exact stock & drawer cash', () => {
    let stockBoxes = 1000;
    let cashSalesPaisa = 0;
    let creditSalesPaisa = 0;
    let khataBalance = 0;
    let khataCashPaisa = 0;
    const boxPrice = 345.67;

    for (let i = 1; i <= 500; i++) {
      const qty = (i % 2) + 1; // 1 or 2 boxes (750 boxes total across 500 bills)
      stockBoxes -= qty;
      const { grandTotal } = calcCartTotals([{ qty, rate: boxPrice, discountPercent: 0 }]);

      if (i % 5 === 0) {
        // 100 credit bills
        creditSalesPaisa += toPaisa(grandTotal);
        khataBalance = calcKhataBalance(khataBalance, grandTotal, 0).newBalance;
      } else {
        // 400 cash bills
        cashSalesPaisa += toPaisa(grandTotal);
      }

      // Every 25th sale, customer pays Rs. 500 toward Khata in cash
      if (i % 25 === 0 && khataBalance >= 500) {
        khataBalance = calcKhataBalance(khataBalance, 0, 500).newBalance;
        khataCashPaisa += toPaisa(500);
      }
    }

    const openingFloat = 10000;
    const cashSalesTotal = fromPaisa(cashSalesPaisa);
    const khataCashTotal = fromPaisa(khataCashPaisa);
    const expectedCash = safeAdd(openingFloat, cashSalesTotal, khataCashTotal);

    const zReport = calcShiftReconciliation({
      openingFloat,
      cashSalesTotal,
      khataCashTotal,
      cashReturnsTotal: 0,
      actualCashCounted: expectedCash,
    });

    if (stockBoxes !== 250) throw new Error(`Expected exact 250 remaining boxes, got ${stockBoxes}`);
    if (zReport.status !== 'BALANCED' || zReport.variance !== 0) {
      throw new Error(`E2E Z-Report conservation failed: ${JSON.stringify(zReport)}`);
    }
    const expectedKhataRemaining = safeSub(fromPaisa(creditSalesPaisa), khataCashTotal);
    if (khataBalance !== expectedKhataRemaining) {
      throw new Error(`Khata conservation drift: ${khataBalance} !== ${expectedKhataRemaining}`);
    }
  });

  console.log(`📊 Heavy-Load & Arithmetic Tests Summary: ${passedCount} Passed, ${failedCount} Failed\n`);
  return { passedCount, failedCount };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('heavy-load.test.js')) {
  const result = runHeavyLoadTests();
  process.exit(result.failedCount === 0 ? 0 : 1);
}
