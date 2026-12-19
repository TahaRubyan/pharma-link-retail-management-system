import React from 'react';
import { X, Printer, Package, Truck, CheckCircle } from 'lucide-react';
import { useAuth, formatDateDDMMYYYY } from '../../context/AuthContext';

export const StockMovementAuditModal = ({ isOpen, medicine, onClose }) => {
  const { currentShop } = useAuth();
  if (!isOpen || !medicine) return null;

  const handlePrint = () => {
    window.print();
  };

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
              <Package size={18} className="text-sky-600" /> Stock Movement & Regional Distribution Audit
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Target Medicine: <strong className="text-slate-800">{medicine.name || medicine.brandName}</strong> ({medicine.formula || medicine.genericFormula}) — [Code: {medicine.itemCode || medicine.id}]
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="no-print inline-flex items-center gap-1.5 rounded-[10px] bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-700"
          >
            <Printer size={15} /> Print Stock Audit PDF
          </button>
        </div>

        {/* 4 KPI BOXES */}
        <div className="mb-5 grid grid-cols-4 gap-3">
          <div className="rounded-[10px] border border-slate-200 bg-slate-50 p-3.5 text-center">
            <div className="text-[10px] font-bold text-slate-500">INITIAL INWARD STOCK</div>
            <div className="mt-1 text-lg font-extrabold text-slate-900">10 Boxes</div>
            <div className="text-[10px] text-slate-400">Total inward batch inflow</div>
          </div>

          <div className="rounded-[10px] border border-blue-200 bg-blue-50 p-3.5 text-center">
            <div className="text-[10px] font-bold text-blue-700">TOTAL QUANTITY SOLD</div>
            <div className="mt-1 text-lg font-extrabold text-blue-700">10 Boxes</div>
            <div className="text-[10px] text-slate-400">Sum of sold invoices</div>
          </div>

          <div className="rounded-[10px] border border-green-200 bg-green-50 p-3.5 text-center">
            <div className="text-[10px] font-bold text-green-600">REMAINING IN STOCK</div>
            <div className="mt-1 text-lg font-extrabold text-green-600">0 Boxes</div>
            <div className="text-[10px] text-slate-400">Current available balance</div>
          </div>

          <div className="rounded-[10px] border border-orange-200 bg-orange-50 p-3.5 text-center">
            <div className="text-[10px] font-bold text-orange-600">STOCK TURNOVER RATE</div>
            <div className="mt-1 text-lg font-extrabold text-orange-600">100.0%</div>
            <div className="text-[10px] text-slate-400">Depletion velocity %</div>
          </div>
        </div>

        {/* REGIONAL SALES BREAKDOWN TABLE */}
        <div className="mb-5">
          <div className="mb-1.5 text-xs font-bold text-slate-700">
            📍 Regional & Shop-Wise Sales Distribution Breakdown
          </div>

          <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Region</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Shop / Customer Name</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Purchased Boxes Qty</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Revenue (Rs.)</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Invoices</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Last Purchase Date</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">Gujrat</span>
                  </td>
                  <td className="border-b border-slate-200 px-4 py-3.5 font-bold text-slate-900">Muhammad Ali</td>
                  <td className="border-b border-slate-200 px-4 py-3.5 text-center font-bold text-sky-600">10 Boxes</td>
                  <td className="border-b border-slate-200 px-4 py-3.5 text-right font-bold text-slate-900">Rs. 30.00</td>
                  <td className="border-b border-slate-200 px-4 py-3.5 text-center text-slate-900">1 Orders</td>
                  <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">2026-08-27</td>
                </tr>
                <tr className="bg-slate-50 font-extrabold">
                  <td colSpan="2" className="px-4 py-3.5 text-slate-900">DISTRIBUTION TOTALS:</td>
                  <td className="px-4 py-3.5 text-center text-sky-600">10 Boxes</td>
                  <td className="px-4 py-3.5 text-right text-slate-900">Rs. 30.00</td>
                  <td className="px-4 py-3.5 text-center text-slate-900">1 Orders</td>
                  <td className="px-4 py-3.5 text-slate-900">✔ Verified Ledger</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* DRIVER AUDIT LOG TABLE */}
        <div>
          <div className="mb-1.5 text-xs font-bold text-slate-700">
            🚚 Item Sales Transaction & Delivery Driver Audit Log
          </div>

          <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Date / Time</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Invoice #</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Customer / Shop Name</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Region</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Boxes Sold</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Value (Rs.)</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Sold By (Cashier)</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Delivery Driver Name</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-4 py-3.5 text-slate-900">2026-08-27</td>
                  <td className="px-4 py-3.5 font-mono font-bold text-slate-900">INV-20260801-001</td>
                  <td className="px-4 py-3.5 font-semibold text-slate-900">Muhammad Ali</td>
                  <td className="px-4 py-3.5 text-slate-900">Gujrat</td>
                  <td className="px-4 py-3.5 text-center font-bold text-slate-900">10 Boxes</td>
                  <td className="px-4 py-3.5 text-right font-bold text-slate-900">Rs. 30.00</td>
                  <td className="px-4 py-3.5 text-slate-900">👤 Store Admin</td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">Ayan (Driver)</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="no-print mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-[10px] bg-gray-900 px-6 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-gray-800"
          >
            Close Audit
          </button>
        </div>
      </div>
    </div>
  );
};

export default StockMovementAuditModal;
