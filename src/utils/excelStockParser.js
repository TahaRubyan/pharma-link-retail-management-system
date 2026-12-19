/**
 * Excel Stock & Invoice Import Parser, Normalizer, Validator & Atomic Bulk Engine
 * Supports .xlsx, .xls, and .csv spreadsheets via lazy-loaded SheetJS (xlsx).
 * Uses integer-paisa financial arithmetic from ./arithmetic.js for zero drift.
 */

import {
  toFiniteNumber,
  roundMoney,
  toPaisa,
  fromPaisa,
  safeAdd,
  safeSub,
  calcUnitPrices,
  calcProfitMargin,
} from './arithmetic.js';

export const STOCK_IMPORT_FIELDS = [
  { key: 'medicineName', label: 'Medicine Name', required: true },
  { key: 'itemCode', label: 'Item Code', required: false },
  { key: 'formula', label: 'Formula / Generic', required: false },
  { key: 'batchNo', label: 'Batch Number', required: false },
  { key: 'expiryDate', label: 'Expiry Date', required: true },
  { key: 'drugType', label: 'Drug Type', required: false },
  { key: 'category', label: 'Category', required: false },
  { key: 'rackLocation', label: 'Physical Shelf', required: false },
  { key: 'inwardBoxes', label: 'Box Qty', required: true },
  { key: 'boxCost', label: 'Cost Price', required: true },
  { key: 'boxMrp', label: 'Retail MRP', required: false },
  { key: 'stripsPerBox', label: 'Strips / Box', required: false },
  { key: 'tabletsPerStrip', label: 'Tablets / Strip', required: false },
  { key: 'manufacturer', label: 'Manufacturer', required: false },
];

export const HEADER_ALIASES = {
  medicineName: [
    'medicine name', 'medicine', 'product name', 'product', 'item name',
    'trade name', 'brand name', 'brand', 'drug name', 'description', 'item',
  ],
  itemCode: [
    'item code', 'code', 'sku', 'med code', 'product code', 'item id', 'barcode',
  ],
  formula: [
    'formula', 'generic formula', 'generic', 'salt', 'composition', 'ingredient',
  ],
  batchNo: [
    'batch number', 'batch no', 'batch', 'lot no', 'lot number', 'lot', 'batch #',
  ],
  expiryDate: [
    'expiry date', 'expiry', 'exp date', 'exp', 'valid till', 'use before',
  ],
  drugType: [
    'drug type', 'schedule', 'type', 'regulation', 'drug class', 'rx type', 'controlled',
  ],
  category: [
    'category', 'form', 'dosage form', 'group', 'pack form',
  ],
  rackLocation: [
    'physical shelf', 'shelf', 'rack', 'rack location', 'shelf location', 'bin', 'location',
  ],
  inwardBoxes: [
    'box qty', 'qty', 'quantity', 'boxes', 'box stock', 'pack qty', 'inward boxes', 'inward qty', 'units',
  ],
  boxCost: [
    'cost price', 'cost', 't p', 'tp', 'trade price', 'purchase price', 'purchase cost',
    'unit cost', 'box cost', 'rate', 't.p', 't.p.',
  ],
  boxMrp: [
    'retail mrp', 'mrp', 'retail price', 'selling price', 'sale price', 'box mrp', 'box price', 'm.r.p', 'm.r.p.',
  ],
  stripsPerBox: [
    'strips per box', 'strips box', 'strips', 'pack strips',
  ],
  tabletsPerStrip: [
    'tablets per strip', 'tablets strip', 'tabs per strip', 'tabs strip', 'pack size',
  ],
  manufacturer: [
    'manufacturer', 'company', 'mfg', 'pharma company', 'maker',
  ],
};

