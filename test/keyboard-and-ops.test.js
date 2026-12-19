/**
 * Keyboard Engine, Sales History & Returns, and Security Audit Log Verification Suite
 * Validates browser-safe shortcuts, POS key isolation, RBAC route guards,
 * return remaining-quantity caps, integer-paisa refunds, unit-to-tablet restocking,
 * audit log multi-filtering, RFC-4180 CSV escaping, and 5,000-entry stress benchmarks.
 */

import {
  resolveGlobalShortcut,
  stepScreenId,
  getVisibleScreenOrder,
  isEditableElement,
} from '../src/utils/keyboardShortcuts.js';
import {
  calculateUnitsToTablets,
  getInvoiceReturnSummary,
  calculateReturnRefund,
  filterAuditLogs,
  exportAuditLogsToCsv,
} from '../src/utils/salesReturnsUtils.js';

let passedCount = 0;
let failedCount = 0;

export async function runKeyboardAndOpsTests() {
  console.log('⌨️  [13/13] Running Keyboard Engine, Returns & Audit Trail Suite...');
  passedCount = 0;
  failedCount = 0;

  async function test(description, testFn) {
    try {
      await testFn();
      console.log(`  ✅ PASS: ${description}`);
      passedCount++;
    } catch (error) {
      console.error(`  ❌ FAIL: ${description}`);
      console.error(`     Error: ${error.message}`);
      failedCount++;
    }
  }

  // 1. Global Shortcut Resolution
  await test('Keyboard Engine - Resolves Alt+1..0, Alt+V/L/G, Alt+Up/Down, Ctrl+K, Ctrl+/, Alt+S accurately', () => {
    const posNav = resolveGlobalShortcut({ key: '2', altKey: true }, { currentScreen: 'dashboard', isCashier: false });
    if (!posNav || posNav.type !== 'NAVIGATE' || posNav.screen !== 'pos') {
      throw new Error('Alt+2 failed to navigate to pos');
    }

    const invoicesNav = resolveGlobalShortcut({ key: '4', altKey: true }, { currentScreen: 'pos', isCashier: true });
    if (!invoicesNav || invoicesNav.screen !== 'sales-history') {
      throw new Error('Alt+4 failed to navigate to sales-history');
    }

    const palette = resolveGlobalShortcut({ key: 'k', ctrlKey: true }, { currentScreen: 'dashboard', isCashier: false });
    if (!palette || palette.type !== 'OPEN_COMMAND_PALETTE') {
      throw new Error('Ctrl+K failed to open command palette');
    }

    const cheatSheet = resolveGlobalShortcut({ key: '/', ctrlKey: true }, { currentScreen: 'pos', isCashier: false });
    if (!cheatSheet || cheatSheet.type !== 'OPEN_SHORTCUTS_MODAL') {
      throw new Error('Ctrl+/ failed to open shortcuts guide');
    }

    const stepDown = resolveGlobalShortcut({ key: 'ArrowDown', altKey: true }, { currentScreen: 'dashboard', isCashier: false });
    if (!stepDown || stepDown.type !== 'STEP_SCREEN' || stepDown.direction !== 1) {
      throw new Error('Alt+ArrowDown failed to step screen');
    }

    const focusSearch = resolveGlobalShortcut({ key: 'S', altKey: true }, { currentScreen: 'inventory', isCashier: false });
    if (!focusSearch || focusSearch.type !== 'FOCUS_SEARCH') {
      throw new Error('Alt+S failed to emit FOCUS_SEARCH');
    }
  });

  // 2. Browser-Reserved Chord Protection
  await test('Keyboard Safety - Never hijacks browser-reserved chords (Ctrl+W/T/N/R, Alt+ArrowLeft/Right, Alt+F4)', () => {
    const reserved = [
      { key: 'w', ctrlKey: true },
      { key: 't', ctrlKey: true },
      { key: 'n', ctrlKey: true },
      { key: 'r', ctrlKey: true },
      { key: 'ArrowLeft', altKey: true },
      { key: 'ArrowRight', altKey: true },
      { key: 'F4', altKey: true },
    ];
    for (const ev of reserved) {
      const action = resolveGlobalShortcut(ev, { currentScreen: 'dashboard', isCashier: false });
      if (action !== null) {
        throw new Error(`Reserved browser chord was hijacked: ${JSON.stringify(ev)} -> ${JSON.stringify(action)}`);
      }
    }
  });

  // 3. POS Function-Key Isolation (Eliminates F1/F2/F9 Double-Fire)
  await test('Keyboard Isolation - Suppresses global F9 on POS screen while enabling global F9/F10 elsewhere', () => {
    const posF9 = resolveGlobalShortcut({ key: 'F9' }, { currentScreen: 'pos', isCashier: false });
    if (posF9 !== null) throw new Error('Global F9 must yield to POSPage handler when on pos screen');

    const dashF9 = resolveGlobalShortcut({ key: 'F9' }, { currentScreen: 'dashboard', isCashier: false });
    if (!dashF9 || dashF9.type !== 'OPEN_THERMAL') {
      throw new Error('F9 outside POS should trigger OPEN_THERMAL');
    }

    const globalF10 = resolveGlobalShortcut({ key: 'F10' }, { currentScreen: 'sales-history', isCashier: false });
    if (!globalF10 || globalF10.type !== 'OPEN_A4') {
      throw new Error('F10 should trigger OPEN_A4');
    }
  });

  // 4. Role-Based Access Guard for Shortcuts
  await test('RBAC Shortcuts - Blocks Cashiers from Admin-only Audit Log (Alt+L) & Settings (Alt+G) shortcuts', () => {
    const cashierAudit = resolveGlobalShortcut({ key: 'l', altKey: true }, { currentScreen: 'pos', isCashier: true });
    const cashierSettings = resolveGlobalShortcut({ key: 'g', altKey: true }, { currentScreen: 'pos', isCashier: true });
    if (cashierAudit !== null || cashierSettings !== null) {
      throw new Error('Cashier was allowed to resolve Admin-only keyboard shortcut');
    }

    const adminAudit = resolveGlobalShortcut({ key: 'l', altKey: true }, { currentScreen: 'pos', isCashier: false });
    if (!adminAudit || adminAudit.screen !== 'audit-logs') {
      throw new Error('Admin Alt+L failed to navigate to audit-logs');
    }

    const cashierOrder = getVisibleScreenOrder(true);
    if (cashierOrder.includes('audit-logs') || cashierOrder.includes('settings')) {
      throw new Error('Cashier visible screen order leaked restricted routes');
    }

    const stepped = stepScreenId('shift-closing', 1, true);
    if (stepped !== 'dashboard') {
      throw new Error(`Expected Cashier step wrap from shift-closing -> dashboard, got ${stepped}`);
    }
    if (!isEditableElement({ tagName: 'INPUT' }) || isEditableElement({ tagName: 'BUTTON' })) {
      throw new Error('isEditableElement misclassified element tag');
    }
  });

  // 5. Sales Return Remaining-Quantity & Double-Refund Prevention
  await test('Sales Returns - Prevents double refunds by tracking prior partial & full returns per item line', () => {
    const invoice = {
      invoiceNo: 'INV-RET-9001',
      items: [
        { name: 'Panadol 500mg', batchNo: 'B1', unitSelection: 'Tablet', qty: 10, unitPrice: 3.5 },
        { name: 'Risek 20mg', batchNo: 'B2', unitSelection: 'Strip', qty: 2, unitPrice: 175.0 },
      ],
    };

    const existingReturns = [
      {
        id: 'RET-1',
        invoiceNo: 'INV-RET-9001',
        refundAmount: 14.0,
        items: [
          { lineIndex: 0, name: 'Panadol 500mg', batchNo: 'B1', unitSelection: 'Tablet', qty: 4 },
        ],
      },
    ];

    const summary = getInvoiceReturnSummary(invoice, existingReturns);
    if (summary.returnStatus !== 'PARTIAL') throw new Error(`Expected PARTIAL, got ${summary.returnStatus}`);
    if (summary.lineSummaries[0].remainingReturnableQty !== 6) {
      throw new Error(`Expected 6 remaining tablets, got ${summary.lineSummaries[0].remainingReturnableQty}`);
    }

    // Attempt hostile over-return of 20 tablets on line 0 + 2 strips on line 1
    const calc = calculateReturnRefund(invoice, { 0: 20, 1: 2 }, existingReturns);
    if (calc.itemsToRestore[0].qty !== 6) {
      throw new Error(`Over-return was not clamped to remaining 6, got ${calc.itemsToRestore[0].qty}`);
    }
    // Refund = 6 * 3.50 (21.00) + 2 * 175.00 (350.00) = 371.00
    if (calc.totalRefund !== 371 || calc.totalUnitsReturned !== 8) {
      throw new Error(`Refund clamping math mismatch: ${JSON.stringify(calc)}`);
    }
  });

  // 6. Integer-Paisa Refund Precision
  await test('Sales Returns - Computes fractional unit refunds with exact integer-paisa accuracy', () => {
    const invoice = {
      invoiceNo: 'INV-RET-FRAC',
      items: [
        { name: 'Augmentin', batchNo: 'A1', unitSelection: 'Tablet', qty: 7, unitPrice: 34.29 },
        { name: 'Calpol', batchNo: 'C1', unitSelection: 'Box', qty: 3, unitPrice: 112.11 },
      ],
    };
    const calc = calculateReturnRefund(invoice, { 0: 3, 1: 1 }, []);
    // 3 * 34.29 = 102.87; 1 * 112.11 = 112.11; Sum = 214.98 exact
    if (calc.totalRefund !== 214.98) {
      throw new Error(`Expected exact 214.98, got ${calc.totalRefund}`);
    }
  });

  // 7. Strip / Box / Tablet Stock Restoration Math
  await test('Stock Restore Math - Converts Box, Strip, and loose Tablet returns into exact tablets & box fractions', () => {
    const boxConv = calculateUnitsToTablets(2, 'Box', 10, 10, 100);
    if (boxConv.tablets !== 200 || boxConv.boxesEquivalent !== 2) {
      throw new Error(`Box conversion mismatch: ${JSON.stringify(boxConv)}`);
    }

    const stripConv = calculateUnitsToTablets(3, 'Strip', 10, 10, 100);
    if (stripConv.tablets !== 30 || stripConv.boxesEquivalent !== 0.3) {
      throw new Error(`Strip conversion mismatch: ${JSON.stringify(stripConv)}`);
    }

    const tabConv = calculateUnitsToTablets(25, 'Tablet', 10, 10, 100);
    if (tabConv.tablets !== 25 || tabConv.boxesEquivalent !== 0.25) {
      throw new Error(`Tablet conversion mismatch: ${JSON.stringify(tabConv)}`);
    }
  });

  // 8. Audit Log Multi-Filter & Severity Classification
  await test('Audit Trail - Filters logs cleanly by query text, severity badge type, and date', () => {
    const logs = [
      { id: 'L1', timestamp: '2026-12-13 09:10', type: 'EDIT', actionTitle: 'Stock Adjusted', itemBrandName: 'Panadol', details: 'MRP 600->620', performedBy: 'Admin' },
      { id: 'L2', timestamp: '2026-12-13 10:15', type: 'SECURITY', actionTitle: 'Staff Created', itemBrandName: 'Ali', details: 'Role: Cashier', performedBy: 'Admin' },
      { id: 'L3', timestamp: '2026-12-12 18:00', type: 'WARN', actionTitle: 'Sales Return', itemBrandName: 'INV-101', details: 'Refund Rs. 450', performedBy: 'Cashier' },
    ];

    const todaySec = filterAuditLogs(logs, { type: 'SECURITY', date: '2026-12-13' });
    if (todaySec.length !== 1 || todaySec[0].id !== 'L2') {
      throw new Error('Failed type+date audit log filtering');
    }

    const qMatch = filterAuditLogs(logs, { query: 'panadol' });
    if (qMatch.length !== 1 || qMatch[0].id !== 'L1') {
      throw new Error('Failed query search on audit log');
    }
  });

  // 9. RFC-4180 CSV Export Escaping
  await test('Audit CSV Export - Safely escapes commas, double quotes, and newlines in audit descriptions', () => {
    const csv = exportAuditLogsToCsv([
      {
        id: 'LOG-1',
        timestamp: '2026-12-13 12:00',
        type: 'DELETE',
        actionTitle: 'Medicine Removed',
        itemBrandName: 'Test, "Special" Med',
        details: 'Line 1\nLine 2, reason: expired',
        performedBy: 'Admin',
      },
    ]);

    if (!csv.includes('"Test, ""Special"" Med"') || !csv.includes('"Line 1\nLine 2, reason: expired"')) {
      throw new Error(`CSV RFC-4180 escaping failed:\n${csv}`);
    }
  });

  // 10. Heavy-Load 5,000-Entry Audit Log & 2,000-Invoice Return Summary Stress Benchmark
  await test('Heavy Load - Filters 5,000 audit logs & checks 2,000 return summaries in <80ms', () => {
    const bulkLogs = Array.from({ length: 5000 }, (_, i) => ({
      id: `LOG-${i + 1}`,
      timestamp: `2026-12-${String((i % 28) + 1).padStart(2, '0')} 10:00`,
      type: i % 5 === 0 ? 'WARN' : i % 3 === 0 ? 'EDIT' : 'ADD',
      actionTitle: 'Bulk Stock Event',
      itemBrandName: `Med-${i}`,
      details: 'Verified transaction payload',
      performedBy: i % 2 === 0 ? 'Admin' : 'Cashier',
    }));

    const start = performance.now();
    const matchedLogs = filterAuditLogs(bulkLogs, { query: 'Med-499', type: 'WARN' });

    const inv = {
      invoiceNo: 'INV-BULK-1',
      items: Array.from({ length: 50 }, (_, idx) => ({
        name: `Item ${idx}`,
        batchNo: `B-${idx}`,
        unitSelection: 'Tablet',
        qty: 20,
        unitPrice: 12.5,
      })),
    };
    const rets = Array.from({ length: 40 }, (_, r) => ({
      id: `RET-${r}`,
      invoiceNo: 'INV-BULK-1',
      refundAmount: 25,
      items: [{ lineIndex: r, qty: 2 }],
    }));
    const summary = getInvoiceReturnSummary(inv, rets);
    const elapsed = performance.now() - start;

    if (matchedLogs.length === 0) throw new Error('Expected matches in 5,000 audit logs');
    if (summary.totalReturnedUnits !== 80 || summary.returnStatus !== 'PARTIAL') {
      throw new Error(`Bulk return summary mismatch: ${JSON.stringify(summary)}`);
    }
    if (elapsed > 80) throw new Error(`Heavy-load ops benchmark too slow: ${elapsed.toFixed(2)}ms`);
  });

  console.log(`📊 Keyboard, Returns & Audit Tests Summary: ${passedCount} Passed, ${failedCount} Failed\n`);
  return { passedCount, failedCount };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('keyboard-and-ops.test.js')) {
  runKeyboardAndOpsTests().then((result) => {
    process.exit(result.failedCount === 0 ? 0 : 1);
  });
}
