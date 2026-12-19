import React from 'react';
import Modal from '../common/Modal';
import { useCart } from '../../context/CartContext';
import { Receipt, Printer, FileText, User, Calendar, CreditCard, RotateCcw } from 'lucide-react';

export const TransactionDetailModal = ({
  isOpen = false,
  onClose,
  transaction = null,
  onPrintThermal,
  onPrintA4,
  onProcessReturn,
}) => {
  const { setLastCompletedSale, openModal, addToast } = useCart();

  if (!isOpen || !transaction) return null;

  const handlePrintThermal = () => {
    if (typeof onPrintThermal === 'function') {
      onPrintThermal(transaction);
      return;
    }
    if (typeof setLastCompletedSale === 'function') {
      setLastCompletedSale(transaction);
    }
    openModal('thermal');
    if (addToast) addToast('Thermal Print Preview', `Loaded ${transaction.invoiceNo} into 80mm printer spooler`, 'info');
  };

  const handlePrintA4 = () => {
    if (typeof onPrintA4 === 'function') {
      onPrintA4(transaction);
      return;
    }
    if (typeof setLastCompletedSale === 'function') {
      setLastCompletedSale(transaction);
    }
    openModal('a4');
    if (addToast) addToast('A4 Invoice Preview', `Loaded ${transaction.invoiceNo} into A4 printer spooler`, 'info');
  };

  const customerName = transaction.customerName || transaction.patient?.name || 'Walk-in Cash Customer';
  const customerPhone = transaction.customerPhone || transaction.patient?.phone || '-';
  const doctorName = transaction.doctorName && transaction.doctorName !== '-'
    ? transaction.doctorName
    : (transaction.patient?.doctorName || '-');
  const cashierName = transaction.cashierName || transaction.salesPerson || transaction.cashier || 'Counter Staff';

  const subtotal = Number(transaction.subtotal ?? transaction.grossTotal ?? 0);
  const discountAmount = Number(transaction.discount ?? transaction.discountAmount ?? 0);
  const taxTotal = Number(transaction.totalTax ?? transaction.gstTotal ?? 0);
  const netTotal = Number(transaction.netTotal ?? transaction.grandTotal ?? subtotal);
  const tendered = Number(transaction.cashTendered ?? transaction.tendered ?? 0);
  const changeDue = Number(transaction.changeDue ?? transaction.change ?? 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Invoice Breakdown — #${transaction.invoiceNo || transaction.id}`}
      subtitle="Complete itemized receipt, batch traceability, and reprint actions"
      icon={Receipt}
      maxWidth="720px"
    >
      <div className="flex flex-col gap-4">
        {/* Header Metadata Grid */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] sm:grid-cols-2">
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Invoice Number</div>
            <div className="font-mono text-base font-extrabold text-sky-600">
              {transaction.invoiceNo || transaction.id}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Date &amp; Time</div>
            <div className="flex items-center gap-1.5 font-bold text-slate-900">
              <Calendar size={14} className="text-sky-600" />
              {transaction.date} {transaction.time || ''}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Customer / Patient</div>
            <div className="flex items-center gap-1.5 font-bold text-slate-900">
              <User size={14} className="text-slate-500" />
              {customerName} {customerPhone !== '-' && customerPhone ? `(${customerPhone})` : ''}
            </div>
            {doctorName && doctorName !== '-' && (
              <div className="mt-0.5 text-xs text-slate-500">
                Dr: {doctorName}
              </div>
            )}
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Cashier &amp; Payment Mode</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                <CreditCard size={12} className="mr-1" /> {transaction.paymentMode || 'Cash'}
              </span>
              <span className="text-xs font-semibold text-slate-900">
                {cashierName}
              </span>
            </div>
          </div>
        </div>

        {/* Itemized Table */}
        <div>
          <h4 className="mb-2 text-sm font-bold text-slate-900">Itemized Products &amp; Batches</h4>
          <div className="max-h-[250px] w-full overflow-x-auto overflow-y-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">Medicine Name</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">Batch #</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">Exp Date</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">Unit</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Rate</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Qty</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Total (Rs.)</th>
                </tr>
              </thead>
              <tbody>
                {transaction.items && transaction.items.length > 0 ? (
                  transaction.items.map((item, idx) => {
                    const qty = Number(item.qty ?? item.quantity ?? 1);
                    const rate = Number(item.unitPrice ?? item.price ?? item.boxPrice ?? item.mrp ?? 0);
                    const lineTotal = Number(item.netTotal ?? item.total ?? rate * qty);

                    return (
                      <tr key={idx} className="border-b border-slate-200 last:border-b-0">
                        <td className="px-3.5 py-3 font-semibold text-slate-900">
                          {item.name || item.brandName}
                          {(item.requiresPrescription || item.isScheduleH) && (
                            <span className="ml-1.5 inline-flex items-center rounded-full bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-amber-700 border border-amber-200">
                              Rx
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-[11px] text-slate-700">{item.batchNo || item.batchNumber || '-'}</td>
                        <td className="px-3.5 py-3 text-[11px] text-slate-500">{item.expiryDate || '-'}</td>
                        <td className="px-3.5 py-3 text-[11px] text-slate-600">{item.unitSelection || item.unitType || 'Box'}</td>
                        <td className="px-3.5 py-3 text-right text-slate-900">Rs. {rate.toFixed(2)}</td>
                        <td className="px-3.5 py-3 text-center font-bold text-slate-900">{qty}</td>
                        <td className="px-3.5 py-3 text-right font-bold text-slate-900">
                          Rs. {lineTotal.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="7" className="px-4 py-4 text-center text-slate-500">
                      No items found in transaction
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Financial Summary Box */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase text-slate-500">
              Payment &amp; Settlement Info
            </div>
            <div className="flex justify-between py-0.5">
              <span className="text-slate-600">Payment Status:</span>
              <span className="font-bold text-slate-900">{transaction.paymentStatus || 'PAID'}</span>
            </div>
            {transaction.remainingDebt > 0 && (
              <div className="flex justify-between py-0.5 text-red-600 font-bold">
                <span>Remaining Khata Debt:</span>
                <span>Rs. {Number(transaction.remainingDebt).toFixed(2)}</span>
              </div>
            )}
            {taxTotal > 0 && (
              <div className="flex justify-between py-0.5">
                <span className="text-slate-600">Taxes Included:</span>
                <span className="font-semibold">Rs. {taxTotal.toFixed(2)}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Gross Subtotal:</span>
              <span className="font-semibold">Rs. {subtotal.toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-amber-600">
                <span>Discount Allowed:</span>
                <span>- Rs. {discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="mt-1 flex justify-between border-t border-dashed border-slate-300 pt-1.5 text-base font-extrabold text-sky-600">
              <span>NET TOTAL:</span>
              <span>Rs. {netTotal.toFixed(2)}</span>
            </div>
            {tendered > 0 && (
              <div className="mt-0.5 flex justify-between text-[11px] text-slate-500">
                <span>Tendered / Change:</span>
                <span>Rs. {tendered.toFixed(2)} / Rs. {changeDue.toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions / Print & Return Triggers */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
              onClick={handlePrintThermal}
            >
              <Printer size={14} className="text-sky-600" /> Thermal 80mm
            </button>
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
              onClick={handlePrintA4}
            >
              <FileText size={14} className="text-sky-600" /> A4 Invoice
            </button>
            {typeof onProcessReturn === 'function' && (
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition-colors hover:bg-red-100"
                onClick={() => onProcessReturn(transaction)}
              >
                <RotateCcw size={14} /> Process Return
              </button>
            )}
          </div>

          <button
            type="button"
            className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-gray-800"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default TransactionDetailModal;
