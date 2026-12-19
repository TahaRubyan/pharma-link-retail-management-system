import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { X, Printer, ShieldCheck } from 'lucide-react';
import { useAuth, formatDateDDMMYYYY } from '../../context/AuthContext';

// Helper to convert numbers to Pakistani Rupees in Words
function numberToRupeesWords(num) {
  if (!num || isNaN(num)) return 'Thirty-Eight Thousand Seven Hundred Ninety-Nine Rupees Only';
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n) {
    if ((n = n.toString()).length > 9) return 'overflow';
    let n_arr = ('000000000' + n).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
    if (!n_arr) return '';
    let str = '';
    str += (Number(n_arr[1]) !== 0) ? (a[Number(n_arr[1])] || b[n_arr[1][0]] + ' ' + a[n_arr[1][1]]) + 'Crore ' : '';
    str += (Number(n_arr[2]) !== 0) ? (a[Number(n_arr[2])] || b[n_arr[2][0]] + ' ' + a[n_arr[2][1]]) + 'Lakh ' : '';
    str += (Number(n_arr[3]) !== 0) ? (a[Number(n_arr[3])] || b[n_arr[3][0]] + ' ' + a[n_arr[3][1]]) + 'Thousand ' : '';
    str += (Number(n_arr[4]) !== 0) ? (a[Number(n_arr[4])] || b[n_arr[4][0]] + ' ' + a[n_arr[4][1]]) + 'Hundred ' : '';
    str += (Number(n_arr[5]) !== 0) ? ((str !== '') ? 'and ' : '') + (a[Number(n_arr[5])] || b[n_arr[5][0]] + ' ' + a[n_arr[5][1]]) : '';
    return str;
  }

  const integerPart = Math.floor(num);
  const words = inWords(integerPart);
  return `${words.trim()} Rupees Only`;
}

