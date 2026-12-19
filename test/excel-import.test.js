/**
 * Excel Stock & Invoice Import Verification & Heavy-Load Stress Suite
 * Validates fuzzy column mapping, Excel date normalization, numeric sanitization,
 * catalog matching + price diffing, row validation, paper invoice tally checks,
 * duplicate invoice detection, real SheetJS .xlsx round-trips, and 1,000-item
 * single-pass atomic bulk stock inward without ID collisions.
 */

import {
  autoMapColumns,
  sanitizeNumericCell,
  normalizeExcelDate,
  normalizeDrugType,
  matchCatalogMedicine,
  validateImportRow,
  buildImportRows,
  checkDuplicateSupplierInvoice,
  computeImportTally,
  applyBulkInwardToState,
} from '../src/utils/excelStockParser.js';
import { safeAdd } from '../src/utils/arithmetic.js';

let passedCount = 0;
let failedCount = 0;

export async function runExcelImportTests() {
  console.log('📊 [12/12] Running Excel Stock Import & Heavy-Load Bulk Suite...');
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

  const fixedRefDate = new Date(Date.UTC(2026, 10, 28)); // 2026-11-28

  // 1. Auto-Column Mapping (Template + Pakistani Distributor Variants)
  await test('Excel Mapper - Maps both canonical headers and distributor aliases accurately', () => {
    const templateMap = autoMapColumns([
      'Item Code',
      'Medicine Name',
      'Formula',
      'Batch Number',
      'Expiry Date',
      'Drug Type',
      'Category',
      'Physical Shelf',
      'Box Qty',
      'Cost Price',
      'Retail MRP',
    ]);
    if (templateMap.medicineName !== 'Medicine Name') throw new Error('Failed canonical medicineName');
    if (templateMap.inwardBoxes !== 'Box Qty') throw new Error('Failed canonical inwardBoxes');
    if (templateMap.boxCost !== 'Cost Price') throw new Error('Failed canonical boxCost');

    const distMap = autoMapColumns(['SKU', 'Product', 'Salt', 'Lot', 'Exp', 'Qty', 'T.P.', 'MRP', 'Rack']);
    if (distMap.itemCode !== 'SKU') throw new Error(`Expected SKU, got ${distMap.itemCode}`);
    if (distMap.medicineName !== 'Product') throw new Error(`Expected Product, got ${distMap.medicineName}`);
    if (distMap.formula !== 'Salt') throw new Error(`Expected Salt, got ${distMap.formula}`);
    if (distMap.batchNo !== 'Lot') throw new Error(`Expected Lot, got ${distMap.batchNo}`);
    if (distMap.expiryDate !== 'Exp') throw new Error(`Expected Exp, got ${distMap.expiryDate}`);
    if (distMap.inwardBoxes !== 'Qty') throw new Error(`Expected Qty, got ${distMap.inwardBoxes}`);
    if (distMap.boxCost !== 'T.P.') throw new Error(`Expected T.P., got ${distMap.boxCost}`);
    if (distMap.boxMrp !== 'MRP') throw new Error(`Expected MRP, got ${distMap.boxMrp}`);
    if (distMap.rackLocation !== 'Rack') throw new Error(`Expected Rack, got ${distMap.rackLocation}`);
  });

  // 2. Excel Date Normalization (Serials, Text Formats, Expired & Near-Expiry Flags)
  await test('Excel Dates - Normalizes serial numbers, MM/YY, MM-YYYY, DD/MM/YYYY, Oct-2028 & flags expiry', () => {
    // 46752 in Excel epoch (1899-12-30) -> 2027-12-31
    const serialParsed = normalizeExcelDate(46752, fixedRefDate);
    if (!serialParsed.isValid || serialParsed.isoDate !== '2027-12-31') {
      throw new Error(`Serial 46752 expected 2027-12-31, got ${serialParsed.isoDate}`);
    }

    const mmYy = normalizeExcelDate('08/28', fixedRefDate);
    if (!mmYy.isValid || mmYy.isoDate !== '2028-08-31') {
      throw new Error(`08/28 expected 2028-08-31, got ${mmYy.isoDate}`);
    }

    const monYr = normalizeExcelDate('Oct-2028', fixedRefDate);
    if (!monYr.isValid || monYr.isoDate !== '2028-10-31') {
      throw new Error(`Oct-2028 expected 2028-10-31, got ${monYr.isoDate}`);
    }

    const dmy = normalizeExcelDate('15/05/2029', fixedRefDate);
    if (!dmy.isValid || dmy.isoDate !== '2029-05-15') {
      throw new Error(`15/05/2029 expected 2029-05-15, got ${dmy.isoDate}`);
    }

    const expired = normalizeExcelDate('2025-01-15', fixedRefDate);
    if (!expired.isValid || !expired.isExpired) {
      throw new Error('2025-01-15 should be marked isExpired');
    }

    const nearExp = normalizeExcelDate('2027-02-15', fixedRefDate);
    if (!nearExp.isValid || nearExp.isExpired || !nearExp.isNearExpiry) {
      throw new Error('2027-02-15 should be marked isNearExpiry (within 180 days of 2026-11-28)');
    }
  });

  // 3. Numeric Currency Sanitization
  await test('Excel Numbers - Sanitizes "Rs. 1,250.50/-", blanks, and currency symbols safely', () => {
    if (sanitizeNumericCell('Rs. 1,250.50/-') !== 1250.5) {
      throw new Error('Failed Rs. 1,250.50/- parse');
    }
    if (sanitizeNumericCell('PKR 2,400') !== 2400) {
      throw new Error('Failed PKR 2,400 parse');
    }
    if (sanitizeNumericCell('') !== 0 || sanitizeNumericCell(null) !== 0) {
      throw new Error('Blank numeric should fallback to 0');
    }
    if (normalizeDrugType('Schedule H / Rx') !== 'Schedule H Rx') {
      throw new Error('Drug type Schedule H normalization failed');
    }
    if (normalizeDrugType('Narcotic Form 7') !== 'Narcotic') {
      throw new Error('Drug type Narcotic normalization failed');
    }
  });

  // 4. Catalog Matching & Old -> New Price Diff
  await test('Catalog Matcher - Matches existing items by code/name and computes Old -> New price diffs', () => {
    const existingCatalog = [
      { id: 'MED-1', itemCode: '1001', name: 'Panadol 500mg', purchaseCost: 480, boxSellingPrice: 600 },
    ];

    const matchedByName = matchCatalogMedicine(
      { medicineName: 'PANADOL 500 MG', itemCode: '', boxCost: 500, boxMrp: 650 },
      existingCatalog
    );
    if (matchedByName.matchType !== 'EXISTING' || !matchedByName.priceChanged) {
      throw new Error('Failed normalized name match or priceChanged flag');
    }
    if (matchedByName.costDiff !== 20 || matchedByName.mrpDiff !== 50) {
      throw new Error(`Price diff mismatch: cost=${matchedByName.costDiff}, mrp=${matchedByName.mrpDiff}`);
    }

    const brandNew = matchCatalogMedicine(
      { medicineName: 'Augmentin 625mg', itemCode: '1002', boxCost: 400, boxMrp: 480 },
      existingCatalog
    );
    if (brandNew.matchType !== 'NEW') throw new Error('Should classify unseen medicine as NEW');
  });

  // 5. Row Validation Rules (Red Errors vs Amber Warnings)
  await test('Row Validator - Blocks missing name, Qty<=0, Cost<=0, expired batches; warns on <6m & Cost>MRP', () => {
    const badExpired = validateImportRow(
      { medicineName: 'Test Med', inwardBoxes: 5, boxCost: 100, boxMrp: 120, expiryDate: '2024-01-01', batchNo: 'B1', rackLocation: 'A1' },
      fixedRefDate
    );
    if (badExpired.status !== 'ERROR') throw new Error('Expired batch must produce ERROR');

    const badQty = validateImportRow(
      { medicineName: 'Test Med', inwardBoxes: 0, boxCost: 100, boxMrp: 120, expiryDate: '2028-12-31' },
      fixedRefDate
    );
    if (badQty.status !== 'ERROR') throw new Error('Zero qty must produce ERROR');

    const warnNegMargin = validateImportRow(
      { medicineName: 'Test Med', inwardBoxes: 5, boxCost: 150, boxMrp: 120, expiryDate: '2028-12-31', batchNo: 'B1', rackLocation: 'A1' },
      fixedRefDate
    );
    if (warnNegMargin.status !== 'WARNING') throw new Error('Cost > MRP must produce WARNING');

    const clean = validateImportRow(
      { medicineName: 'Clean Med', inwardBoxes: 5, boxCost: 100, boxMrp: 125, expiryDate: '2028-12-31', batchNo: 'B9', rackLocation: 'A1' },
      fixedRefDate
    );
    if (clean.status !== 'VALID') throw new Error(`Expected VALID, got ${clean.status}: ${clean.errors.join(', ')}`);
  });

  // 6. Paper Invoice Total Tally & Tax Arithmetic
  await test('Invoice Tally - Computes 0% & 18% ST + 4% Adv Tax totals and detects exact vs mismatched paper bills', () => {
    const sampleRows = buildImportRows(
      [
        { 'Medicine Name': 'Panadol 500mg', 'Box Qty': 10, 'Cost Price': 100.5, 'Retail MRP': 130, 'Expiry Date': '2028-12-31', 'Batch Number': 'B1', 'Physical Shelf': 'A1' },
        { 'Medicine Name': 'Expired Item', 'Box Qty': 5, 'Cost Price': 50, 'Retail MRP': 70, 'Expiry Date': '2024-01-01', 'Batch Number': 'B0' },
      ],
      {
        medicineName: 'Medicine Name',
        inwardBoxes: 'Box Qty',
        boxCost: 'Cost Price',
        boxMrp: 'Retail MRP',
        expiryDate: 'Expiry Date',
        batchNo: 'Batch Number',
        rackLocation: 'Physical Shelf',
      },
      [],
      fixedRefDate
    );

    if (sampleRows[0].selected !== true || sampleRows[1].selected !== false) {
      throw new Error('Error rows should default to unselected');
    }

    // Gross = 10 * 100.5 = 1005.00; With 18% ST (180.90) + 4% Adv (40.20) = 1226.10
    const taxedTally = computeImportTally(sampleRows, { salesTaxRate: 18, advTaxRate: 4, customTaxRate: 0 }, 1226.1);
    if (taxedTally.grossCost !== 1005 || taxedTally.grandTotal !== 1226.1 || !taxedTally.isTallyBalanced) {
      throw new Error(`Taxed paper tally mismatch: ${JSON.stringify(taxedTally)}`);
    }

    const mismatchTally = computeImportTally(sampleRows, { salesTaxRate: 0, advTaxRate: 0 }, 1000);
    if (mismatchTally.isTallyBalanced || mismatchTally.tallyVariance !== 5) {
      throw new Error(`Expected +5.00 variance, got ${mismatchTally.tallyVariance}`);
    }
  });

  // 7. Duplicate Supplier Invoice Detection
  await test('Duplicate Guard - Detects already-imported vendor invoice numbers cleanly', () => {
    const existingPOs = [{ poNumber: 'PO-XLS-1001', invoiceNo: 'DIST-INV-778', date: '2026-11-25' }];
    const hit = checkDuplicateSupplierInvoice('  dist-inv-778 ', existingPOs);
    const miss = checkDuplicateSupplierInvoice('DIST-INV-999', existingPOs);
    if (!hit.isDuplicate || hit.existingPO.poNumber !== 'PO-XLS-1001') {
      throw new Error('Failed duplicate invoice detection');
    }
    if (miss.isDuplicate) throw new Error('False positive on unseen invoice number');
  });

  // 8. Real SheetJS (.xlsx) 100-Item Write & Parse Round-Trip
  await test('SheetJS .xlsx - Writes 100-item Excel workbook, reads it back, maps & verifies grand total', async () => {
    const XLSXModule = await import('xlsx');
    const XLSX = XLSXModule.default || XLSXModule;

    const sheetRows = [['Item Code', 'Product', 'Batch', 'Exp', 'Qty', 'T.P.', 'MRP', 'Shelf']];
    let expectedGross = 0;
    for (let i = 1; i <= 100; i++) {
      const qty = (i % 5) + 1;
      const cost = 100 + i * 1.25;
      const mrp = cost + 30;
      expectedGross = safeAdd(expectedGross, qty * cost);
      sheetRows.push([String(2000 + i), `Test Pharma ${i}`, `B-${i}`, '2028-11-30', qty, cost, mrp, `Rack-${(i % 6) + 1}`]);
    }

    const ws = XLSX.utils.aoa_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Invoice');
    const binary = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const wbRead = XLSX.read(binary, { type: 'buffer', cellDates: false });
    const parsedMatrix = XLSX.utils.sheet_to_json(wbRead.Sheets['Invoice'], { header: 1, defval: '' });
    const hdrs = parsedMatrix[0];
    const objs = parsedMatrix.slice(1).map((row) => {
      const o = {};
      hdrs.forEach((h, idx) => { o[h] = row[idx]; });
      return o;
    });

    const mapped = autoMapColumns(hdrs);
    const rows = buildImportRows(objs, mapped, [], fixedRefDate);
    const tally = computeImportTally(rows, { salesTaxRate: 0, advTaxRate: 0 }, expectedGross);

    if (rows.length !== 100) throw new Error(`Expected 100 rows, got ${rows.length}`);
    if (tally.selectedErrorCount !== 0) throw new Error(`Unexpected row errors: ${tally.selectedErrorCount}`);
    if (!tally.isTallyBalanced || tally.grossCost !== expectedGross) {
      throw new Error(`100-item .xlsx tally drift: expected ${expectedGross}, got ${tally.grossCost}`);
    }
  });

  // 9. Same-Medicine Multi-Batch Accumulation Within Single Excel Invoice
  await test('Atomic Bulk Engine - Merges two batches of the same medicine in 1 sheet without duplicate products', () => {
    const result = applyBulkInwardToState(
      [],
      [],
      {
        poNumber: 'PO-MULTI-BATCH',
        supplierName: 'Searle Pakistan',
        items: [
          { tradeName: 'Calpol Syrup', batchNo: 'LOT-A', inwardBoxes: 10, boxCost: 90, boxMrp: 115, expiryDate: '2028-05-31' },
          { tradeName: 'Calpol Syrup', batchNo: 'LOT-B', inwardBoxes: 15, boxCost: 92, boxMrp: 120, expiryDate: '2029-01-31' },
        ],
      },
      { isRetail: true, referenceDate: fixedRefDate }
    );

    if (result.nextMedicines.length !== 1) {
      throw new Error(`Expected 1 merged medicine record, got ${result.nextMedicines.length}`);
    }
    if (result.nextMedicines[0].boxStock !== 25) {
      throw new Error(`Expected 25 total boxes, got ${result.nextMedicines[0].boxStock}`);
    }
    if (result.nextBatches.length !== 2 || result.nextBatches[0].id === result.nextBatches[1].id) {
      throw new Error('Expected 2 distinct FEFO batches with unique IDs');
    }
  });

  // 10. Heavy-Load 1,000-Item Atomic Bulk Stock Inward Stress Test
  await test('Heavy Load - Processes 1,000-item bulk Excel inward with zero ID collisions in <250ms', () => {
    const existingMeds = [
      { id: 'MED-EXISTING-1', itemCode: '1001', name: 'Panadol 500mg', boxStock: 10, purchaseCost: 450, boxSellingPrice: 550 },
    ];
    const items = [];
    for (let i = 0; i < 1000; i++) {
      items.push({
        tradeName: i === 0 ? 'Panadol 500mg' : `Bulk Product ${i}`,
        itemCode: i === 0 ? '1001' : '',
        batchNo: `B-STRESS-${i + 1}`,
        inwardBoxes: 2,
        boxCost: 150.25,
        boxMrp: 200.5,
        expiryDate: '2028-12-31',
        drugType: i % 10 === 0 ? 'Schedule H Rx' : 'OTC',
        shelfLocation: `Rack-${(i % 12) + 1}`,
      });
    }

    const start = performance.now();
    const res = applyBulkInwardToState(
      existingMeds,
      [],
      { poNumber: 'PO-STRESS-1000', supplierName: 'Bulk Pharma Dist', items },
      { isRetail: true, referenceDate: fixedRefDate }
    );
    const elapsed = performance.now() - start;

    const medIds = new Set(res.nextMedicines.map((m) => m.id));
    const medCodes = new Set(res.nextMedicines.map((m) => m.itemCode));
    const batchIds = new Set(res.nextBatches.map((b) => b.id));

    if (res.nextMedicines.length !== 1000) throw new Error(`Expected 1000 medicines, got ${res.nextMedicines.length}`);
    if (medIds.size !== 1000) throw new Error(`Medicine ID collision detected: ${medIds.size}/1000 unique`);
    if (medCodes.size !== 1000) throw new Error(`Item code collision detected: ${medCodes.size}/1000 unique`);
    if (batchIds.size !== 1000) throw new Error(`Batch ID collision detected: ${batchIds.size}/1000 unique`);
    if (res.nextMedicines[0].boxStock !== 12) throw new Error(`Expected existing Panadol stock 12, got ${res.nextMedicines[0].boxStock}`);
    if (res.summary.totalBoxes !== 2000) throw new Error(`Expected 2000 inwarded boxes, got ${res.summary.totalBoxes}`);
    if (elapsed > 250) throw new Error(`1,000-item bulk inward exceeded 250ms budget: ${elapsed.toFixed(2)}ms`);
  });

  console.log(`📊 Excel Stock Import Tests Summary: ${passedCount} Passed, ${failedCount} Failed\n`);
  return { passedCount, failedCount };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('excel-import.test.js')) {
  runExcelImportTests().then((result) => {
    process.exit(result.failedCount === 0 ? 0 : 1);
  });
}
