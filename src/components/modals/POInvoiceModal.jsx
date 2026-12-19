import React, { useRef } from 'react';
import { X, Printer, Building, FileText, CheckCircle2, Truck, Calendar, DollarSign, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const POInvoiceModal = ({ isOpen, po, onClose }) => {
  const { currentShop } = useAuth();
  const printAreaRef = useRef(null);

  if (!isOpen || !po) return null;

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const items = Array.isArray(po.items) && po.items.length > 0 ? po.items : [];
  const poCode = po.poNumber || po.poReference || 'PO-000000';
  const supplier = po.distributor || po.supplierName || 'Pharma Distributor';
  const date = po.inwardDate || po.date || new Date().toISOString().split('T')[0];
  const challanNo = po.challanNo || 'N/A';
  const grossCost = Number(po.grossCost || po.subtotal || po.totalAmount || 0);
  const itemDiscounts = Number(po.itemDiscountsTotal || 0);
  const billDiscount = Number(po.billDiscount || 0);
  const totalDiscount = Number(po.totalDiscount || po.discount || (itemDiscounts + billDiscount) || 0);
  const netGoods = Number(po.netGoodsValue || Math.max(0, grossCost - totalDiscount));
  const isSalesTaxGloballyEnabled = currentShop?.taxSettings?.enableSalesTax18 !== false;
  const stRate = Number(po.salesTaxRate !== undefined ? po.salesTaxRate : (po.salesTaxAmount > 0 ? 18 : 0));
  const stAmount = Number(po.salesTaxAmount || (stRate > 0 ? (netGoods * stRate / 100) : 0));
  const advRate = Number(po.advTaxRate !== undefined ? po.advTaxRate : 0.5);
  const advAmount = Number(po.advTaxAmount || 0);
  const totalAmount = Number(po.totalAmount || po.totalCost || (netGoods + stAmount + advAmount));
  const amountPaid = Number(po.amountPaid !== undefined ? po.amountPaid : totalAmount);
  const remainingDebt = Math.max(0, totalAmount - amountPaid);

  return (
    <div className="modal-overlay fixed inset-0 bg-slate-900/50 backdrop-blur-[3px] flex items-center justify-center z-[1100] font-sans p-4">
      <div className="card w-[95vw] max-w-[920px] max-h-[92vh] bg-white rounded-2xl relative shadow-[0_25px_50px_-12px_rgba(15,23,42,0.25)] border border-slate-200 flex flex-col overflow-hidden p-0">
        {/* MODAL HEADER ACTIONS */}
        <div className="no-print print:hidden py-4 px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-sky-600" />
            <h3 className="text-[15px] font-extrabold m-0 text-slate-900">
              Purchase Order Inward Invoice & Delivery Voucher
            </h3>
            <span className="text-[11px] bg-sky-100 text-sky-600 py-0.5 px-2 rounded-md font-extrabold">
              {poCode}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="btn btn-outline text-[11.5px] py-1.5 px-3.5 rounded-lg inline-flex items-center gap-1.5 font-bold bg-white"
            >
              <Printer size={13} /> Print Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="bg-slate-100 border-0 cursor-pointer p-1.5 rounded-full flex items-center justify-center hover:bg-slate-200 transition-colors"
            >
              <X size={16} className="text-slate-500" />
            </button>
          </div>
        </div>

        {/* PRINTABLE INVOICE CONTENT */}
        <div ref={printAreaRef} className="p-6 overflow-y-auto flex-1 bg-white">
          {/* HEADER SECTION: BUYER STORE & VOUCHER TITLE */}
          <div className="flex justify-between border-b-2 border-sky-600 pb-4 mb-5">
            <div>
              <div className="text-[18px] font-black text-slate-900 tracking-[-0.02em]">
                {currentShop?.shopName || 'Idrees Pharma Distributor'}
              </div>
              {currentShop?.description && (
                <div className="text-[11px] text-sky-600 font-bold mt-0.5">
                  {currentShop.description}
                </div>
              )}
              <div className="text-[11px] text-slate-600 mt-1">
                {currentShop?.address || 'Wholesale Medicine Market, Circular Road, Lahore, Pakistan'}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">
                Phone: {currentShop?.phone || '0300-5551234'} • Drug License: {currentShop?.dlNumber || (currentShop?.form20 ? `${currentShop.form20} & ${currentShop.form21}` : 'DL-20-IDR-101')}
              </div>
              <div className="text-[10.5px] text-slate-500">
                NTN: {currentShop?.ntn || '4442705-8'} • GSTIN / STRN: {currentShop?.gstin || '3277876174588'}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-extrabold text-sky-600 bg-sky-100 py-1 px-2.5 rounded-md inline-block uppercase tracking-[0.04em]">
                STOCK INWARD INVOICE
              </div>
              <div className="text-base font-black font-mono mt-1.5 text-slate-900">
                #{poCode}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Inward Date: <strong>{date}</strong>
              </div>
              <div className="text-[11px] text-slate-500">
                Challan #: <strong>{challanNo}</strong>
              </div>
            </div>
          </div>

          {/* VENDOR & SETTLEMENT INFO CARDS */}
          <div className="grid grid-cols-2 gap-4 mb-5">
            <div className="bg-slate-50 py-3.5 px-4 rounded-[10px] border border-slate-200">
              <div className="text-[11px] font-extrabold text-slate-600 uppercase mb-1.5 flex items-center gap-1.5">
                <Truck size={13} className="text-sky-600" /> Supplier / Pharmaceutical Distributor
              </div>
              <div className="text-[13px] font-extrabold text-slate-900">{supplier}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Payment Terms: <strong>{po.paymentMode || 'Cash'}</strong></div>
              <div className="text-[11px] text-slate-500">Stock Status: <span className="text-green-600 font-bold">✓ {po.stockStatus || 'Stock Received'}</span></div>
            </div>

            <div className="bg-slate-50 py-3.5 px-4 rounded-[10px] border border-slate-200">
              <div className="text-[11px] font-extrabold text-slate-600 uppercase mb-1.5 flex items-center gap-1.5">
                <DollarSign size={13} className="text-emerald-600" /> Payment Settlement & Clearance
              </div>
              <div className="text-[13px] font-extrabold text-slate-900">
                Status: <span className={remainingDebt <= 0 ? 'text-green-600' : 'text-amber-700'}>{po.paymentStatus || (remainingDebt <= 0 ? 'PAID IN FULL' : 'CREDIT DUE')}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Amount Paid: <strong>PKR {amountPaid.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
              <div className={`text-[11px] font-bold ${remainingDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                Balance Debt: PKR {remainingDebt.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* LINE ITEMS TABLE */}
          <div className="mb-5 border border-slate-200 rounded-[10px] overflow-hidden">
            <table className="table text-[11px] w-full m-0">
              <thead className="bg-slate-100">
                <tr>
                  <th className="w-[35px] text-center">#</th>
                  <th className="w-[75px]">Item Code</th>
                  <th>Medicine Name</th>
                  <th>Formula</th>
                  <th className="w-[80px]">Batch Lot</th>
                  <th className="w-[85px]">Expiry</th>
                  <th className="w-[70px] text-center">Inward Qty</th>
                  <th className="w-[80px] text-right">Cost / Box</th>
                  <th className="w-[75px] text-right">Discount</th>
                  <th className="w-[95px] text-right">Total (PKR)</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="text-center p-6 text-slate-400">
                      {po.itemLines || '1 Inward Shipment Line'}
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => {
                    const qty = Number(it.inwardBoxes || it.quantity || 1);
                    const cost = Number(it.purchaseCost || it.boxCost || 0);
                    const disc = Number(it.itemDiscount || 0);
                    const total = it.lineTotal !== undefined ? Number(it.lineTotal) : Math.max(0, qty * cost - disc);

                    return (
                      <tr key={idx}>
                        <td className="text-center text-slate-400">{idx + 1}</td>
                        <td className="font-mono font-semibold">{it.itemCode || '-'}</td>
                        <td className="font-bold text-slate-900">{it.tradeName || it.name || 'Medicine Item'}</td>
                        <td className="text-slate-500">{it.genericFormula || it.formula || '-'}</td>
                        <td className="font-mono">{it.batchNo || it.batchNumber || 'B26-001'}</td>
                        <td className="font-mono font-semibold text-sky-600">{it.expiryDate || '12-2028'}</td>
                        <td className="text-center font-bold">{qty} {qty === 1 ? 'Box' : 'Boxes'}</td>
                        <td className="text-right">PKR {cost.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td>
                        <td className={`text-right ${disc > 0 ? 'text-red-600 font-bold' : 'text-slate-400 font-normal'}`}>
                          {disc > 0 ? `- PKR ${disc.toLocaleString('en-PK', { minimumFractionDigits: 2 })}` : 'Rs. 0'}
                        </td>
                        <td className="text-right font-extrabold font-mono">
                          PKR {total.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* FINANCIAL SUMMARY & RECONCILIATION */}
          <div className="flex justify-end mb-6">
            <div className="w-[380px] bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between text-[11.5px] mb-1.5">
                <span className="text-slate-500">Gross Goods Total:</span>
                <span className="font-bold font-mono">PKR {grossCost.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
              </div>

              {itemDiscounts > 0 && (
                <div className="flex justify-between text-[11.5px] mb-1.5 text-red-600">
                  <span>Item-Level Discounts:</span>
                  <span className="font-bold font-mono">- PKR {itemDiscounts.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
                </div>
              )}

              {billDiscount > 0 && (
                <div className="flex justify-between text-[11.5px] mb-1.5 text-red-600">
                  <span>Whole-Bill Additional Discount:</span>
                  <span className="font-bold font-mono">- PKR {billDiscount.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
                </div>
              )}

              {totalDiscount > 0 && (
                <div className="flex justify-between text-[11.5px] mb-1.5 border-t border-dashed border-slate-300 pt-1">
                  <span className="text-slate-600 font-semibold">Net Taxable Goods Value:</span>
                  <span className="font-bold font-mono">PKR {netGoods.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
                </div>
              )}

              <div className="flex justify-between text-[11.5px] mb-1.5">
                <span className="text-slate-500">Distributor Sales Tax ({stRate}%):</span>
                <span className={`font-bold font-mono ${stAmount > 0 ? 'text-sky-600' : 'text-slate-500'}`}>
                  {stAmount > 0 ? `+ PKR ${stAmount.toLocaleString('en-PK', { minimumFractionDigits: 2 })}` : 'PKR 0.00 (Tax-Exempt / Disabled)'}
                </span>
              </div>

              <div className="flex justify-between text-[11.5px] mb-2">
                <span className="text-slate-500">Advance Tax / WHT ({advRate}%):</span>
                <span className="font-bold text-emerald-600 font-mono">+ PKR {advAmount.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
              </div>

              <div className="flex justify-between text-sm font-black border-t-2 border-sky-600 pt-2 text-sky-600">
                <span>Total PO Cost (Payable):</span>
                <span className="font-mono">PKR {totalAmount.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
              </div>

              <div className="flex justify-between text-[11.5px] mt-1.5 text-slate-600">
                <span>Amount Paid Now:</span>
                <span className="font-bold font-mono">PKR {amountPaid.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
              </div>

              <div className={`flex justify-between text-[11.5px] mt-1 ${remainingDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                <span>Remaining Ledger Debt:</span>
                <span className="font-extrabold font-mono">PKR {remainingDebt.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>

          {/* SIGNATURE / AUDIT STAMP */}
          <div className="grid grid-cols-2 gap-8 mt-8 pt-5 border-t border-slate-200 text-[11px] text-slate-500">
            <div>
              <div className="border-b border-slate-400 w-[180px] h-7"></div>
              <div className="mt-1.5 font-bold text-slate-900">Inward Warehouse Officer</div>
              <div>Stock inspected, verified & checked in</div>
            </div>
            <div className="text-right">
              <div className="border-b border-slate-400 w-[180px] h-7 ml-auto"></div>
              <div className="mt-1.5 font-bold text-slate-900">Managing Pharmacist / Admin</div>
              <div>Authorized signature & compliance stamp</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default POInvoiceModal;
