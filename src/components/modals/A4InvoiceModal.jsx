import React from 'react';
import Modal from '../common/Modal';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { STORE_INFO } from '../../data/mockData';
import { FileText, Printer, Building2 } from 'lucide-react';

function numberToWords(num) {
  const rounded = Math.round(Number(num || 0) * 100) / 100;
  if (rounded === 0) return 'Zero Rupees Only';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const inWords = (n) => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + inWords(n % 100) : '');
    if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + inWords(n % 1000) : '');
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + inWords(n % 100000) : '');
    return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + inWords(n % 10000000) : '');
  };

  const rupees = Math.floor(rounded);
  const paisa = Math.round((rounded - rupees) * 100);
  let result = inWords(rupees) + ' Rupees';
  if (paisa > 0) {
    result += ' and ' + inWords(paisa) + ' Paisa';
  }
  return result + ' Only';
}

export const A4InvoiceModal = () => {
  const { activeModal, closeModal, lastCompletedSale, cart, calculations, rxPatient, addToast } = useCart();
  const { currentShop, user } = useAuth();

  const isOpen = activeModal === 'a4';

  React.useEffect(() => {
    if (isOpen) {
      document.body.classList.add('printing-a4');
      return () => {
        document.body.classList.remove('printing-a4');
      };
    }
  }, [isOpen]);

  const shopName = currentShop?.shopName || STORE_INFO.name || 'Retail Medical Store';
  const shopAddress = currentShop?.address || STORE_INFO.address || 'Main Commercial Market, Lahore';
  const shopPhone = currentShop?.phone || STORE_INFO.phone || '0300-1234567';
  const shopDl = currentShop?.dlNumber || STORE_INFO.dlNumber || 'Form 20/21';
  const shopNtn = currentShop?.ntn || STORE_INFO.ntn || '';

  const sale = lastCompletedSale || {
    invoiceNo: 'PREVIEW-A4-0001',
    date: new Date().toISOString().split('T')[0],
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    cashierName: user?.name || 'Store Admin',
    customerName: rxPatient?.name || 'Walk-in Cash Customer',
    customerPhone: rxPatient?.phone || '-',
    doctorName: rxPatient?.doctorName || '-',
    items: cart || [],
    subtotal: calculations?.subtotal || 0,
    discount: calculations?.discountAmount || 0,
    totalTax: 0,
    netTotal: calculations?.netTotal ?? calculations?.grandTotal ?? 0,
    paymentMode: 'Cash',
  };

  const subtotal = Number(sale.subtotal ?? sale.grossTotal ?? 0);
  const discount = Number(sale.discount ?? sale.discountAmount ?? 0);
  const totalTax = Number(sale.totalTax ?? sale.gstTotal ?? 0);
  const netTotal = Number(sale.netTotal ?? sale.grandTotal ?? subtotal);
  const customerName = sale.customerName || sale.patient?.name || 'Walk-in Cash Customer';
  const customerPhone = sale.customerPhone || sale.patient?.phone || '-';
  const doctorName = sale.doctorName && sale.doctorName !== '-' ? sale.doctorName : (sale.patient?.doctorName || '-');
  const cashierName = sale.cashierName || sale.salesPerson || sale.cashier || user?.name || 'Counter Staff';

  const handlePrint = () => {
    if (addToast) addToast('Printing', 'A4 Invoice dispatched to system printer.', 'success');
    document.body.classList.add('printing-a4');
    setTimeout(() => {
      window.print();
    }, 50);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="A4 Printable Retail Invoice (F10)"
      subtitle="Clean A4 retail pharmacy invoice preview with print / Save as PDF support"
      icon={FileText}
      maxWidth="780px"
    >
      <div className="flex flex-col gap-4">
        <div
          id="printable-a4-invoice"
          className="bg-white border border-slate-300 rounded-xl p-6 text-[13px] leading-normal text-slate-900 shadow-xs"
        >
          {/* Header Block */}
          <div className="flex justify-between items-start border-b-2 border-sky-600 pb-3.5 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="text-sky-600" size={24} />
                <h3 className="text-sky-600 font-extrabold text-[19px] m-0">
                  {shopName}
                </h3>
              </div>
              <div className="text-xs text-slate-600 mt-1">{shopAddress}</div>
              <div className="text-xs text-slate-500 mt-0.5">Phone: {shopPhone}</div>
              <div className="text-xs font-semibold text-slate-700 mt-1">
                Drug License: {shopDl}
                {shopNtn ? ` | NTN: ${shopNtn}` : ''}
              </div>
            </div>

            <div className="text-right">
              <div className="bg-sky-100 text-sky-700 px-3 py-1 rounded-md font-extrabold text-sm inline-block">
                RETAIL SALES INVOICE
              </div>
              <div className="text-sm font-bold mt-2 text-slate-900 font-mono">
                Invoice #: {sale.invoiceNo || sale.id}
              </div>
              <div className="text-xs text-slate-500">
                Date: {sale.date} {sale.time ? `(${sale.time})` : ''}
              </div>
            </div>
          </div>

          {/* Customer / Payment Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-xs mb-4">
            <div>
              <div className="font-bold text-slate-700 border-b border-slate-300 pb-1 mb-1.5 uppercase text-[11px]">
                Customer / Patient Details
              </div>
              <div><strong>Name:</strong> {customerName}</div>
              <div><strong>Contact:</strong> {customerPhone}</div>
              {doctorName && doctorName !== '-' && (
                <div><strong>Prescribing Dr:</strong> {doctorName}</div>
              )}
            </div>

            <div>
              <div className="font-bold text-slate-700 border-b border-slate-300 pb-1 mb-1.5 uppercase text-[11px]">
                Payment &amp; Counter Details
              </div>
              <div><strong>Payment Mode:</strong> {sale.paymentMode || 'Cash'}</div>
              <div><strong>Cashier:</strong> {cashierName}</div>
              <div><strong>Status:</strong> {sale.paymentStatus || 'PAID'}</div>
            </div>
          </div>

          {/* Itemized Products Table */}
          <table className="table text-xs mb-4">
            <thead>
              <tr className="bg-slate-100">
                <th className="w-[34px]">#</th>
                <th>Medicine Description</th>
                <th>Batch #</th>
                <th>Expiry</th>
                <th>Unit</th>
                <th className="text-center">Qty</th>
                <th className="text-right">Rate (Rs.)</th>
                <th className="text-right">Total (Rs.)</th>
              </tr>
            </thead>
            <tbody>
              {sale.items && sale.items.length > 0 ? (
                sale.items.map((item, idx) => {
                  const qty = Number(item.qty ?? item.quantity ?? 1);
                  const rate = Number(item.unitPrice ?? item.price ?? item.boxPrice ?? item.mrp ?? 0);
                  const lineTotal = Number(item.netTotal ?? item.total ?? rate * qty);
                  return (
                    <tr key={idx}>
                      <td>{idx + 1}</td>
                      <td>
                        <div className="font-semibold text-slate-900">{item.name || item.brandName}</div>
                        {(item.formula || item.genericFormula) && (
                          <div className="text-[10.5px] text-slate-500">{item.formula || item.genericFormula}</div>
                        )}
                      </td>
                      <td className="font-mono text-[11px]">{item.batchNo || item.batchNumber || '-'}</td>
                      <td className="text-[11px]">{item.expiryDate || '-'}</td>
                      <td className="text-[11px]">{item.unitSelection || item.unitType || 'Box'}</td>
                      <td className="text-center font-semibold">{qty}</td>
                      <td className="text-right">Rs. {rate.toFixed(2)}</td>
                      <td className="text-right font-bold">Rs. {lineTotal.toFixed(2)}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="text-center text-slate-400 p-4">
                    No items in invoice preview
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Financial Summary */}
          <div className="flex justify-end mb-4">
            <div className="w-full sm:w-[300px] bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Gross Subtotal:</span>
                <span className="font-semibold">Rs. {subtotal.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>Discount Allowed:</span>
                  <span className="font-semibold">- Rs. {discount.toFixed(2)}</span>
                </div>
              )}
              {totalTax > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Taxes Included:</span>
                  <span className="font-semibold">Rs. {totalTax.toFixed(2)}</span>
                </div>
              )}
              <div className="border-t-2 border-sky-600 pt-1.5 mt-1 flex justify-between font-extrabold text-[15px] text-sky-700">
                <span>NET TOTAL:</span>
                <span>Rs. {netTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Amount in Words */}
          <div className="bg-sky-50 border border-sky-200 rounded-md py-2 px-3 text-xs font-semibold text-sky-700 mb-4">
            Amount in Words: <em>{numberToWords(netTotal)}</em>
          </div>

          {/* Terms & Authorized Signatory Block */}
          <div className="grid grid-cols-1 sm:grid-cols-[1.2fr_1fr] gap-4 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
            <div>
              <div className="font-bold text-slate-700 mb-1">Terms &amp; Conditions:</div>
              <ol className="pl-4 m-0 leading-snug list-decimal">
                <li>Please verify medicines and batch expiry at the counter before leaving.</li>
                <li>Returns or exchanges require the original invoice receipt.</li>
                <li>Store medicines in a cool, dry place away from children.</li>
              </ol>
            </div>

            <div className="text-right flex flex-col justify-between h-[68px]">
              <div className="font-bold text-slate-700">For {shopName}</div>
              <div className="italic border-t border-dashed border-slate-300 pt-1 text-slate-600">
                Authorized Pharmacist / Cashier Signatory
              </div>
            </div>
          </div>
        </div>

        {/* Modal Buttons */}
        <div className="flex justify-end gap-2 no-print print:hidden">
          <button type="button" className="btn btn-outline" onClick={closeModal}>
            Close (Esc)
          </button>
          <button type="button" className="btn btn-primary" onClick={handlePrint}>
            <Printer size={16} /> Print A4 Invoice
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default A4InvoiceModal;
