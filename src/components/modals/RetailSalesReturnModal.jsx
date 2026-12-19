import React, { useState, useEffect, useMemo } from 'react';
import { X, RotateCcw, Search, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useSales } from '../../context/SalesContext';
import { useInventory } from '../../context/InventoryContext';
import { useAuth } from '../../context/AuthContext';
import { getInvoiceReturnSummary, calculateReturnRefund } from '../../utils/salesReturnsUtils';

const RETURN_REASONS = [
  'Customer Changed Mind',
  'Wrong Medicine / Strength',
  'Doctor Changed Prescription',
  'Damaged / Unsealed Packaging',
  'Billing Error Correction',
  'Other',
];

export const RetailSalesReturnModal = ({ isOpen, onClose, initialInvoice = null }) => {
  const { invoices = [], returns = [], recordReturn } = useSales();
  const { restoreStock, addAuditLog } = useInventory();
  const { user } = useAuth();

  const [receiptQuery, setReceiptQuery] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [returnedUnits, setReturnedUnits] = useState({});
  const [reason, setReason] = useState(RETURN_REASONS[0]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialInvoice) {
      setSelectedInvoice(initialInvoice);
      setReceiptQuery(initialInvoice.invoiceNo || '');
      const initial = {};
      (initialInvoice.items || []).forEach((_, idx) => {
        initial[idx] = 0;
      });
      setReturnedUnits(initial);
    } else {
      setSelectedInvoice(null);
      setReceiptQuery('');
      setReturnedUnits({});
    }
    setReason(RETURN_REASONS[0]);
  }, [isOpen, initialInvoice]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const returnSummary = useMemo(
    () => getInvoiceReturnSummary(selectedInvoice, returns),
    [selectedInvoice, returns]
  );

  const { itemsToRestore, totalRefund, totalUnitsReturned } = useMemo(
    () => calculateReturnRefund(selectedInvoice, returnedUnits, returns),
    [selectedInvoice, returnedUnits, returns]
  );

  if (!isOpen) return null;

  const handleSearchReceipt = (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const q = receiptQuery.toLowerCase().trim();
    if (!q) return;
    const found = invoices.find((inv) =>
      String(inv.invoiceNo || inv.id || '').toLowerCase().includes(q)
    );
    if (found) {
      setSelectedInvoice(found);
      const initial = {};
      (found.items || []).forEach((_, idx) => {
        initial[idx] = 0;
      });
      setReturnedUnits(initial);
    } else {
      alert('Receipt # not found. Please verify the receipt number.');
    }
  };

  const handleUnitChange = (idx, val, maxRemaining) => {
    const num = Math.min(maxRemaining, Math.max(0, Math.floor(Number(val) || 0)));
    setReturnedUnits((prev) => ({ ...prev, [idx]: num }));
  };

  const handleReturnAllRemaining = () => {
    if (!selectedInvoice) return;
    const next = {};
    (selectedInvoice.items || []).forEach((_, idx) => {
      next[idx] = returnSummary.lineSummaries[idx]?.remainingReturnableQty || 0;
    });
    setReturnedUnits(next);
  };

  const handleProcessReturn = () => {
    if (!selectedInvoice) return;
    if (totalUnitsReturned <= 0 || itemsToRestore.length === 0) {
      alert('Please enter at least 1 returnable unit.');
      return;
    }

    const now = new Date();
    const returnId = `RET-${Date.now().toString().slice(-6)}`;
    const performer = user?.name || user?.username || 'Counter Staff';

    restoreStock(itemsToRestore);

    if (typeof recordReturn === 'function') {
      recordReturn({
        id: returnId,
        invoiceNo: selectedInvoice.invoiceNo || selectedInvoice.id,
        originalInvoiceNo: selectedInvoice.invoiceNo || selectedInvoice.id,
        date: now.toISOString().split('T')[0],
        returnDate: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        customerName: selectedInvoice.customerName || selectedInvoice.patient?.name || 'Walk-in Cash Customer',
        items: itemsToRestore,
        totalUnitsReturned,
        refundAmount: totalRefund,
        totalRefund,
        amount: totalRefund,
        reason,
        processedBy: performer,
      });
    }

    if (typeof addAuditLog === 'function') {
      addAuditLog(
        'Sales Return & Cash Refund',
        `Receipt #${selectedInvoice.invoiceNo || selectedInvoice.id}`,
        `Restocked ${totalUnitsReturned} unit(s) and refunded Rs. ${totalRefund.toFixed(2)} (${reason}). Return ID: ${returnId}.`,
        'WARN',
        performer
      );
    }

    alert(
      `Return ${returnId} processed!\n\n` +
        `• Invoice: #${selectedInvoice.invoiceNo || selectedInvoice.id}\n` +
        `• Units Restocked: ${totalUnitsReturned}\n` +
        `• Cash Refund: Rs. ${totalRefund.toFixed(2)}\n` +
        `• Daily Shift Closing cash drawer totals updated automatically.`
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 font-sans"
    >
      <div className="card relative max-h-[90vh] w-full max-w-[700px] overflow-y-auto rounded-[18px] border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          title="Close (Esc)"
          className="absolute top-5 right-5 cursor-pointer rounded-full bg-slate-50 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <div className="mb-4 border-b border-slate-100 pb-3 pr-8">
          <h3 className="flex items-center gap-1.5 text-[17px] font-extrabold text-red-600">
            <RotateCcw size={18} className="text-red-600" /> Retail Sales Return, Refund &amp; Stock Restock
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Look up any receipt #, verify remaining returnable quantities, restock shelf/batches, and deduct cash refund cleanly
          </p>
        </div>

        {/* RECEIPT SEARCH */}
        <form onSubmit={handleSearchReceipt} className="mb-4 flex gap-2">
          <input
            type="text"
            placeholder="Scan Barcode or Enter Receipt # (e.g. INV-RET-...)..."
            value={receiptQuery}
            onChange={(e) => setReceiptQuery(e.target.value)}
            className="flex-1 rounded-[10px] border border-slate-300 px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600"
            autoFocus={!initialInvoice}
          />
          <button
            type="submit"
            className="btn btn-primary cursor-pointer rounded-[10px] bg-sky-600 text-xs hover:bg-sky-700"
          >
            <Search size={14} /> Lookup Receipt
          </button>
        </form>

        {selectedInvoice && (
          <div>
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-slate-200 bg-slate-50 p-3">
              <div>
                <div className="text-[13px] font-bold text-slate-900">
                  Receipt #{selectedInvoice.invoiceNo || selectedInvoice.id} —{' '}
                  {selectedInvoice.customerName || selectedInvoice.patient?.name || 'Walk-in Customer'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Date: {selectedInvoice.date} {selectedInvoice.time || ''} | Net Bill: Rs.{' '}
                  {Number(selectedInvoice.netTotal || selectedInvoice.subtotal || 0).toFixed(2)}
                  {returnSummary.totalReturnedUnits > 0 && (
                    <span className="ml-2 font-bold text-amber-700">
                      • Already Returned: {returnSummary.totalReturnedUnits} unit(s) (Rs.{' '}
                      {returnSummary.totalReturnedAmount.toFixed(2)})
                    </span>
                  )}
                </div>
              </div>
              {returnSummary.returnStatus !== 'FULL' && (
                <button
                  type="button"
                  onClick={handleReturnAllRemaining}
                  className="cursor-pointer rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 transition-colors hover:bg-red-100"
                >
                  Return All Remaining
                </button>
              )}
            </div>

            {returnSummary.returnStatus === 'FULL' && (
              <div className="mb-3.5 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800">
                <AlertTriangle size={16} className="shrink-0 text-amber-600" />
                All items on this invoice have already been returned in full. Further refunds are blocked.
              </div>
            )}

            <div className="table-container mb-3.5">
              <table className="table text-[11px]">
                <thead>
                  <tr>
                    <th>Item Name</th>
                    <th>Batch #</th>
                    <th className="text-center">Sold</th>
                    <th className="text-center">Remaining</th>
                    <th className="text-right">Unit Rate</th>
                    <th className="w-[100px] text-center">Return Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedInvoice.items || []).map((item, idx) => {
                    const unitRate = Number(
                      item.unitPrice ?? item.price ?? item.boxPrice ?? 0
                    );
                    const lineInfo = returnSummary.lineSummaries[idx] || {
                      soldQty: Number(item.qty || item.quantity || 1),
                      remainingReturnableQty: Number(item.qty || item.quantity || 1),
                    };

                    return (
                      <tr key={idx}>
                        <td className="font-bold text-slate-900">
                          {item.name || item.brandName}
                          <div className="text-[10px] font-normal text-slate-500">
                            {item.unitSelection || item.unitType || 'Tablet'}
                          </div>
                        </td>
                        <td className="font-mono text-slate-700">{item.batchNo || item.batchNumber || '-'}</td>
                        <td className="text-center font-semibold">{lineInfo.soldQty}</td>
                        <td className="text-center">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              lineInfo.remainingReturnableQty > 0
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {lineInfo.remainingReturnableQty}
                          </span>
                        </td>
                        <td className="text-right">Rs. {unitRate.toFixed(2)}</td>
                        <td className="text-center">
                          <input
                            type="number"
                            min="0"
                            max={lineInfo.remainingReturnableQty}
                            disabled={lineInfo.remainingReturnableQty <= 0}
                            value={returnedUnits[idx] || 0}
                            onChange={(e) =>
                              handleUnitChange(idx, e.target.value, lineInfo.remainingReturnableQty)
                            }
                            className="w-[65px] rounded-md border border-slate-300 p-1 text-center text-xs font-bold text-slate-900 outline-none focus:border-red-500 disabled:bg-slate-100 disabled:text-slate-400"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mb-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                  Return Reason *
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-sky-600"
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between rounded-[10px] border border-red-200 bg-red-50 px-4 py-2.5">
                <div>
                  <span className="block text-[10.5px] font-bold uppercase text-red-700">
                    Cash Refund to Customer
                  </span>
                  <span className="text-[10px] text-red-600">{totalUnitsReturned} unit(s) to restock</span>
                </div>
                <span className="text-lg font-black text-red-600">Rs. {totalRefund.toFixed(2)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="btn btn-outline flex-1 cursor-pointer rounded-[10px]"
              >
                Cancel (Esc)
              </button>
              <button
                type="button"
                disabled={totalUnitsReturned <= 0 || returnSummary.returnStatus === 'FULL'}
                onClick={handleProcessReturn}
                className="btn btn-primary flex-[2] cursor-pointer rounded-[10px] bg-red-600 hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <CheckCircle2 size={14} /> Process Cash Refund &amp; Restock
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RetailSalesReturnModal;
