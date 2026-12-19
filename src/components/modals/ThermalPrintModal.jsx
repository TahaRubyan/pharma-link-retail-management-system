import React, { useMemo, useEffect, useState, useRef } from 'react';
import ReactDOM from 'react-dom';
import { Printer, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

// Pure Receipt Content component: Renders Header, Body (Items & Totals), and Footer
const ReceiptView = React.forwardRef(({
  invoice,
  activeShopName,
  activeAddress,
  activePhone,
  activeEmail,
  activeCashier,
  formattedNo,
  formattedDateTime,
  items,
  totalQty,
  subtotal,
  discount,
  netTotal,
  tendered,
  change,
  returnPolicyNote,
  isPrintVersion = false
}, ref) => {
  return (
    <div
      ref={ref}
      id={isPrintVersion ? 'thermal-receipt-print-box' : 'thermal-receipt-preview-box'}
      className={`bg-white border-[1.5px] border-black py-[6px] px-[8px] font-sans text-black text-[11px] leading-[1.25] w-full mx-auto box-border ${isPrintVersion ? 'max-w-[76mm]' : 'max-w-[320px]'}`}
    >
      {/* 1. HEADER SECTION: SHOP DETAILS PROMINENT & HIGH-CONTRAST */}
      <div className="text-center mb-[4px]">
        <div className="font-black text-[16px] tracking-[0.4px] uppercase leading-[1.2]">
          {activeShopName}
        </div>
        <div className="text-[11px] font-bold mt-[3px] whitespace-pre-line leading-[1.25]">
          {activeAddress}
        </div>
        <div className="text-[11px] font-bold mt-[2px]">
          Phone: {activePhone}
        </div>
        <div className="text-[11px] font-bold mt-[1px]">
          {activeEmail}
        </div>
      </div>

      {/* INVOICE METADATA & CASHIER: CRISP DASHED SEPARATOR & BOLD LABELS */}
      <div className="text-[11px] font-bold mt-[6px] mb-[6px] border-t border-dashed border-black pt-[4px]">
        <div className="flex justify-between items-center">
          <span>Invoice #: <strong>{formattedNo}</strong></span>
          <span>Date: <strong>{formattedDateTime}</strong></span>
        </div>
        <div className="flex justify-between items-center mt-[3px]">
          <span>Counter: <strong>Main</strong></span>
          <span>Biller: <strong>{invoice?.salesPerson || activeCashier}</strong></span>
        </div>
        {(invoice?.bookingPerson || invoice?.deliveryBoy) && (
          <div className="flex justify-between items-center mt-[2px] text-[10px]">
            {invoice?.bookingPerson ? <span>Booker: <strong>{invoice.bookingPerson}</strong></span> : <span></span>}
            {invoice?.deliveryBoy && <span>Rider: <strong>{invoice.deliveryBoy}</strong></span>}
          </div>
        )}
      </div>

      {/* CUSTOMER COPY BADGE */}
      <div className="text-center mt-[4px] mb-[6px]">
        <div className="inline-block border-[1.5px] border-black py-[2px] px-[18px] font-extrabold text-[11.5px] tracking-[0.5px]">
          Customer Copy
        </div>
      </div>

      {/* 2. BODY SECTION: ITEMS DETAILS & TOTALS */}
      {/* All items appear consecutively without clipping or page-break splits */}
      <table className="w-full border-collapse border border-black text-[11px] box-border">
        <thead>
          <tr className="bg-white">
            <th className="border border-black py-[4px] px-[2px] w-[8%] text-center font-extrabold">
              No.
            </th>
            <th className="border border-black py-[4px] px-[4px] w-[46%] text-left font-extrabold">
              Item Name
            </th>
            <th className="border border-black py-[4px] px-[2px] w-[14%] text-center font-extrabold">
              Qty
            </th>
            <th className="border border-black py-[4px] px-[2px] w-[16%] text-right font-extrabold">
              Price
            </th>
            <th className="border border-black py-[4px] px-[2px] w-[16%] text-right font-extrabold">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const itemQty = Number(item.qty || item.quantity || 1);
            let itemPrice = Number(item.boxPrice || item.price || item.unitPrice || 0);

            if (item.unitSelection === 'Tablet') {
              itemPrice = Number(item.pricePerTablet || (itemPrice / (item.tabletsPerBox || 200)) || 0);
            } else if (item.unitSelection === 'Strip') {
              itemPrice = Number(item.stripPrice || (itemPrice / (item.stripsPerBox || 10)) || 0);
            }

            const itemTotal = itemPrice * itemQty;

            return (
              <tr key={idx} className="break-inside-avoid">
                <td className="border border-black py-[3px] px-[2px] text-center font-bold">
                  {idx + 1}
                </td>
                <td className="border border-black py-[3px] px-[4px] text-left font-bold break-words">
                  {item.name || item.brandName}
                  {(item.batchNo || item.batchNumber) && (
                    <div className="text-[9px] font-normal text-neutral-700">
                      B: {item.batchNo || item.batchNumber}
                    </div>
                  )}
                </td>
                <td className="border border-black py-[3px] px-[2px] text-center font-bold">
                  {itemQty.toFixed(2)}
                </td>
                <td className="border border-black py-[3px] px-[2px] text-right font-bold">
                  {Math.round(itemPrice)}
                </td>
                <td className="border border-black py-[3px] px-[2px] text-right font-extrabold">
                  {Math.round(itemTotal)}
                </td>
              </tr>
            );
          })}
        </tbody>
        {/* Table footer aligns Quantity and Subtotal directly beneath Qty and Amount columns */}
        <tfoot>
          <tr className="border-t border-black">
            <td colSpan={2} className="border-0 py-[4px] px-[2px]"></td>
            <td className="border-0 text-center font-extrabold py-[4px] px-[2px]">
              {totalQty.toFixed(2)}
            </td>
            <td className="border-0"></td>
            <td className="border-0 text-right font-extrabold py-[4px] px-[2px]">
              Rs.{Math.round(subtotal)}
            </td>
          </tr>
        </tfoot>
      </table>

      {/* NET TOTAL, DISCOUNT, CASH RECEIVED, CASH RETURNED */}
      <div className="flex flex-col items-end mt-[2px] text-[11.5px] font-extrabold">
        <div className="w-[185px] flex flex-col gap-[2px]">
          <div className="flex justify-between">
            <span>Net Receivable:</span>
            <span>{Math.round(netTotal)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between">
              <span>Discount:</span>
              <span>-Rs. {Math.round(discount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Cash Received:</span>
            <span>Rs. {Math.round(tendered).toLocaleString()}</span>
          </div>
          {change > 0 && (
            <div className="flex justify-between">
              <span>Cash Returned:</span>
              <span>Rs. {Math.round(change).toLocaleString()}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Balance:</span>
            <span>Rs. 0</span>
          </div>
        </div>
      </div>

      {/* 3. FOOTER SECTION: RETURN POLICY, STAY HEALTHY NOTE & THANK YOU (NO TAX, NO FBR) */}
      <div className="break-inside-avoid mt-[6px]">
        {/* RETURN POLICY NOTE */}
        <div className="text-center text-[9px] mt-[6px] leading-[1.3] font-semibold">
          {returnPolicyNote}
        </div>

        {/* STAY HEALTHY NOTE */}
        <div className="text-center font-extrabold text-[11px] mt-[4px] text-black">
          Wish you good health & stay safe!
        </div>

        {/* THANK YOU NOTE */}
        <div className="text-center font-extrabold text-[11.5px] mt-[2px] text-black">
          Thank you for Visiting us!
        </div>
      </div>
    </div>
  );
});

export const ThermalPrintModal = ({ invoice, onClose }) => {
  const { currentShop, user } = useAuth();
  const [mountReady, setMountReady] = useState(false);
  const mountElRef = useRef(null);
  const previewRef = useRef(null);

  const items = invoice?.items || [];
  const subtotal = Number(invoice?.subtotal || invoice?.grossTotal || 0);
  const discount = Number(invoice?.discount || invoice?.discountAmount || 0);
  const netTotal = Number(invoice?.netTotal || invoice?.grandTotal || (subtotal - discount));
  const tendered = Number(invoice?.cashTendered || invoice?.tendered || netTotal);
  const change = Number(invoice?.changeDue || invoice?.change || Math.max(0, tendered - netTotal));

  // Dynamic Store Data with exact sample defaults
  const activeShopName = currentShop?.shopName || invoice?.shopName || 'TESTING SHOP';
  const activeAddress = currentShop?.address || invoice?.shopAddress || 'Main Commercial Market, Lahore';
  const activePhone = currentShop?.phone || invoice?.shopPhone || '0300-1234567';
  const activeEmail = currentShop?.email || invoice?.shopEmail || 'contact@testingshop.pk';
  const activeCashier = invoice?.cashierName || user?.name || 'Testing Shop Admin';

  // Format Invoice Number: 8 digits formatted
  const formattedNo = useMemo(() => {
    const rawNo = String(invoice?.invoiceNo || '00416960');
    const digits = rawNo.replace(/[^0-9]/g, '');
    return digits ? digits.padStart(8, '0').slice(-8) : rawNo;
  }, [invoice?.invoiceNo]);

  // Format Date & Time: 06-Sep-2026 1:26 am
  const formattedDateTime = useMemo(() => {
    if (!invoice?.date) return '06-Sep-2026 1:26 am';
    try {
      const dt = new Date(`${invoice.date} ${invoice.time || ''}`);
      if (!isNaN(dt.getTime())) {
        const day = String(dt.getDate()).padStart(2, '0');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const month = months[dt.getMonth()];
        const year = dt.getFullYear();
        let hours = dt.getHours();
        const minutes = String(dt.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'pm' : 'am';
        hours = hours % 12 || 12;
        return `${day}-${month}-${year} ${hours}:${minutes} ${ampm}`;
      }
    } catch (e) {}
    return `${invoice.date} ${invoice.time || ''}`.trim();
  }, [invoice?.date, invoice?.time]);

  // Calculate Total Quantity
  const totalQty = useMemo(() => {
    return items.reduce((sum, it) => sum + Number(it.qty || it.quantity || 1), 0);
  }, [items]);

  const returnPolicyNote = (typeof window !== 'undefined' && localStorage.getItem('pharmalink_receipt_footer')) ||
    '* Medicines once sold can be returned/exchanged within 7 days with original receipt. *';

  // Synchronously inject or update the @page size in document.head (WITHOUT !important descriptor to ensure 100% valid CSS)
  const syncPageStyle = (heightInMm) => {
    if (typeof document === 'undefined') return;
    let styleEl = document.getElementById('thermal-dynamic-page-size');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'thermal-dynamic-page-size';
      document.head.appendChild(styleEl);
    }
    styleEl.innerHTML = `
      @page {
        size: 80mm ${heightInMm}mm;
        margin: 0mm;
      }
      html, body {
        width: 80mm !important;
        max-width: 80mm !important;
        height: ${heightInMm}mm !important;
        max-height: ${heightInMm}mm !important;
        overflow: hidden !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }
      #thermal-print-mount {
        width: 100% !important;
        max-width: 80mm !important;
        height: ${heightInMm}mm !important;
        max-height: ${heightInMm}mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
        overflow: hidden !important;
      }
      #thermal-receipt-print-box {
        width: 76mm !important;
        max-width: 76mm !important;
        margin: 0 auto !important;
        box-sizing: border-box !important;
      }
    `;
  };

  const measureAndSync = () => {
    const el = document.getElementById('thermal-receipt-print-box') || previewRef.current;
    if (el) {
      const px = el.offsetHeight;
      if (px > 0) {
        const mm = Math.ceil(px * 0.264583) + 4;
        const finalMm = Math.max(65, mm);
        syncPageStyle(finalMm);
        return finalMm;
      }
    }
    syncPageStyle(115);
    return 115;
  };

  useEffect(() => {
    if (!invoice) return;
    measureAndSync();
    const timer = setTimeout(measureAndSync, 50);

    const handleBeforePrint = () => {
      document.body.classList.add('printing-thermal');
      measureAndSync();
    };

    const handleAfterPrint = () => {
      // Keep style ready or clean up
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      const styleEl = document.getElementById('thermal-dynamic-page-size');
      if (styleEl) styleEl.remove();
    };
  }, [invoice, items]);

  // Mount dedicated portal container outside root and activate printing-thermal class
  useEffect(() => {
    if (!invoice) return;
    let mountEl = document.getElementById('thermal-print-mount');
    if (!mountEl && typeof document !== 'undefined') {
      mountEl = document.createElement('div');
      mountEl.id = 'thermal-print-mount';
      mountEl.className = 'thermal-print-only';
      document.body.appendChild(mountEl);
    }
    mountElRef.current = mountEl;
    document.body.classList.add('printing-thermal');
    setMountReady(true);

    return () => {
      document.body.classList.remove('printing-thermal');
      if (mountEl) {
        mountEl.innerHTML = '';
      }
    };
  }, [invoice]);

  const receiptProps = {
    invoice,
    activeShopName,
    activeAddress,
    activePhone,
    activeEmail,
    activeCashier,
    formattedNo,
    formattedDateTime,
    items,
    totalQty,
    subtotal,
    discount,
    netTotal,
    tendered,
    change,
    returnPolicyNote
  };

  // Isolated window print: re-measures immediately before trigger
  const handlePrint = () => {
    document.body.classList.add('printing-thermal');
    measureAndSync();
    setTimeout(() => {
      window.print();
    }, 50);
  };

  if (!invoice) return null;

  return (
    <>
      {/* 1. PORTAL RENDER: Renders strictly outside #root into #thermal-print-mount for 100% isolated print */}
      {mountReady && mountElRef.current && ReactDOM.createPortal(
        <ReceiptView {...receiptProps} isPrintVersion={true} />,
        mountElRef.current
      )}

      {/* 2. ON-SCREEN MODAL PREVIEW (Inside #root, hidden during print) */}
      <div className="thermal-no-print modal-overlay fixed inset-0 bg-slate-900/65 backdrop-blur-[3px] flex items-center justify-center z-[9999] p-4 overflow-y-auto">
        <div className="bg-white rounded-xl w-full max-w-[360px] p-4 shadow-[0_20px_25px_-5px_rgba(0,0,0,0.2),0_10px_10px_-5px_rgba(0,0,0,0.1)] flex flex-col gap-3 max-h-[94vh] overflow-y-auto">
          {/* Modal Header Bar */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <Printer size={18} className="text-emerald-500" />
              <h3 className="text-sm font-extrabold text-slate-900 m-0">
                80mm Thermal Receipt Preview
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="bg-transparent border-0 cursor-pointer p-1 text-slate-500 hover:text-slate-700 transition-colors"
              title="Close Preview"
            >
              <X size={18} />
            </button>
          </div>

          {/* Screen Preview Container */}
          <div className="overflow-y-auto max-h-[72vh]">
            <ReceiptView ref={previewRef} {...receiptProps} isPrintVersion={false} />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 mt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-outline flex-1 rounded-lg text-xs"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="btn btn-primary flex-[1.4] bg-emerald-500 hover:bg-emerald-600 border-emerald-500 text-white font-extrabold text-xs rounded-lg flex items-center justify-center gap-1.5"
            >
              <Printer size={15} /> Print 80mm Receipt
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default ThermalPrintModal;