const normalizeHeaderToken = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[._#/\-]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const normalizeMedicineKey = (name) =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/**
 * Automatically maps raw spreadsheet column headers to canonical import fields.
 * Each spreadsheet column is assigned at most once to avoid collisions.
 */
export const autoMapColumns = (headers = []) => {
  const mapping = {};
  STOCK_IMPORT_FIELDS.forEach((f) => {
    mapping[f.key] = '';
  });

  if (!Array.isArray(headers) || headers.length === 0) {
    return mapping;
  }

  const normalizedHeaders = headers.map((h) => ({
    raw: String(h || ''),
    norm: normalizeHeaderToken(h),
  }));

  const usedRawHeaders = new Set();

  // Pass 1: exact alias matches
  for (const field of STOCK_IMPORT_FIELDS) {
    const aliases = HEADER_ALIASES[field.key] || [];
    const exactMatch = normalizedHeaders.find(
      (h) => h.norm && !usedRawHeaders.has(h.raw) && aliases.includes(h.norm)
    );
    if (exactMatch) {
      mapping[field.key] = exactMatch.raw;
      usedRawHeaders.add(exactMatch.raw);
    }
  }

  // Pass 2: partial/contains fallback for custom distributor headers
  for (const field of STOCK_IMPORT_FIELDS) {
    if (mapping[field.key]) continue;
    const aliases = HEADER_ALIASES[field.key] || [];
    const fuzzyMatch = normalizedHeaders.find(
      (h) =>
        h.norm &&
        !usedRawHeaders.has(h.raw) &&
        aliases.some((alias) => h.norm.includes(alias) || alias.includes(h.norm))
    );
    if (fuzzyMatch) {
      mapping[field.key] = fuzzyMatch.raw;
      usedRawHeaders.add(fuzzyMatch.raw);
    }
  }

  return mapping;
};

/**
 * Parses currency-formatted or numeric spreadsheet cells cleanly (e.g. "Rs. 1,250.50/-" -> 1250.5).
 * Returns null if blank or unparseable.
 */
export const parseOptionalNumber = (rawValue) => {
  if (rawValue === null || rawValue === undefined) return null;
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) ? rawValue : null;
  }
  const str = String(rawValue)
    .replace(/rs\.?/gi, '')
    .replace(/pkr/gi, '')
    .replace(/\/-/g, '')
    .replace(/,/g, '')
    .trim();
  if (!str) return null;
  const cleaned = str.replace(/[^0-9.\-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

export const sanitizeNumericCell = (rawValue, fallback = 0) => {
  const parsed = parseOptionalNumber(rawValue);
  return parsed === null ? fallback : roundMoney(parsed);
};

const MONTH_NAME_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

const buildValidUtcDate = (year, month, day) => {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
};

const lastDayOfMonthUtc = (year, month) => {
  if (!Number.isInteger(year) || !Number.isInteger(month)) return null;
  if (year < 1990 || year > 2100 || month < 1 || month > 12) return null;
  return new Date(Date.UTC(year, month, 0));
};

const formatUtcIso = (dt) => {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/**
 * Normalizes Excel serial numbers, Date instances, DD/MM/YYYY, MM/YYYY, MM/YY,
 * Mon-YYYY (e.g. Oct-2028), and ISO dates into YYYY-MM-DD with expiry alerts.
 */
export const normalizeExcelDate = (rawValue, referenceDate = new Date()) => {
  const invalidResult = {
    isoDate: '',
    isValid: false,
    daysRemaining: null,
    isExpired: false,
    isNearExpiry: false,
  };

  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return invalidResult;
  }

  let utcDate = null;

  if (rawValue instanceof Date) {
    if (!isNaN(rawValue.getTime())) {
      utcDate = new Date(Date.UTC(rawValue.getFullYear(), rawValue.getMonth(), rawValue.getDate()));
    }
  } else if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
    if (rawValue > 20000 && rawValue < 100000) {
      const ms = Date.UTC(1899, 11, 30) + Math.floor(rawValue) * 86400000;
      utcDate = new Date(ms);
    }
  } else {
    const str = String(rawValue).trim();
    if (!str) return invalidResult;

    // Pure numeric string Excel serial (e.g., "46752")
    if (/^\d{5}(\.\d+)?$/.test(str)) {
      const serial = Number(str);
      if (serial > 20000 && serial < 100000) {
        const ms = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000;
        utcDate = new Date(ms);
      }
    }

    // YYYY-MM-DD or YYYY/MM/DD
    if (!utcDate) {
      const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
      if (isoMatch) {
        utcDate = buildValidUtcDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
      }
    }

    // DD/MM/YYYY or DD-MM-YYYY (falls back to MM/DD/YYYY if middle part > 12)
    if (!utcDate) {
      const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (dmyMatch) {
        const p1 = Number(dmyMatch[1]);
        const p2 = Number(dmyMatch[2]);
        const yr = Number(dmyMatch[3]);
        if (p2 > 12 && p1 <= 12) {
          utcDate = buildValidUtcDate(yr, p1, p2);
        } else {
          utcDate = buildValidUtcDate(yr, p2, p1);
        }
      }
    }

    // YYYY-MM or YYYY/MM
    if (!utcDate) {
      const ymMatch = str.match(/^(\d{4})[-/](\d{1,2})$/);
      if (ymMatch) {
        utcDate = lastDayOfMonthUtc(Number(ymMatch[1]), Number(ymMatch[2]));
      }
    }

    // MM/YYYY or MM-YYYY
    if (!utcDate) {
      const myMatch = str.match(/^(\d{1,2})[-/](\d{4})$/);
      if (myMatch) {
        utcDate = lastDayOfMonthUtc(Number(myMatch[2]), Number(myMatch[1]));
      }
    }

    // MM/YY or MM-YY
    if (!utcDate) {
      const my2Match = str.match(/^(\d{1,2})[-/](\d{2})$/);
      if (my2Match) {
        utcDate = lastDayOfMonthUtc(2000 + Number(my2Match[2]), Number(my2Match[1]));
      }
    }

    // DD-Mon-YYYY or DD-Mon-YY (e.g., 15-Oct-2028)
    if (!utcDate) {
      const dMonYMatch = str.match(/^(\d{1,2})[-\s/]([a-zA-Z]{3,9})[-\s/](\d{2,4})$/);
      if (dMonYMatch) {
        const monNum = MONTH_NAME_MAP[dMonYMatch[2].toLowerCase()];
        const rawYr = Number(dMonYMatch[3]);
        const yr = dMonYMatch[3].length === 2 ? 2000 + rawYr : rawYr;
        if (monNum) {
          utcDate = buildValidUtcDate(yr, monNum, Number(dMonYMatch[1]));
        }
      }
    }

    // Mon-YYYY, Mon YYYY, Mon-YY (e.g., Oct-2028, Oct 2028, Dec-27)
    if (!utcDate) {
      const monYMatch = str.match(/^([a-zA-Z]{3,9})[-\s/](\d{2,4})$/);
      if (monYMatch) {
        const monNum = MONTH_NAME_MAP[monYMatch[1].toLowerCase()];
        const rawYr = Number(monYMatch[2]);
        const yr = monYMatch[2].length === 2 ? 2000 + rawYr : rawYr;
        if (monNum) {
          utcDate = lastDayOfMonthUtc(yr, monNum);
        }
      }
    }
  }

  if (!utcDate || isNaN(utcDate.getTime())) {
    return invalidResult;
  }

  const refMidnightUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const daysRemaining = Math.ceil((utcDate.getTime() - refMidnightUtc) / 86400000);

  return {
    isoDate: formatUtcIso(utcDate),
    isValid: true,
    daysRemaining,
    isExpired: daysRemaining <= 0,
    isNearExpiry: daysRemaining > 0 && daysRemaining <= 180,
  };
};

export const normalizeDrugType = (rawValue) => {
  const token = String(rawValue || '').toLowerCase().trim();
  if (
    token.includes('narcotic') ||
    token.includes('controlled') ||
    token.includes('form 6') ||
    token.includes('form 7') ||
    token.includes('form6') ||
    token.includes('form7')
  ) {
    return 'Narcotic';
  }
  if (
    token.includes('rx') ||
    token.includes('schedule') ||
    token.includes('prescription') ||
    token.includes('sched')
  ) {
    return 'Schedule H Rx';
  }
  return 'OTC';
};

/**
 * Matches an imported row against the existing medicine catalog and computes Old -> New price diffs.
 */
export const matchCatalogMedicine = (row, existingMedicines = []) => {
  if (row.forceNew) {
    return {
      matchType: 'NEW',
      matchedMedicine: null,
      oldCost: 0,
      oldMrp: 0,
      costDiff: 0,
      mrpDiff: 0,
      priceChanged: false,
    };
  }

  const cleanCode = String(row.itemCode || '').trim();
  const normName = normalizeMedicineKey(row.medicineName);

  let matched = null;
  if (cleanCode) {
    matched = existingMedicines.find(
      (m) => m.itemCode && String(m.itemCode).trim().toLowerCase() === cleanCode.toLowerCase()
    );
  }
  if (!matched && normName) {
    matched = existingMedicines.find(
      (m) =>
        normalizeMedicineKey(m.name) === normName ||
        normalizeMedicineKey(m.brandName) === normName
    );
  }

  if (!matched) {
    return {
      matchType: 'NEW',
      matchedMedicine: null,
      oldCost: 0,
      oldMrp: 0,
      costDiff: 0,
      mrpDiff: 0,
      priceChanged: false,
    };
  }

  const oldCost = roundMoney(
    matched.purchaseCost ?? matched.purchasePriceBox ?? matched.boxCost ?? 0
  );
  const oldMrp = roundMoney(
    matched.boxSellingPrice ?? matched.boxPrice ?? matched.price ?? oldCost
  );
  const newCost = toFiniteNumber(row.boxCost, 0);
  const newMrp = toFiniteNumber(row.boxMrp, 0);

  const costDiff = newCost > 0 ? safeSub(newCost, oldCost) : 0;
  const mrpDiff = newMrp > 0 ? safeSub(newMrp, oldMrp) : 0;
  const priceChanged =
    (newCost > 0 && Math.abs(costDiff) >= 0.01) ||
    (newMrp > 0 && Math.abs(mrpDiff) >= 0.01);

  return {
    matchType: 'EXISTING',
    matchedMedicine: matched,
    oldCost,
    oldMrp,
    costDiff,
    mrpDiff,
    priceChanged,
  };
};

/**
 * Validates one normalized import row into ERROR (blocking), WARNING (non-blocking), or VALID.
 */
export const validateImportRow = (row, referenceDate = new Date()) => {
  const errors = [];
  const warnings = [];
  const dateInfo = normalizeExcelDate(row.expiryDate, referenceDate);

  if (!String(row.medicineName || '').trim()) {
    errors.push('Medicine name is required');
  }

  const qty = parseOptionalNumber(row.inwardBoxes);
  if (qty === null || qty <= 0) {
    errors.push('Box Qty must be > 0');
  }

  const cost = parseOptionalNumber(row.boxCost);
  if (cost === null || cost <= 0) {
    errors.push('Cost Price must be > 0');
  }

  if (!dateInfo.isValid) {
    errors.push('Invalid or missing expiry date');
  } else if (dateInfo.isExpired) {
    errors.push(`Batch already expired (${dateInfo.isoDate})`);
  }

  if (dateInfo.isValid && dateInfo.isNearExpiry) {
    warnings.push(`Near expiry (${dateInfo.daysRemaining}d left)`);
  }

  const mrp = parseOptionalNumber(row.boxMrp);
  if (mrp === null || mrp <= 0) {
    warnings.push('Retail MRP missing (will default to Cost Price)');
  } else if (cost !== null && cost > 0 && cost > mrp) {
    warnings.push('Cost Price exceeds Retail MRP (negative margin)');
  }

  if (!String(row.batchNo || '').trim()) {
    warnings.push('Batch # missing (auto-lot will be generated)');
  }
  if (!String(row.rackLocation || '').trim()) {
    warnings.push('Physical shelf not specified');
  }

  const status = errors.length > 0 ? 'ERROR' : warnings.length > 0 ? 'WARNING' : 'VALID';
  return { status, errors, warnings, dateInfo };
};

export const revalidateImportRow = (
  row,
  existingMedicines = [],
  referenceDate = new Date()
) => {
  const validation = validateImportRow(row, referenceDate);
  const match = matchCatalogMedicine(row, existingMedicines);
  return {
    ...row,
    match,
    validation,
  };
};

/**
 * Transforms raw spreadsheet objects into validated interactive rows for the Tally UI.
 */
export const buildImportRows = (
  rawRows = [],
  columnMapping = {},
  existingMedicines = [],
  referenceDate = new Date()
) => {
  const rows = [];

  for (let i = 0; i < rawRows.length; i++) {
    const raw = rawRows[i] || {};
    const getCell = (fieldKey) => {
      const colName = columnMapping[fieldKey];
      return colName && Object.prototype.hasOwnProperty.call(raw, colName) ? raw[colName] : '';
    };

    const medicineName = String(getCell('medicineName') || '').trim();
    const itemCode = String(getCell('itemCode') || '').trim();
    const formula = String(getCell('formula') || '').trim();
    const batchNo = String(getCell('batchNo') || '').trim();
    const rawExp = getCell('expiryDate');
    const dateInfo = normalizeExcelDate(rawExp, referenceDate);
    const expiryDate = dateInfo.isValid ? dateInfo.isoDate : String(rawExp || '').trim();

    const parsedBoxes = parseOptionalNumber(getCell('inwardBoxes'));
    const parsedCost = parseOptionalNumber(getCell('boxCost'));
    const parsedMrp = parseOptionalNumber(getCell('boxMrp'));
    const parsedStrips = parseOptionalNumber(getCell('stripsPerBox'));
    const parsedTabs = parseOptionalNumber(getCell('tabletsPerStrip'));

    const row = {
      rowId: `ROW-${i + 1}`,
      rowIndex: i + 1,
      forceNew: false,
      itemCode,
      medicineName,
      formula,
      batchNo,
      expiryDate,
      drugType: normalizeDrugType(getCell('drugType')),
      category: String(getCell('category') || '').trim() || 'Tablets',
      rackLocation: String(getCell('rackLocation') || '').trim(),
      inwardBoxes: parsedBoxes !== null ? parsedBoxes : 0,
      boxCost: parsedCost !== null ? roundMoney(parsedCost) : 0,
      boxMrp: parsedMrp !== null ? roundMoney(parsedMrp) : 0,
      stripsPerBox: parsedStrips !== null && parsedStrips > 0 ? Math.floor(parsedStrips) : 10,
      tabletsPerStrip: parsedTabs !== null && parsedTabs > 0 ? Math.floor(parsedTabs) : 10,
      manufacturer: String(getCell('manufacturer') || '').trim(),
    };

    const validatedRow = revalidateImportRow(row, existingMedicines, referenceDate);
    validatedRow.selected = validatedRow.validation.status !== 'ERROR';
    rows.push(validatedRow);
  }

  return rows;
};

/**
 * Checks whether a Vendor Invoice # already exists on any prior Purchase Order.
 */
export const checkDuplicateSupplierInvoice = (invoiceNo, purchaseOrders = []) => {
  const clean = String(invoiceNo || '').trim().toLowerCase();
  if (!clean) {
    return { isDuplicate: false, existingPO: null };
  }

  const existingPO = purchaseOrders.find((po) => {
    const inv = String(po.invoiceNo || '').trim().toLowerCase();
    const challan = String(po.challanNo || '').trim().toLowerCase();
    const poNum = String(po.poNumber || '').trim().toLowerCase();
    return inv === clean || challan === clean || poNum === clean;
  });

  return {
    isDuplicate: Boolean(existingPO),
    existingPO: existingPO || null,
  };
};

/**
 * Computes exact integer-paisa summary metrics and optional Paper Invoice Total variance.
 */
export const computeImportTally = (
  rows = [],
  taxConfig = {},
  paperInvoiceTotal = null
) => {
  const salesTaxRate = Math.max(0, toFiniteNumber(taxConfig.salesTaxRate, 0));
  const advTaxRate = Math.max(0, toFiniteNumber(taxConfig.advTaxRate, 0));
  const customTaxRate = Math.max(0, toFiniteNumber(taxConfig.customTaxRate, 0));

  let selectedCount = 0;
  let newItemsCount = 0;
  let restockCount = 0;
  let errorCount = 0;
  let selectedErrorCount = 0;
  let warningCount = 0;
  let totalBoxes = 0;
  let grossCostPaisa = 0;
  let retailValuePaisa = 0;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const status = r.validation?.status || 'VALID';
    if (status === 'ERROR') errorCount++;
    if (status === 'WARNING') warningCount++;

    if (!r.selected) continue;
    selectedCount++;
    if (status === 'ERROR') selectedErrorCount++;
    if (r.match?.matchType === 'EXISTING') restockCount++;
    else newItemsCount++;

    const qty = Math.max(0, toFiniteNumber(r.inwardBoxes, 0));
    const cost = Math.max(0, toFiniteNumber(r.boxCost, 0));
    const effectiveMrp = toFiniteNumber(r.boxMrp, 0) > 0 ? toFiniteNumber(r.boxMrp, 0) : cost;

    totalBoxes += qty;
    grossCostPaisa += toPaisa(roundMoney(qty * cost));
    retailValuePaisa += toPaisa(roundMoney(qty * effectiveMrp));
  }

  const grossCost = fromPaisa(grossCostPaisa);
  const totalRetailValue = fromPaisa(retailValuePaisa);
  const salesTaxAmount = roundMoney((grossCost * salesTaxRate) / 100);
  const advTaxAmount = roundMoney((grossCost * advTaxRate) / 100);
  const customTaxAmount = roundMoney((grossCost * customTaxRate) / 100);
  const grandTotal = safeAdd(grossCost, salesTaxAmount, advTaxAmount, customTaxAmount);
  const { marginPercent: estMarginPercent } = calcProfitMargin(totalRetailValue, grossCost);

  const parsedPaper = parseOptionalNumber(paperInvoiceTotal);
  const hasPaperTotal = parsedPaper !== null && parsedPaper >= 0;
  const paperTotal = hasPaperTotal ? roundMoney(parsedPaper) : null;
  const tallyVariance = hasPaperTotal ? safeSub(grandTotal, paperTotal) : null;
  const isTallyBalanced = hasPaperTotal ? Math.abs(tallyVariance) < 0.01 : false;

  return {
    totalRows: rows.length,
    selectedCount,
    newItemsCount,
    restockCount,
    errorCount,
    selectedErrorCount,
    warningCount,
    totalBoxes,
    grossCost,
    salesTaxRate,
    salesTaxAmount,
    advTaxRate,
    advTaxAmount,
    customTaxRate,
    customTaxAmount,
    grandTotal,
    totalRetailValue,
    estMarginPercent,
    hasPaperTotal,
    paperTotal,
    tallyVariance,
    isTallyBalanced,
  };
};

