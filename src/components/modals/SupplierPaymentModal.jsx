import React, { useState } from 'react';
import { X, DollarSign, CreditCard, CheckCircle } from 'lucide-react';
import { useSupplier } from '../../context/SupplierContext';

export const SupplierPaymentModal = ({ isOpen, supplier, onClose }) => {
  const { recordSupplierPayment } = useSupplier();
  const [amount, setAmount] = useState(supplier?.outstandingDebt || supplier?.pendingBalance || '');
  const [paymentMode, setPaymentMode] = useState('Bank Transfer');
  const [reference, setReference] = useState(`PAY-${Date.now().toString().slice(-4)}`);

  if (!isOpen || !supplier) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (typeof recordSupplierPayment === 'function') {
      recordSupplierPayment(supplier.id, Number(amount) || 0, paymentMode, reference);
    }
    alert(`Payment of Rs. ${Number(amount).toLocaleString('en-PK')} recorded for ${supplier.name || supplier.companyName}!`);
    onClose();
  };

  return (
    <div className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-4 font-sans backdrop-blur-xs">
      <div className="relative w-full max-w-[480px] rounded-[18px] border border-slate-200 bg-white p-7 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 rounded-full bg-slate-50 p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <div className="mb-5 border-b border-slate-100 pb-2.5 pr-8">
          <h3 className="flex items-center gap-1.5 text-[17px] font-bold text-green-600">
            <DollarSign size={18} className="text-green-600" /> Settle Supplier Account Debt ($ Pay)
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {supplier.name || supplier.companyName} — Outstanding: Rs. {Number(supplier.outstandingDebt || supplier.pendingBalance || 0).toLocaleString('en-PK')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Payment Amount (Rs.) *:
            </label>
            <input
              type="number"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-sm font-extrabold text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Payment Mode:
            </label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-full cursor-pointer rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="Bank Transfer">Bank Transfer (Direct Deposit)</option>
              <option value="Cheque">Bank Cheque</option>
              <option value="Cash">Cash Settlement</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Transaction Reference / Slip #:
            </label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="w-full rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="mt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex flex-1 items-center justify-center rounded-[10px] border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex flex-2 items-center justify-center gap-1.5 rounded-[10px] bg-green-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-green-700"
            >
              <CheckCircle size={15} /> Record Supplier Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SupplierPaymentModal;