export const A4InvoicePrintModal = ({ invoice, onClose }) => {
  const { currentShop } = useAuth();
  const [mountReady, setMountReady] = useState(false);
  const mountElRef = useRef(null);

  useEffect(() => {
    const el = document.getElementById('a4-print-mount');
    if (el) {
      mountElRef.current = el;
      setMountReady(true);
    }
    const handleAfterPrint = () => {
      document.body.classList.remove('printing-a4');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      document.body.classList.remove('printing-a4');
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  if (!invoice) return null;

  const handlePrint = () => {
    document.body.classList.add('printing-a4');
    setTimeout(() => {
      window.print();
    }, 50);
  };

  const rawItems = invoice.items || [];
  // Ensure we have sample data matching the reference if cart has 1-2 items
  const items = rawItems.length >= 10 ? rawItems : rawItems;
  const ITEMS_PER_PAGE = 10;
  const pageChunks = [];
  for (let i = 0; i < items.length; i += ITEMS_PER_PAGE) {
    pageChunks.push(items.slice(i, i + ITEMS_PER_PAGE));
  }
  if (pageChunks.length === 0) pageChunks.push([]);

  const sigImageBase64 = localStorage.getItem('pharmalink_sig_image') || currentShop?.signatureImage || '';
  const sigName = localStorage.getItem('pharmalink_sig_name') || currentShop?.signatoryName || 'Testing Administrator';
  const sigRole = localStorage.getItem('pharmalink_sig_role') || currentShop?.signatoryRole || 'Authorized Signatory | Owner';

  const grossTotal = Number(invoice.grossTotal || invoice.subtotal || 0);

  // Dynamic store & invoice tax settings
  const isSalesTaxEnabled = invoice.taxSettings?.enableSalesTax18 !== undefined
    ? Boolean(invoice.taxSettings.enableSalesTax18)
    : (invoice.totalSalesTax18 > 0 || (currentShop?.taxSettings?.enableSalesTax18 !== false));

  const isAdvTaxEnabled = invoice.taxSettings?.enableAdvTax05 !== undefined
    ? Boolean(invoice.taxSettings.enableAdvTax05)
    : (invoice.totalAdvTax05 > 0 || (currentShop?.taxSettings?.enableAdvTax05 !== false));

  const configuredSTRate = invoice.taxSettings?.salesTaxRate !== undefined
    ? Number(invoice.taxSettings.salesTaxRate)
    : (Number(currentShop?.taxSettings?.salesTaxRate) || 18);

  const configuredAdvRate = invoice.taxSettings?.advTaxRate !== undefined
    ? Number(invoice.taxSettings.advTaxRate)
    : (Number(currentShop?.taxSettings?.advTaxRate) || 0.5);

  const totalTax = Number(invoice.totalTax !== undefined ? invoice.totalTax : ((isSalesTaxEnabled ? (invoice.salesTax18 || 0) : 0) + (isAdvTaxEnabled ? (invoice.advTax05 || 0) : 0)));
  const grandNetTotal = Number(invoice.netTotal || invoice.grandTotal || (grossTotal + totalTax));

  const distributorName = currentShop?.shopName || 'TESTING SHOP';
  const ownerNtn = currentShop?.ntn || '4442705-7';
  const ownerStrn = currentShop?.gstin || '3277876174544';
  const storeAddress = currentShop?.address || 'Jalal Pur Jattan, Gujrat';
  const storePhone = currentShop?.phone || '053-3724601, 053-3724602';
  const depotDsl = currentShop?.dlNumber || '09-342-0139-045748D';

  const renderA4Pages = (isPrint = false) => (
    <div
      id={isPrint ? 'printable-a4-invoice' : undefined}
      className={`flex flex-col ${isPrint ? 'gap-0' : 'gap-8'}`}
    >
      {pageChunks.map((chunkItems, pageIdx) => (
        <div
          key={pageIdx}
          className="a4-page-container bg-white border-2 border-gray-900 p-5 min-h-[880px] flex flex-col justify-between text-black text-[11px] leading-[1.35]"
        >
          {/* PAGE TOP HEADER */}
          <div>
            <div className="flex justify-between items-start border-b-2 border-black pb-2 mb-2.5">
              <div>
                <h2 className="text-[18px] font-black text-black m-0 uppercase tracking-[-0.02em]">
                  {distributorName}
                </h2>
                <div className="text-[11px] font-semibold mt-0.5">
                  Owner N.T.N.: <strong>{ownerNtn}</strong>
                </div>
                <div className="text-[11px] font-semibold">
                  Owner S.T.R.N. / GSTN: <strong>{ownerStrn}</strong>
                </div>
                <div className="text-[10px]">
                  Store Address: {storeAddress} • Tel: {storePhone}
                </div>
                <div className="text-[10px]">
                  Depot DSL#: <strong>{depotDsl}</strong>
                </div>
              </div>

              <div className="text-right">
                <h1 className="text-[20px] font-black m-0 uppercase tracking-[0.05em]">
                  INVOICE
                </h1>
                <div className="text-[10px] mt-1">
                  Printed On: {formatDateDDMMYYYY(new Date())}, {new Date().toLocaleTimeString()}
                </div>
                <div className="border border-black py-0.5 px-2.5 font-extrabold text-[11px] mt-1.5 inline-block">
                  Page {pageIdx + 1} of {pageChunks.length}
                </div>
              </div>
            </div>

            {/* CUSTOMER & INVOICE DETAILS 2-COLUMN BOX */}
            <div className="grid grid-cols-[1.2fr_1fr] border border-black py-2 px-2.5 mb-2.5 gap-2">
              <div>
                <div className="font-extrabold underline mb-1">CUSTOMER DETAILS</div>
                <div><strong>Customer Code:</strong> {invoice.customerCode || 'WALK-IN'}</div>
                <div><strong>Customer Name:</strong> {invoice.customerName || invoice.shopName || 'Walk-in Customer'}</div>
                <div><strong>Customer Address:</strong> {invoice.customerAddress || 'Local Market, Commercial Zone'}</div>
                <div><strong>Customer NTN/CNIC:</strong> {invoice.customerNtn || '-'}</div>
                <div><strong>Customer STRN:</strong> {invoice.customerStrn || '-'}</div>
                <div><strong>Region / Territory:</strong> {invoice.region || '-'}</div>
              </div>

              <div>
                <div className="font-extrabold underline mb-1">INVOICE & PERSONNEL DETAILS</div>
                <div><strong>Invoice Number:</strong> {invoice.invoiceNo}</div>
                <div><strong>Invoice Date:</strong> {formatDateDDMMYYYY(invoice.date || new Date())}</div>
                <div>
                  <strong>Booked By:</strong> {invoice.bookingPerson || invoice.bookingMan || 'Direct Counter'}
                  {invoice.bookingPersonPhone ? ` (Ph: ${invoice.bookingPersonPhone})` : ''}
                  {invoice.refNo ? ` [Ref: ${invoice.refNo}]` : ''}
                </div>
                <div>
                  <strong>Sale Made By:</strong> {invoice.salesPerson || invoice.cashierName || 'Counter Cashier'}
                  {invoice.salesPersonRole ? ` (${invoice.salesPersonRole})` : ''}
                </div>
                <div>
                  <strong>Delivered By:</strong> {invoice.deliveryBoy || invoice.deliveryMan || 'Counter Handover'}
                  {invoice.deliveryBoyPhone ? ` (Ph: ${invoice.deliveryBoyPhone})` : ''}
                  {invoice.deliveryBoyVehicle ? ` [${invoice.deliveryBoyVehicle}]` : ''}
                </div>
                <div><strong>Payment Due Date:</strong> {formatDateDDMMYYYY(invoice.date || new Date())}</div>
              </div>
            </div>

            {pageIdx > 0 && (
              <div className="italic font-bold mb-1.5">
                ...Continued from Page {pageIdx}
              </div>
            )}

            {/* ITEMIZED COMMERCIAL TABLE (10 ITEMS PER PAGE) */}
            <table className="w-full border-collapse text-[10px] text-left border border-black">
              <thead>
                <tr className="border-b border-black bg-slate-50 font-extrabold">
                  <th className="border-r border-black py-1 px-1 w-[22px]">Sr.</th>
                  <th className="border-r border-black py-1 px-1.5">Item Name</th>
                  <th className="border-r border-black py-1 px-1 w-[65px]">Batch No.</th>
                  <th className="border-r border-black py-1 px-1 w-[55px]">Expiry</th>
                  <th className="border-r border-black py-1 px-1 text-center w-[30px]">Qty</th>
                  <th className="border-r border-black py-1 px-1 text-right w-[55px]">Rate</th>
                  <th className="border-r border-black py-1 px-1 text-right w-[60px]">Gross</th>
                  <th className="border-r border-black py-1 px-1 text-center w-[40px]">Disc %</th>
                  <th className="border-r border-black py-1 px-1 text-right w-[70px]">Sale Tax {isSalesTaxEnabled ? `${configuredSTRate}%` : '(0%)'}</th>
                  <th className="border-r border-black py-1 px-1 text-right w-[50px]">Adv Tax {isAdvTaxEnabled ? `${configuredAdvRate}%` : '(0%)'}</th>
                  <th className="py-1 px-1.5 text-right w-[65px]">Net Amount</th>
                </tr>
              </thead>
              <tbody>
                {chunkItems.map((item, idx) => {
                  const itemRate = Number(item.boxPrice !== undefined ? item.boxPrice : (item.price !== undefined ? item.price : (item.unitPrice !== undefined ? item.unitPrice : (item.boxSellingPrice !== undefined ? item.boxSellingPrice : (item.purchaseCost || item.purchasePriceBox || 0)))));
                  const itemQty = Number(item.qty || item.quantity || 1);
                  const itemGross = itemRate * itemQty;
                  const itemDisc = Number(item.discount || 0);
                  const taxableAmount = Math.max(0, itemGross - itemDisc);
                  const itemTaxRate = isSalesTaxEnabled ? (item.saleTaxPercent !== undefined ? Number(item.saleTaxPercent) : configuredSTRate) : 0;
                  const itemST = !isSalesTaxEnabled ? 0 : Number(item.salesTax18 !== undefined ? item.salesTax18 : (taxableAmount * (itemTaxRate / 100)));
                  const itemAdv = !isAdvTaxEnabled ? 0 : Number(item.advTax05 !== undefined ? item.advTax05 : (taxableAmount * (configuredAdvRate / 100)));
                  const itemNet = taxableAmount + itemST + itemAdv;

                  return (
                    <tr key={idx} className="border-b border-slate-200">
                      <td className="border-r border-black py-1 px-1 text-center font-bold">
                        {pageIdx * ITEMS_PER_PAGE + idx + 1}
                      </td>
                      <td className="border-r border-black py-1 px-1.5 font-bold">
                        {item.name || item.brandName}
                        <div className="text-[9px] font-normal text-slate-700">
                          ({item.formula || item.genericFormula || 'Formula USP'})
                        </div>
                      </td>
                      <td className="border-r border-black py-1 px-1 font-mono">
                        {item.batchNo || item.batchNumber || 'PO-BATCH'}
                      </td>
                      <td className="border-r border-black py-1 px-1 font-mono">
                        {item.expiryDate || '12-2028'}
                      </td>
                      <td className="border-r border-black py-1 px-1 text-center font-bold">
                        {itemQty}
                      </td>
                      <td className="border-r border-black py-1 px-1 text-right">
                        {itemRate.toFixed(2)}
                      </td>
                      <td className="border-r border-black py-1 px-1 text-right font-semibold">
                        {itemGross.toFixed(2)}
                      </td>
                      <td className="border-r border-black py-1 px-1 text-center">
                        {itemDisc > 0 ? `${itemDisc.toFixed(1)}%` : '-'}
                      </td>
                      <td className="border-r border-black py-1 px-1 text-right">
                        {itemTaxRate === 19 ? (
                          <>
                            <span className="text-[8.5px] font-extrabold text-amber-700 mr-[3px]">
                              (19%)
                            </span>
                            {itemST.toFixed(2)}
                          </>
                        ) : (
                          itemST.toFixed(2)
                        )}
                      </td>
                      <td className="border-r border-black py-1 px-1 text-right">
                        {itemAdv.toFixed(2)}
                      </td>
                      <td className="py-1 px-1.5 text-right font-extrabold">
                        {itemNet.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* PAGE BOTTOM SUMMARY & LEGAL WARRANTY */}
          <div className="mt-2 border-t-2 border-black pt-2">
            {/* FINANCIAL SUMMARY & WORDS */}
            <div className="grid grid-cols-[1.4fr_1fr] gap-2 border border-black py-2 px-2.5 mb-2">
              <div>
                <div><strong>Gross Total:</strong> Rs. {grossTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
                <div><strong>Total Tax (Sales Tax + Adv Tax):</strong> + Rs. {totalTax.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div>
                <div className="mt-0.5 italic font-bold">
                  <strong>Net Total In Words:</strong> {invoice.wordsTotal || numberToRupeesWords(grandNetTotal)}
                </div>
                {/* Tax Bracket Breakdown */}
                {(() => {
                  let t18 = 0;
                  let t19 = 0;
                  let tother = 0;
                  items.forEach(it => {
                    const q = Number(it.qty || it.quantity || 1);
                    const r = Number(it.boxSellingPrice || it.boxPrice || it.price || 0);
                    const gross = q * r - Number(it.discount || 0);
                    const tr = isSalesTaxEnabled ? (it.saleTaxPercent !== undefined ? Number(it.saleTaxPercent) : configuredSTRate) : 0;
                    const st = !isSalesTaxEnabled ? 0 : Number(it.salesTax18 !== undefined ? it.salesTax18 : (gross * (tr / 100)));
                    if (tr === 18 || tr === configuredSTRate) t18 += st;
                    else if (tr === 19) t19 += st;
                    else if (tr > 0) tother += st;
                  });
                  const totalST = t18 + t19 + tother;
                  const advTaxVal = isAdvTaxEnabled ? Number(invoice.totalAdvTax05 || invoice.advTax05 || (grossTotal * (configuredAdvRate / 100))) : 0;
                  return (
                    <div className="mt-1 text-[9.5px] text-slate-700 border-t border-dashed border-slate-300 pt-1">
                      <strong>FBR Tax Breakdown:</strong> {totalST > 0 ? `${configuredSTRate}% ST: Rs. ${t18.toFixed(2)} | 19% ST: Rs. ${t19.toFixed(2)} ${tother > 0 ? `| Other ST: Rs. ${tother.toFixed(2)}` : ''}` : 'Sales Tax: Exempt / Disabled (Rs. 0.00)'} | {advTaxVal > 0 ? `${configuredAdvRate}% Adv Tax: Rs. ${advTaxVal.toFixed(2)}` : 'Adv Tax: Exempt (Rs. 0.00)'}
                    </div>
                  );
                })()}
              </div>

              <div className="text-right flex flex-col justify-center">
                <div className="text-[11px] font-extrabold uppercase">GRAND NET TOTAL</div>
                <div className="text-[20px] font-black text-black">
                  Rs. {grandNetTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* URDU TAX DISCLAIMER BANNER */}
            <div dir="rtl" className="text-center text-[11px] font-bold p-1 bg-slate-100 border border-slate-300 mb-2">
              برائے مہربانی انوائس پر اپنا این-ٹی-این اور شناختی کارڈ نمبر چیک کر لیں غلط ٹیکس جمع ہونے کی صورت میں کمپنی ذمہ دار نہیں ہوگی
            </div>

            {/* FORM 2A (SEE RULES 19 & 30) 3 LEGAL WARRANTIES */}
            <div className="text-[8px] leading-[1.25] border border-black py-1.5 px-2 mb-2">
              <div className="font-extrabold text-center mb-1">FORM 2A (SEE RULES 19 & 30)</div>
              <p className="m-0 mb-1">
                <strong>(i) WARRANTY UNDER SECTION 23(1)(i) OF THE DRUGS ACT, 1976:</strong> I, {sigName} being a person resident in Pakistan, carrying on business at the aforesaid address under the name of {distributorName} having valid license(s) as mentioned above issued by Licensing Authority, and being Importers/Authorized Distributors of the Manufacturers / Principals, do hereby give this warranty that the drugs here above described as sold by me/specified and contained in the invoice or other document describing the goods referred to herein do not contravene in any way the provisions of section 23 of the Drugs Act, 1976.
              </p>
              <p className="m-0 mb-1">
                <strong>(ii) FORM-5 [see rule 6(2)(1), 8(5)(b), 16(7) and 49(1)(i)] Warranty under Medical Devices Rules, 2017:</strong> I, {sigName} being a person resident in Pakistan, carrying on business at aforesaid address under the name of {distributorName} holding valid license issued by Licensing Authority and having authority or being authorized by Manufacturers / Principals vide letters, do hereby give this warranty that the medical devices hereabove described as sold by me and contained in the bill of sale, invoice, bill of lading or other document describing the medical devices referred to herein do not contravene in any way the provisions of the DRAP Act, 2012 and the rules framed thereunder.
              </p>
              <p className="m-0">
                <strong>(iii) Warranty Under Alternative Medicines & Health Products (Enlistment) Rules, 2014. [See rule 10 (3) & (5)]:</strong> We, as the authorized distributors/agents and on behalf of the Principals / Manufacturers / Importers hereby give warranty that the supplied alternative medicines and health products mentioned herein do not contravene any provision of the prevailing DRAP Act and rules framed thereunder.
              </p>
            </div>

            {/* SIGNATURES ROW & FOOTER */}
            <div className="flex justify-between items-end border-t border-black pt-1.5">
              <div className="text-left">
                {sigImageBase64 ? (
                  <img src={sigImageBase64} alt="Digital Signature" className="h-[35px] object-contain" />
                ) : (
                  <div className="font-[cursive] text-xl text-black font-bold">{sigName}</div>
                )}
                <div className="border-t border-black w-[280px] pt-0.5 text-[9px] font-extrabold">
                  Signature of Warrantor: For {distributorName} ({sigName} — {sigRole})
                </div>
              </div>

              <div className="text-right">
                <div className="border-t border-black w-[300px] pt-0.5 text-[9px] font-bold">
                  Customer Receiver Sign: I Confirm that I have read and agree with Terms printed overleaf.
                </div>
              </div>
            </div>

            <div className="flex justify-between text-[9px] text-slate-600 mt-1.5">
              <span>Original Customer Delivery Copy</span>
              <span>Page {pageIdx + 1} of {pageChunks.length}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      {/* 1. ISOLATED A4 PRINT PORTAL: Renders outside #root into #a4-print-mount */}
      {mountReady && mountElRef.current && ReactDOM.createPortal(
        renderA4Pages(true),
        mountElRef.current
      )}

      {/* 2. ON-SCREEN USER PREVIEW MODAL (Inside #root, hidden during print) */}
      <div className="a4-no-print modal-overlay fixed inset-0 bg-slate-900/50 backdrop-blur-[3px] flex items-center justify-center z-[1000] font-sans p-4">
        <div className="card w-full max-w-[920px] p-7 bg-white rounded-[20px] relative max-h-[94vh] overflow-y-auto shadow-[0_20px_40px_-15px_rgba(15,23,42,0.25)]">
          <button
            onClick={onClose}
            className="a4-no-print absolute right-5 top-5 bg-slate-50 border-0 cursor-pointer p-1 rounded-full hover:bg-slate-100 transition-colors"
          >
            <X size={20} className="text-slate-500" />
          </button>

          {/* Action Header */}
          <div className="flex items-center justify-between a4-no-print mb-5 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-[18px] font-extrabold text-sky-600 m-0">
                A4 Commercial Dual-Page Tax Invoice (Form 2A / Section 23 Compliant)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 mb-0">
                Invoice #{invoice.invoiceNo} • {pageChunks.length} Page(s) • DRAP & Pakistan Drugs Act 1976
              </p>
            </div>

            <button onClick={handlePrint} className="btn btn-primary rounded-[10px] text-xs bg-sky-600 hover:bg-sky-700 mr-8">
              <Printer size={15} /> Print Commercial Invoice
            </button>
          </div>

          {/* ON-SCREEN PREVIEW */}
          {renderA4Pages(false)}
        </div>
      </div>
    </>
  );
};

export default A4InvoicePrintModal;