const isExpiryOver6MonthsFromRef = (expiryStr, referenceDate = new Date()) => {
  const parsed = normalizeExcelDate(expiryStr, referenceDate);
  if (!parsed.isValid) return false;
  return parsed.daysRemaining > 180;
};

/**
 * Pure, atomic single-pass state builder for inwardPOStock.
 * Fixes the synchronous ID-collision bug on 50-1,000+ item bulk imports and cleanly
 * accumulates multiple batches of the same medicine within a single invoice.
 */
export const applyBulkInwardToState = (
  existingMedicines = [],
  existingBatches = [],
  poRecord = {},
  { isRetail = true, referenceDate = new Date() } = {}
) => {
  const inwardItems = Array.isArray(poRecord.items) ? poRecord.items : [];
  const nextMedicines = existingMedicines.map((m) => ({ ...m }));
  const nextBatches = existingBatches.map((b) => ({ ...b }));
  const newVendorReturns = [];

  const byId = new Map();
  const byCode = new Map();
  const byName = new Map();
  const usedItemCodes = new Set();
  let maxNumericCode = 1000;

  for (let i = 0; i < nextMedicines.length; i++) {
    const med = nextMedicines[i];
    if (med.id) byId.set(med.id, i);
    if (med.itemCode) {
      const codeStr = String(med.itemCode).trim();
      usedItemCodes.add(codeStr);
      byCode.set(codeStr.toLowerCase(), i);
      const numCode = Number(codeStr);
      if (Number.isInteger(numCode) && numCode > maxNumericCode && numCode < 99999) {
        maxNumericCode = numCode;
      }
    }
    const nameKey = normalizeMedicineKey(med.name || med.brandName);
    if (nameKey && !byName.has(nameKey)) {
      byName.set(nameKey, i);
    }
  }

  let nextAutoCode = maxNumericCode + 1;
  const allocateItemCode = () => {
    while (usedItemCodes.has(String(nextAutoCode))) {
      nextAutoCode++;
    }
    const code = String(nextAutoCode);
    usedItemCodes.add(code);
    nextAutoCode++;
    return code;
  };

  const baseTs = Date.now();
  const batchPriceUpdates = new Map();
  const newlyCreatedBatches = [];
  let createdCount = 0;
  let restockedCount = 0;
  let totalBoxes = 0;
  let totalInwardCostPaisa = 0;

  for (let idx = 0; idx < inwardItems.length; idx++) {
    const item = inwardItems[idx] || {};
    const seq = idx + 1;

    const rawCost =
      item.purchaseCost !== undefined
        ? item.purchaseCost
        : item.boxCost !== undefined
        ? item.boxCost
        : item.purchasePriceBox ?? 0;
    const boxCost = Math.max(0, roundMoney(rawCost));

    const rawMrp = item.boxMrp || item.boxSellingPrice || (isRetail ? item.boxPrice : 0);
    const boxMrp = toFiniteNumber(rawMrp, 0) > 0 ? roundMoney(rawMrp) : boxCost;

    const boxesCount = Math.max(0, toFiniteNumber(item.inwardBoxes ?? item.quantity ?? 1, 1));
    const stripsPerBox = Math.max(1, Math.floor(toFiniteNumber(item.stripsPerBox, 10)));
    const tabletsPerStrip = Math.max(1, Math.floor(toFiniteNumber(item.tabletsPerStrip, 10)));
    const pricing = calcUnitPrices(boxMrp, stripsPerBox, tabletsPerStrip);
    const totalTabs = boxesCount * pricing.tabletsPerBox;

    totalBoxes += boxesCount;
    totalInwardCostPaisa += toPaisa(roundMoney(boxCost * boxesCount));

    const cleanTradeName = String(item.tradeName || item.medicineName || item.name || 'New Medicine').trim();
    const cleanFormula = String(item.genericFormula || item.formula || '').trim();
    const cleanShelf = String(item.shelfLocation || item.rackLocation || '').trim();
    const cleanCode = String(item.itemCode || '').trim();
    const cleanBatch = String(item.batchNo || item.batchNumber || '').trim() || `B-${String(baseTs).slice(-4)}-${seq}`;
    const cleanCategory = String(item.category || '').trim() || 'Tablets';
    const cleanManufacturer = String(item.manufacturer || '').trim();

    const parsedDate = normalizeExcelDate(item.expiryDate, referenceDate);
    const cleanExpiry = parsedDate.isValid ? parsedDate.isoDate : String(item.expiryDate || '2028-12-31').trim();
    const isShortExpiry = !isRetail && cleanExpiry && !isExpiryOver6MonthsFromRef(cleanExpiry, referenceDate);

    // Resolve drug classification flags if supplied
    let drugType = item.drugType ? normalizeDrugType(item.drugType) : null;
    if (item.controlledType === 'Narcotic') drugType = 'Narcotic';
    else if (!drugType && item.requiresPrescription) drugType = 'Schedule H Rx';

    let targetIndex = -1;
    if (!item.forceNew) {
      if (item.medicineId && byId.has(item.medicineId)) {
        targetIndex = byId.get(item.medicineId);
      } else if (cleanCode && byCode.has(cleanCode.toLowerCase())) {
        targetIndex = byCode.get(cleanCode.toLowerCase());
      } else {
        const nameKey = normalizeMedicineKey(cleanTradeName);
        if (nameKey && byName.has(nameKey)) {
          targetIndex = byName.get(nameKey);
        }
      }
    }

    let matchedMedId = null;

    if (targetIndex >= 0) {
      restockedCount++;
      const existing = nextMedicines[targetIndex];
      matchedMedId = existing.id;

      const updatedMed = {
        ...existing,
        itemCode: cleanCode || existing.itemCode,
        batchNo: cleanBatch || existing.batchNo,
        batchNumber: cleanBatch || existing.batchNumber,
        formula: cleanFormula || existing.formula || existing.genericFormula,
        genericFormula: cleanFormula || existing.genericFormula || existing.formula,
        category: cleanCategory || existing.category || 'Tablets',
        manufacturer: cleanManufacturer || existing.manufacturer || '',
        boxSellingPrice: boxMrp,
        boxPrice: boxMrp,
        purchaseCost: boxCost,
        purchasePriceBox: boxCost,
        costPrice: boxCost,
        boxCost: boxCost,
        pricePerTablet: pricing.tabletPrice,
        stripPrice: pricing.stripPrice,
        boxStock: isShortExpiry
          ? toFiniteNumber(existing.boxStock, 0)
          : toFiniteNumber(existing.boxStock, 0) + boxesCount,
        expiryDate: cleanExpiry || existing.expiryDate || '2028-12-31',
        rackLocation: cleanShelf || existing.rackLocation || '',
      };

      if (drugType === 'Narcotic') {
        updatedMed.controlledType = 'Narcotic';
        updatedMed.requiresPrescription = true;
      } else if (drugType === 'Schedule H Rx') {
        updatedMed.controlledType = 'None';
        updatedMed.requiresPrescription = true;
      } else if (drugType === 'OTC') {
        updatedMed.controlledType = 'None';
        updatedMed.requiresPrescription = false;
      }

      nextMedicines[targetIndex] = updatedMed;
      if (cleanCode) {
        usedItemCodes.add(cleanCode);
        byCode.set(cleanCode.toLowerCase(), targetIndex);
      }
    } else {
      createdCount++;
      const newMedId = `MED-${baseTs}-${seq}`;
      matchedMedId = newMedId;
      const assignedCode = cleanCode || allocateItemCode();
      const resolvedDrugType = drugType || 'OTC';

      const newMed = {
        id: newMedId,
        itemCode: assignedCode,
        name: cleanTradeName,
        brandName: cleanTradeName,
        batchNo: cleanBatch,
        batchNumber: cleanBatch,
        formula: cleanFormula || 'Standard Formula',
        genericFormula: cleanFormula || 'Standard Formula',
        category: cleanCategory,
        manufacturer: cleanManufacturer || poRecord.supplierName || '',
        boxSellingPrice: boxMrp,
        boxPrice: boxMrp,
        purchaseCost: boxCost,
        purchasePriceBox: boxCost,
        costPrice: boxCost,
        boxCost: boxCost,
        pricePerTablet: pricing.tabletPrice,
        stripPrice: pricing.stripPrice,
        boxStock: isShortExpiry ? 0 : boxesCount,
        stripsPerBox,
        tabletsPerStrip,
        tabletsPerBox: pricing.tabletsPerBox,
        expiryDate: cleanExpiry,
        rackLocation: cleanShelf,
        requiresPrescription: resolvedDrugType === 'Schedule H Rx' || resolvedDrugType === 'Narcotic',
        controlledType: resolvedDrugType === 'Narcotic' ? 'Narcotic' : 'None',
      };

      const newIndex = nextMedicines.length;
      nextMedicines.push(newMed);
      byId.set(newMedId, newIndex);
      byCode.set(assignedCode.toLowerCase(), newIndex);
      const nameKey = normalizeMedicineKey(cleanTradeName);
      if (nameKey) byName.set(nameKey, newIndex);
    }

    batchPriceUpdates.set(matchedMedId, {
      boxPrice: boxMrp,
      boxSellingPrice: boxMrp,
      purchasePriceBox: boxCost,
      purchaseRate: boxCost,
      purchaseCost: boxCost,
      pricePerTablet: pricing.tabletPrice,
      tradeNameKey: normalizeMedicineKey(cleanTradeName),
    });

    const newBatch = {
      id: `BATCH-${baseTs}-${seq}`,
      batchNo: cleanBatch,
      batchNumber: cleanBatch,
      medicineId: matchedMedId,
      distributorName: poRecord.supplierName || poRecord.distributor || 'Pharma Distributor',
      expiryDate: cleanExpiry,
      totalTabletsAvailable: isShortExpiry ? 0 : totalTabs,
      boxStock: boxesCount,
      boxPrice: boxMrp,
      boxSellingPrice: boxMrp,
      purchasePriceBox: boxCost,
      purchaseRate: boxCost,
      purchaseCost: boxCost,
      pricePerTablet: pricing.tabletPrice,
      status: isShortExpiry ? 'Quarantined RTV' : 'Active Stock',
      rackLocation: cleanShelf,
    };

    newlyCreatedBatches.unshift(newBatch);

    if (isShortExpiry) {
      newVendorReturns.push({
        id: `RTV-${baseTs}-${seq}`,
        batchNumber: cleanBatch,
        brandName: cleanTradeName,
        supplierName: poRecord.supplierName || 'Pharma Distributor',
        expiryDate: cleanExpiry || 'N/A',
        tabletsReturned: totalTabs,
        claimAmount: Math.round(boxCost * boxesCount),
        status: 'Pending Reimbursement',
        returnDate: referenceDate.toISOString().split('T')[0],
        loggedBy: 'Wholesale Policy (<6m Expiry)',
        reimbursementLog: [],
      });
    }
  }

  // Synchronize existing batches once cleanly
  for (let bIdx = 0; bIdx < nextBatches.length; bIdx++) {
    const b = nextBatches[bIdx];
    const directSync = batchPriceUpdates.get(b.medicineId);
    let sync = directSync;
    if (!sync && b.medicineId) {
      const normBatchMed = normalizeMedicineKey(b.medicineId);
      for (const candidate of batchPriceUpdates.values()) {
        if (candidate.tradeNameKey && candidate.tradeNameKey === normBatchMed) {
          sync = candidate;
          break;
        }
      }
    }
    if (sync) {
      nextBatches[bIdx] = {
        ...b,
        boxPrice: sync.boxPrice,
        boxSellingPrice: sync.boxSellingPrice,
        purchasePriceBox: sync.purchasePriceBox,
        purchaseRate: sync.purchaseRate,
        purchaseCost: sync.purchaseCost,
        pricePerTablet: sync.pricePerTablet,
      };
    }
  }

  return {
    nextMedicines,
    nextBatches: [...newlyCreatedBatches, ...nextBatches],
    newVendorReturns,
    summary: {
      totalItems: inwardItems.length,
      createdCount,
      restockedCount,
      totalBoxes,
      totalInwardCost: fromPaisa(totalInwardCostPaisa),
    },
  };
};

