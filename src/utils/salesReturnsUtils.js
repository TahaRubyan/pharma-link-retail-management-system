/**
 * Pure Sales Returns, Unit Conversion & Security Audit Log Utilities
 * Eliminates double-refund exploits, enforces integer-paisa refund accuracy,
 * handles Strip/Box/Tablet restoration math, and provides RFC-4180 CSV exports.
 */

import { roundMoney, toPaisa, fromPaisa, toFiniteNumber } from './arithmetic.js';

/**
 * Converts sold/returned units (Box, Strip, or Tablet) into total tablets
 * and fractional boxes for dual batch+medicine stock adjustment.
 */
export const calculateUnitsToTablets = (
  qty,
  unitType = 'Tablet',
  stripsPerBox = 10,
  tabletsPerStrip = 10,
  tabletsPerBox = 100
) => {
  const safeQty = Math.max(0, toFiniteNumber(qty, 0));
  const strips = Math.max(1, Math.floor(toFiniteNumber(stripsPerBox, 10)));
  const tabsPerStrip = Math.max(1, Math.floor(toFiniteNumber(tabletsPerStrip, 10)));
  const computedBoxTabs = strips * tabsPerStrip;
  const effectiveBoxTabs = Math.max(1, Math.floor(toFiniteNumber(tabletsPerBox, computedBoxTabs)) || computedBoxTabs);

  const normalizedUnit = String(unitType || 'Tablet').trim().toLowerCase();
  let tablets = safeQty;

  if (normalizedUnit === 'box' || normalizedUnit === 'boxes') {
    tablets = Math.round(safeQty * effectiveBoxTabs);
  } else if (normalizedUnit === 'strip' || normalizedUnit === 'strips') {
    tablets = Math.round(safeQty * tabsPerStrip);
  } else {
    tablets = Math.round(safeQty);
  }

  const boxesEquivalent = Math.round((tablets / effectiveBoxTabs) * 1000) / 1000;
  return { tablets, boxesEquivalent, effectiveBoxTabs };
};

/**
 * Computes prior returned quantities per invoice line item so partial returns
 * and full returns can never exceed original sold quantity.
 */
export const getInvoiceReturnSummary = (invoice, allReturns = []) => {
  if (!invoice) {
    return {
      totalSoldUnits: 0,
      totalReturnedUnits: 0,
      totalReturnedAmount: 0,
      returnStatus: 'NONE',
      lineSummaries: [],
    };
  }

  const invNo = String(invoice.invoiceNo || invoice.invoiceNumber || invoice.id || '').trim().toLowerCase();
  const matchingReturns = (allReturns || []).filter(
    (ret) => String(ret.invoiceNo || ret.originalInvoiceNo || '').trim().toLowerCase() === invNo
  );

  const invoiceItems = Array.isArray(invoice.items) ? invoice.items : [];
  let totalSoldUnits = 0;
  let totalReturnedUnits = 0;

  const totalReturnedAmount = fromPaisa(
    matchingReturns.reduce(
      (sum, r) => sum + toPaisa(r.refundAmount ?? r.totalRefund ?? r.amount ?? 0),
      0
    )
  );

  const lineSummaries = invoiceItems.map((item, idx) => {
    const soldQty = Math.max(0, toFiniteNumber(item.qty ?? item.quantity ?? 1, 1));
    totalSoldUnits += soldQty;

    const itemName = String(item.name || item.brandName || '').trim().toLowerCase();
    const itemBatch = String(item.batchNo || item.batchNumber || '').trim().toLowerCase();
    const itemUnit = String(item.unitSelection || item.unitType || 'Tablet').trim().toLowerCase();

    let alreadyReturned = 0;
    for (const ret of matchingReturns) {
      const retItems = Array.isArray(ret.items) ? ret.items : [];
      for (const ri of retItems) {
        if (ri.lineIndex !== undefined && ri.lineIndex !== null) {
          if (Number(ri.lineIndex) === idx) {
            alreadyReturned += Math.max(0, toFiniteNumber(ri.qty ?? ri.quantity ?? 0, 0));
          }
          continue;
        }
        const riName = String(ri.name || ri.brandName || '').trim().toLowerCase();
        const riBatch = String(ri.batchNo || ri.batchNumber || '').trim().toLowerCase();
        const riUnit = String(ri.unitSelection || ri.unitType || 'Tablet').trim().toLowerCase();
        if (riName === itemName && riBatch === itemBatch && riUnit === itemUnit) {
          alreadyReturned += Math.max(0, toFiniteNumber(ri.qty ?? ri.quantity ?? 0, 0));
        }
      }
    }

    const cappedReturned = Math.min(soldQty, alreadyReturned);
    const remainingReturnableQty = Math.max(0, soldQty - cappedReturned);
    totalReturnedUnits += cappedReturned;

    return {
      lineIndex: idx,
      soldQty,
      alreadyReturnedQty: cappedReturned,
      remainingReturnableQty,
    };
  });

  let returnStatus = 'NONE';
  if (totalReturnedUnits > 0) {
    returnStatus = totalReturnedUnits >= totalSoldUnits && totalSoldUnits > 0 ? 'FULL' : 'PARTIAL';
  }

  return {
    totalSoldUnits,
    totalReturnedUnits,
    totalReturnedAmount,
    returnStatus,
    lineSummaries,
    matchingReturnsCount: matchingReturns.length,
  };
};

