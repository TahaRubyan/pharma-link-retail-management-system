/**
 * Precision Financial Arithmetic Engine for Retail Medical Store POS
 * Uses integer-paisa (x100) scaling and finite-number guards to prevent
 * IEEE-754 binary floating-point drift across high-volume POS, Inventory,
 * Khata Debt, Purchase Order, and Daily Shift Closing calculations.
 */

export const toFiniteNumber = (value, fallback = 0) => {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

export const roundMoney = (value) => {
  const num = toFiniteNumber(value, 0);
  const rounded = Math.round((num + (num >= 0 ? Number.EPSILON : -Number.EPSILON)) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
};

export const toPaisa = (amount) => {
  const num = toFiniteNumber(amount, 0);
  return Math.round((num + (num >= 0 ? Number.EPSILON : -Number.EPSILON)) * 100);
};

export const fromPaisa = (paisa) => {
  const p = toFiniteNumber(paisa, 0);
  const val = Math.round(p) / 100;
  return Object.is(val, -0) ? 0 : val;
};

export const safeAdd = (...values) => {
  let totalPaisa = 0;
  for (let i = 0; i < values.length; i++) {
    totalPaisa += toPaisa(values[i]);
  }
  return fromPaisa(totalPaisa);
};

export const safeSub = (a, b) => {
  return fromPaisa(toPaisa(a) - toPaisa(b));
};

export const safeMul = (a, b) => {
  return roundMoney(toFiniteNumber(a, 0) * toFiniteNumber(b, 0));
};

export const safeDiv = (numerator, denominator, fallback = 0) => {
  const num = toFiniteNumber(numerator, 0);
  const den = toFiniteNumber(denominator, 0);
  if (den === 0) return fallback;
  return roundMoney(num / den);
};

/**
 * Derive box, strip, and loose tablet unit prices with zero-division protection.
 */
export const calcUnitPrices = (boxSellingPrice, stripsPerBox = 1, tabletsPerStrip = 1) => {
  const boxPrice = Math.max(0, roundMoney(boxSellingPrice));
  const strips = Math.max(1, Math.floor(toFiniteNumber(stripsPerBox, 1)));
  const tabsPerStrip = Math.max(1, Math.floor(toFiniteNumber(tabletsPerStrip, 1)));
  const tabletsPerBox = strips * tabsPerStrip;

  return {
    boxPrice,
    stripPrice: safeDiv(boxPrice, strips, 0),
    tabletPrice: safeDiv(boxPrice, tabletsPerBox, 0),
    tabletsPerBox,
  };
};

/**
 * Compute exact line item gross, discount, taxable base, sales tax, advance tax, and net total.
 */
export const calcLineItemTotals = ({
  qty = 1,
  rate = 0,
  discountPercent = 0,
  saleTaxPercent = 0,
  advTaxPercent = 0,
}) => {
  const safeQty = Math.max(0, toFiniteNumber(qty, 0));
  const safeRate = Math.max(0, toFiniteNumber(rate, 0));
  const safeDiscPct = Math.min(100, Math.max(0, toFiniteNumber(discountPercent, 0)));
  const safeStPct = Math.max(0, toFiniteNumber(saleTaxPercent, 0));
  const safeAdvPct = Math.max(0, toFiniteNumber(advTaxPercent, 0));

  const gross = roundMoney(safeQty * safeRate);
  const discount = roundMoney((gross * safeDiscPct) / 100);
  const taxable = Math.max(0, safeSub(gross, discount));
  const salesTax = roundMoney((taxable * safeStPct) / 100);
  const advTax = roundMoney((taxable * safeAdvPct) / 100);
  const netTotal = safeAdd(taxable, salesTax, advTax);

  return {
    gross,
    discount,
    taxable,
    salesTax,
    advTax,
    netTotal,
  };
};

/**
 * Aggregate an entire POS cart using integer-paisa accumulation to prevent cumulative rounding drift.
 */
export const calcCartTotals = (
  items = [],
  { discountType = 'percentage', discountValue = 0, cashTendered = 0 } = {}
) => {
  let grossPaisa = 0;
  let lineDiscountPaisa = 0;
  let salesTaxPaisa = 0;
  let advTaxPaisa = 0;
  let lineNetPaisa = 0;

  for (let i = 0; i < items.length; i++) {
    const line = calcLineItemTotals({
      qty: items[i].qty ?? items[i].quantity ?? 1,
      rate: items[i].rate ?? items[i].unitPrice ?? items[i].price ?? items[i].boxPrice ?? 0,
      discountPercent: items[i].discountPercent ?? 0,
      saleTaxPercent: items[i].saleTaxPercent ?? items[i].salesTaxRate ?? 0,
      advTaxPercent: items[i].advTaxPercent ?? items[i].advTaxRate ?? 0,
    });
    grossPaisa += toPaisa(line.gross);
    lineDiscountPaisa += toPaisa(line.discount);
    salesTaxPaisa += toPaisa(line.salesTax);
    advTaxPaisa += toPaisa(line.advTax);
    lineNetPaisa += toPaisa(line.netTotal);
  }

  const subtotalBeforeBillDisc = fromPaisa(lineNetPaisa);
  const safeDiscVal = Math.max(0, toFiniteNumber(discountValue, 0));
  const billDiscount =
    discountType === 'percentage'
      ? roundMoney((subtotalBeforeBillDisc * Math.min(100, safeDiscVal)) / 100)
      : Math.min(subtotalBeforeBillDisc, roundMoney(safeDiscVal));

  const grandTotal = Math.max(0, safeSub(subtotalBeforeBillDisc, billDiscount));
  const tendered = Math.max(0, roundMoney(cashTendered));
  const changeDue = tendered > grandTotal ? safeSub(tendered, grandTotal) : 0;

  return {
    grossSubtotal: fromPaisa(grossPaisa),
    lineDiscounts: fromPaisa(lineDiscountPaisa),
    billDiscount,
    totalSalesTax: fromPaisa(salesTaxPaisa),
    totalAdvTax: fromPaisa(advTaxPaisa),
    grandTotal,
    changeDue,
  };
};

/**
 * Compute profit and gross margin percentage safely.
 */
export const calcProfitMargin = (revenue, cost) => {
  const rev = toFiniteNumber(revenue, 0);
  const c = toFiniteNumber(cost, 0);
  const profit = safeSub(rev, c);
  const marginPercent = rev > 0 ? roundMoney((profit / rev) * 100) : 0;
  return { profit, marginPercent };
};

/**
 * Compute Daily Shift Closing cash drawer reconciliation without floating-point drift.
 */
export const calcShiftReconciliation = ({
  openingFloat = 0,
  cashSalesTotal = 0,
  khataCashTotal = 0,
  cashReturnsTotal = 0,
  actualCashCounted = null,
}) => {
  const cashInPaisa = toPaisa(openingFloat) + toPaisa(cashSalesTotal) + toPaisa(khataCashTotal);
  const cashOutPaisa = toPaisa(cashReturnsTotal);
  const expectedCash = fromPaisa(cashInPaisa - cashOutPaisa);

  if (actualCashCounted === null || actualCashCounted === undefined || actualCashCounted === '') {
    return { expectedCash, variance: null, status: 'PENDING' };
  }

  const variance = safeSub(actualCashCounted, expectedCash);
  const status = Math.abs(variance) < 0.01 ? 'BALANCED' : variance < 0 ? 'SHORTAGE' : 'SURPLUS';
  return { expectedCash, variance, status };
};

/**
 * Compute Retail Inward Purchase Order line & grand totals (18% ST + 4% Adv Tax).
 */
export const calcRetailPOTotals = (lines = []) => {
  let grossPaisa = 0;
  let stPaisa = 0;
  let advPaisa = 0;

  for (let i = 0; i < lines.length; i++) {
    const qty = Math.max(0, toFiniteNumber(lines[i].qty, 0));
    const unitCost = Math.max(0, toFiniteNumber(lines[i].unitCost, 0));
    const stRate = Math.max(0, toFiniteNumber(lines[i].salesTaxRate ?? 18, 18));
    const advRate = Math.max(0, toFiniteNumber(lines[i].advTaxRate ?? 4, 4));

    const gross = roundMoney(qty * unitCost);
    const st = roundMoney((gross * stRate) / 100);
    const adv = roundMoney((gross * advRate) / 100);

    grossPaisa += toPaisa(gross);
    stPaisa += toPaisa(st);
    advPaisa += toPaisa(adv);
  }

  const grossCost = fromPaisa(grossPaisa);
  const totalSalesTax = fromPaisa(stPaisa);
  const totalAdvTax = fromPaisa(advPaisa);
  const grandTotal = fromPaisa(grossPaisa + stPaisa + advPaisa);

  return { grossCost, totalSalesTax, totalAdvTax, grandTotal };
};

/**
 * Compute Customer Khata debt balance safely after credit purchase or cash settlement.
 */
export const calcKhataBalance = (previousBalance = 0, creditAdded = 0, paymentReceived = 0) => {
  const prevPaisa = Math.max(0, toPaisa(previousBalance));
  const addPaisa = Math.max(0, toPaisa(creditAdded));
  const payPaisa = Math.max(0, toPaisa(paymentReceived));
  const nextPaisa = Math.max(0, prevPaisa + addPaisa - payPaisa);
  const newBalance = fromPaisa(nextPaisa);
  return {
    newBalance,
    isCleared: nextPaisa === 0,
    overpayment: payPaisa > prevPaisa + addPaisa ? fromPaisa(payPaisa - (prevPaisa + addPaisa)) : 0,
  };
};