/**
 * Lazy-loads SheetJS (xlsx) and parses .xlsx, .xls, or .csv File into normalized row objects.
 */
export const parseSpreadsheetFile = async (file) => {
  if (!file) throw new Error('No file selected.');
  const fileName = file.name || 'upload.xlsx';
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error('Unsupported file format. Please upload .xlsx, .xls, or .csv.');
  }

  const XLSXModule = await import('xlsx');
  const XLSX = XLSXModule.default || XLSXModule;

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('Workbook contains no sheets.');
  }

  let selectedSheetName = workbook.SheetNames[0];
  let matrix = [];

  for (const sheetName of workbook.SheetNames) {
    const candidate = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
      header: 1,
      defval: '',
    });
    if (Array.isArray(candidate) && candidate.some((row) => Array.isArray(row) && row.some((c) => String(c).trim() !== ''))) {
      selectedSheetName = sheetName;
      matrix = candidate;
      break;
    }
  }

  // Locate the first non-empty row as header
  const headerRowIdx = matrix.findIndex(
    (row) => Array.isArray(row) && row.some((c) => String(c).trim() !== '')
  );
  if (headerRowIdx < 0) {
    throw new Error('The uploaded spreadsheet is empty.');
  }

  const rawHeaderCells = matrix[headerRowIdx];
  const headers = [];
  const usedCols = new Set();

  for (let c = 0; c < rawHeaderCells.length; c++) {
    let label = String(rawHeaderCells[c] || '').trim();
    if (!label) {
      // Only include unnamed column if any body row has data in it
      const hasColData = matrix
        .slice(headerRowIdx + 1)
        .some((r) => Array.isArray(r) && String(r[c] ?? '').trim() !== '');
      if (!hasColData) continue;
      label = `Column ${c + 1}`;
    }
    let uniqueLabel = label;
    let suffix = 2;
    while (usedCols.has(uniqueLabel)) {
      uniqueLabel = `${label} (${suffix++})`;
    }
    usedCols.add(uniqueLabel);
    headers.push({ index: c, name: uniqueLabel });
  }

  const rawRows = [];
  for (let rIdx = headerRowIdx + 1; rIdx < matrix.length; rIdx++) {
    const rowArr = matrix[rIdx];
    if (!Array.isArray(rowArr)) continue;
    const isEmpty = rowArr.every((cell) => String(cell ?? '').trim() === '');
    if (isEmpty) continue;

    const obj = {};
    for (const h of headers) {
      obj[h.name] = rowArr[h.index] !== undefined ? rowArr[h.index] : '';
    }
    rawRows.push(obj);
  }

  if (rawRows.length === 0) {
    throw new Error('Header row found, but the spreadsheet contains no item rows.');
  }

  return {
    fileName,
    sheetName: selectedSheetName,
    headers: headers.map((h) => h.name),
    rawRows,
  };
};