/**
 * Calculates exact integer-paisa refund and clamped itemsToRestore for a Sales Return.
 */
export const calculateReturnRefund = (invoice, returnedUnitsMap = {}, allReturns = []) => {
  if (!invoice) {
    return { itemsToRestore: [], totalRefund: 0, totalUnitsReturned: 0 };
  }

  const summary = getInvoiceReturnSummary(invoice, allReturns);
  const invoiceItems = Array.isArray(invoice.items) ? invoice.items : [];
  const itemsToRestore = [];
  let refundPaisa = 0;
  let totalUnitsReturned = 0;

  for (let idx = 0; idx < invoiceItems.length; idx++) {
    const item = invoiceItems[idx];
    const lineSummary = summary.lineSummaries[idx] || { remainingReturnableQty: 0 };
    const maxAllowed = lineSummary.remainingReturnableQty;

    const requested = Math.max(0, Math.floor(toFiniteNumber(returnedUnitsMap[idx], 0)));
    const clampedQty = Math.min(maxAllowed, requested);
    if (clampedQty <= 0) continue;

    const unitRate = roundMoney(
      item.unitPrice ?? item.price ?? item.boxPrice ?? (item.netTotal && item.qty ? item.netTotal / item.qty : 0)
    );
    const lineRefund = roundMoney(clampedQty * unitRate);
    refundPaisa += toPaisa(lineRefund);
    totalUnitsReturned += clampedQty;

    itemsToRestore.push({
      ...item,
      lineIndex: idx,
      quantity: clampedQty,
      qty: clampedQty,
      unitRate,
      lineRefund,
      unitSelection: item.unitSelection || item.unitType || 'Tablet',
    });
  }

  return {
    itemsToRestore,
    totalRefund: fromPaisa(refundPaisa),
    totalUnitsReturned,
  };
};

/**
 * Filters inventory/security audit logs by query text, severity type, and date.
 */
export const filterAuditLogs = (logs = [], { query = '', type = 'ALL', date = '' } = {}) => {
  const q = String(query || '').toLowerCase().trim();
  const targetType = String(type || 'ALL').toUpperCase().trim();
  const targetDate = String(date || '').trim();

  return (logs || []).filter((log) => {
    if (targetType !== 'ALL' && String(log.type || 'INFO').toUpperCase() !== targetType) {
      return false;
    }
    if (targetDate && !String(log.timestamp || '').startsWith(targetDate)) {
      return false;
    }
    if (q) {
      return (
        String(log.actionTitle || '').toLowerCase().includes(q) ||
        String(log.itemBrandName || '').toLowerCase().includes(q) ||
        String(log.details || '').toLowerCase().includes(q) ||
        String(log.performedBy || '').toLowerCase().includes(q) ||
        String(log.id || '').toLowerCase().includes(q)
      );
    }
    return true;
  });
};

const escapeCsvField = (value) => {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Serializes audit logs into an RFC-4180 compliant CSV string.
 */
export const exportAuditLogsToCsv = (logs = []) => {
  const headers = ['Log ID', 'Timestamp', 'Severity', 'Action', 'Target Record', 'Details', 'Performed By'];
  const lines = [headers.map(escapeCsvField).join(',')];

  for (const log of logs) {
    lines.push(
      [
        log.id || '',
        log.timestamp || '',
        log.type || 'INFO',
        log.actionTitle || '',
        log.itemBrandName || '',
        log.details || '',
        log.performedBy || 'System',
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }

  return lines.join('\n');
};
