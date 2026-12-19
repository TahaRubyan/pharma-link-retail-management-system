import React from 'react';
import { X, Send, CheckCircle, MessageSquare, Phone, DollarSign } from 'lucide-react';

export const WhatsAppCreditModal = ({ isOpen, onClose, customer, saleData, shopName = 'Testing Shop' }) => {
  if (!isOpen || !customer || !saleData) return null;

  const phoneClean = (customer.phone || '').replace(/[^0-9]/g, '');
  const internationalPhone = phoneClean.startsWith('0')
    ? '92' + phoneClean.slice(1)
    : phoneClean.startsWith('92')
    ? phoneClean
    : '92' + phoneClean;

  const itemsText = (saleData.items || [])
    .map((item, idx) => `• ${item.name || item.brandName} (${item.qty} ${item.unitSelection || 'Units'}) — Rs. ${Number(item.total || (item.qty * (item.price || item.boxPrice || 10))).toFixed(2)}`)
    .join('\n');

  const newTotalBalance = (customer.currentBalance || 0) + Number(saleData.netTotal || 0);

  const message = `*${shopName.toUpperCase()} — CREDIT BILL SLIP*\n` +
    `-----------------------------------------\n` +
    `*Customer:* ${customer.name}\n` +
    `*Invoice #:* ${saleData.invoiceNo}\n` +
    `*Date:* ${saleData.date} ${saleData.time || ''}\n` +
    `-----------------------------------------\n` +
    `*ITEMS PURCHASED:*\n${itemsText}\n` +
    `-----------------------------------------\n` +
    `*This Bill Amount Added to Debt:* Rs. ${Number(saleData.netTotal).toFixed(2)}\n` +
    `*Current Outstanding Balance:* Rs. ${newTotalBalance.toFixed(2)}\n` +
    `-----------------------------------------\n` +
    `Thank you for shopping with ${shopName}.`;

  const encodedUrl = `https://api.whatsapp.com/send?phone=${internationalPhone}&text=${encodeURIComponent(message)}`;

  const handleSendWhatsApp = () => {
    window.open(encodedUrl, '_blank');
    onClose();
  };

  return (
    <div className="modal-overlay fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/55 p-4 font-sans backdrop-blur-xs">
      <div className="relative w-full max-w-[480px] rounded-[18px] border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <div className="mb-4 flex items-center gap-2.5 pr-6">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-600">
            <MessageSquare size={20} />
          </div>
          <div>
            <h3 className="m-0 text-[15px] font-extrabold text-slate-900">
              Send Credit Slip on WhatsApp
            </h3>
            <div className="text-[11px] text-slate-500">
              Instantly notify customer of added purchase & current debt balance
            </div>
          </div>
        </div>

        {/* Customer & Bill Summary Card */}
        <div className="mb-4 flex flex-col gap-1.5 rounded-xl border border-green-200 bg-green-50 p-3.5 text-[11.5px]">
          <div className="flex justify-between">
            <span className="font-bold text-green-800">Customer:</span>
            <strong className="text-slate-900">{customer.name}</strong>
          </div>
          <div className="flex justify-between">
            <span className="font-bold text-green-800">WhatsApp Phone:</span>
            <span className="font-mono font-semibold text-slate-900">{customer.phone}</span>
          </div>
          <div className="mt-1 flex justify-between border-t border-dashed border-green-300 pt-1.5">
            <span className="font-bold text-green-800">Bill Added to Khata:</span>
            <strong className="text-sky-600">Rs. {Number(saleData.netTotal).toFixed(2)}</strong>
          </div>
          <div className="flex justify-between">
            <span className="font-bold text-green-800">Total Balance Due:</span>
            <strong className="text-red-600">Rs. {newTotalBalance.toFixed(2)}</strong>
          </div>
        </div>

        {/* Preview of WhatsApp Message */}
        <div className="mb-5">
          <div className="mb-1.5 text-[10.5px] font-bold uppercase text-slate-500">
            Message Preview:
          </div>
          <div className="max-h-[140px] overflow-y-auto whitespace-pre-wrap rounded-[10px] border border-slate-200 bg-slate-50 p-3 font-mono text-[10.5px] leading-snug text-slate-700">
            {message}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-[1.5fr_1fr] gap-2">
          <button
            type="button"
            onClick={handleSendWhatsApp}
            className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[#25D366] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#1fb85a]"
          >
            <Send size={14} /> Send WhatsApp Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-[10px] border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-900 transition-colors hover:bg-slate-50"
          >
            Skip / Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default WhatsAppCreditModal;