/**
 * Generates and downloads a formatted Retail_Stock_Import_Template.xlsx file using lazy-loaded SheetJS.
 */
export const downloadStockImportTemplate = async () => {
  const XLSXModule = await import('xlsx');
  const XLSX = XLSXModule.default || XLSXModule;

  const templateHeaders = [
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
    'Strips / Box',
    'Tablets / Strip',
    'Manufacturer',
  ];

  const sampleRows = [
    ['1001', 'Panadol 500mg', 'Paracetamol 500mg', 'B26-P500', '2028-10-31', 'OTC', 'Tablets', 'Shelf A-1', 10, 480, 600, 20, 10, 'GSK Pakistan'],
    ['', 'Brufen 400mg', 'Ibuprofen 400mg', 'B26-BR40', '2028-08-31', 'OTC', 'Tablets', 'Shelf B-2', 8, 320, 410, 10, 10, 'Abbott Laboratories'],
    ['', 'Alp 0.5mg', 'Alprazolam 0.5mg', 'B26-AL05', '2027-12-31', 'Narcotic', 'Tablets', 'Locked Vault C-1', 5, 290, 380, 3, 10, 'Pfizer Pakistan'],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet([templateHeaders, ...sampleRows]);
  worksheet['!cols'] = [
    { wch: 11 },
    { wch: 24 },
    { wch: 24 },
    { wch: 15 },
    { wch: 14 },
    { wch: 15 },
    { wch: 13 },
    { wch: 16 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 13 },
    { wch: 15 },
    { wch: 22 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Stock Import Template');
  XLSX.writeFile(workbook, 'Retail_Stock_Import_Template.xlsx');
};
