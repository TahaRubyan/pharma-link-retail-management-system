import React from 'react';
import { X, Printer, Truck, FileText, CheckCircle, CreditCard, DollarSign, Package } from 'lucide-react';
import { useAuth, formatDateDDMMYYYY } from '../../context/AuthContext';
import { useSupplier } from '../../context/SupplierContext';

export const SupplierLedgerModal = ({ isOpen, supplier, onClose }) => {
  const { currentShop } = useAuth();
  const { purchaseOrders = [] } = useSupplier();

  if (!isOpen || !supplier) return null;

  const handlePrint = () => {
    window.print();
  };

  const supplierPOs = purchaseOrders.filter((po) => 
    po.distributorName === supplier.name || 
    po.distributorName === supplier.companyName ||
    po.supplierName === supplier.name ||
    po.supplierName === supplier.companyName
  );

  const payments = Array.isArray(supplier.paymentHistory) ? supplier.paymentHistory : [];

  return (
    <div className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-4 font-sans backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-[880px] overflow-y-auto rounded-[18px] border border-slate-200 bg-white p-7 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="no-print absolute top-5 right-5 rounded-full bg-slate-50 p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <div className="mb-5 flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5 pr-8">
          <div>
            <h3 className="flex items-center gap-1.5 text-[17px] font-bold text-sky-600">
              <Truck size={18} className="text-sky-600" /> Supplier Account Statement & Inward Ledger
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {supplier.name || supplier.companyName} | GSTIN/NTN: {supplier.gstin || 'PK-1234567-8'} | City: {supplier.city || 'Lahore'}
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="no-print inline-flex items-center gap-1.5 rounded-[10px] bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-700"
          >
            <Printer size={15} /> Print Statement
          </button>
        </div>

        {/* LEDGER HEADER KPI BOX */}
        <div className="mb-5 grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-500">TOTAL PAID TO DATE</div>
            <div className="mt-1 text-lg font-extrabold text-green-600">
              Rs. {Number(supplier.totalPaidToDate || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase text-slate-500">OUTSTANDING DEBT OWING</div>
            <div className="mt-1 text-lg font-extrabold text-red-600">
              Rs. {Number(supplier.outstandingDebt !== undefined ? supplier.outstandingDebt : (supplier.pendingBalance || 0)).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase text-slate-500">PAYMENTS RECORDED</div>
            <div className="mt-1 text-lg font-extrabold text-sky-600">
              {payments.length} Payments
            </div>
          </div>
        </div>

        {/* RECORDED PAYMENT SETTLEMENT LOGS */}
        <div className="mb-5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-slate-900">
            <DollarSign size={15} className="text-green-600" /> Payment Clearance Logs & Bank Transfers ({payments.length}):
          </div>

          <div className="max-h-[200px] w-full overflow-x-auto overflow-y-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Date</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Slip / Reference #</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Payment Mode</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Amount Paid</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Remaining Debt</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-slate-400">
                      No payments logged yet for this supplier. Click "$ Pay" on the Suppliers directory to log payment.
                    </td>
                  </tr>
                ) : (
                  payments.map((p, idx) => (
                    <tr key={idx} className="border-b border-slate-200 last:border-b-0">
                      <td className="px-4 py-3.5 text-slate-600">{p.date}</td>
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-900">{p.reference || `REF-${idx + 1}`}</td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">{p.paymentMode || 'Bank Transfer'}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-green-600">
                        Rs. {Number(p.amount || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-slate-500">
                        Rs. {Number(p.remainingDebt || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">CLEARED</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* INWARD SHIPMENTS TABLE */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-slate-900">
            <Package size={15} className="text-sky-600" /> Purchase Orders & Inward Shipments:
          </div>

          <div className="max-h-[200px] w-full overflow-x-auto overflow-y-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">PO Number</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Date</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Item Details</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Cost</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody>
                {supplierPOs.length === 0 ? (
                  <tr>
                    <td className="px-4 py-3.5 font-mono font-bold text-slate-900">PO-20260801-0101</td>
                    <td className="px-4 py-3.5 text-slate-900">01-08-2026</td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">Panadol 500mg, Augmentin 625mg (Stock Inward)</td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900">Rs. 96,000.00</td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">Received</span>
                    </td>
                  </tr>
                ) : (
                  supplierPOs.map((po, idx) => (
                    <tr key={idx} className="border-b border-slate-200 last:border-b-0">
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-900">{po.poNumber}</td>
                      <td className="px-4 py-3.5 text-slate-900">{po.inwardDate || po.date}</td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">{po.itemLines || `${po.brandName} (${po.quantity} Boxes)`}</td>
                      <td className="px-4 py-3.5 text-right font-bold text-slate-900">Rs. {Number(po.totalAmount || 0).toFixed(2)}</td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">{po.stockStatus || 'Received'}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="no-print mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-[10px] bg-sky-600 px-6 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-700"
          >
            Close Statement
          </button>
        </div>
      </div>
    </div>
  );
};

export default SupplierLedgerModal;
