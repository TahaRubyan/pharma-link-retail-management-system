import React, { useState, useEffect } from 'react';
import { X, Edit3, Percent, DollarSign, CheckCircle } from 'lucide-react';

export const EditLineDiscountTaxModal = ({ isOpen, item, availableStock, onClose, onSave }) => {
  const getItemDefaultRate = (it) => {
    if (!it) return 0;
    if (it.boxPrice !== undefined && it.boxPrice !== null && !isNaN(Number(it.boxPrice))) return Number(it.boxPrice);
    if (it.price !== undefined && it.price !== null && !isNaN(Number(it.price))) return Number(it.price);
    if (it.unitPrice !== undefined && it.unitPrice !== null && !isNaN(Number(it.unitPrice))) return Number(it.unitPrice);
    if (it.purchaseCost !== undefined && it.purchaseCost !== null && !isNaN(Number(it.purchaseCost))) return Number(it.purchaseCost);
    if (it.purchasePriceBox !== undefined && it.purchasePriceBox !== null && !isNaN(Number(it.purchasePriceBox))) return Number(it.purchasePriceBox);
    return 0;
  };

  const stockLimit = availableStock !== undefined
    ? Number(availableStock)
    : (item?.availableStock !== undefined ? Number(item.availableStock) : 999999);

  const [qty, setQty] = useState(item?.qty || item?.quantity || 1);
  const [rate, setRate] = useState(getItemDefaultRate(item));
  const [discPercent, setDiscPercent] = useState(item?.discountPercent || 0);
  const [saleTaxPercent, setSaleTaxPercent] = useState(item?.saleTaxPercent !== undefined ? item.saleTaxPercent : 0);
  const [advTaxPercent, setAdvTaxPercent] = useState(item?.advTaxPercent !== undefined ? item.advTaxPercent : 0);

  useEffect(() => {
    if (item) {
      setQty(item.qty || item.quantity || 1);
      setRate(getItemDefaultRate(item));
      setDiscPercent(item.discountPercent || 0);
      setSaleTaxPercent(item.saleTaxPercent !== undefined ? item.saleTaxPercent : 0);
      setAdvTaxPercent(item.advTaxPercent !== undefined ? item.advTaxPercent : 0);
    }
  }, [item, isOpen]);

  const parsedQty = Math.max(1, Number(qty) || 1);
  const parsedRate = Number(rate) || 0;
  const grossAmount = parsedQty * parsedRate;

  const discAmount = (grossAmount * (Number(discPercent) || 0)) / 100;
  const taxableAmount = Math.max(0, grossAmount - discAmount);
  const saleTaxAmount = (taxableAmount * (Number(saleTaxPercent) || 0)) / 100;
  const advTaxAmount = (taxableAmount * (Number(advTaxPercent) || 0)) / 100;
  const netItemTotal = taxableAmount + saleTaxAmount + advTaxAmount;

  const handleSave = (e) => {
    e.preventDefault();
    if (stockLimit < 999999 && parsedQty > stockLimit) {
      alert(`Cannot enter quantity ${parsedQty}. Only ${stockLimit} box(es) available in active stock. Overselling is blocked.`);
      return;
    }

    onSave({
      ...item,
      qty: parsedQty,
      quantity: parsedQty,
      availableStock: stockLimit,
      boxPrice: parsedRate,
      price: parsedRate,
      discountPercent: Number(discPercent) || 0,
      discount: discAmount,
      saleTaxPercent: Number(saleTaxPercent) || 0,
      salesTax18: saleTaxAmount,
      advTaxPercent: Number(advTaxPercent) || 0,
      advTax05: advTaxAmount,
      netTotal: netItemTotal,
      total: netItemTotal,
    });
    onClose();
  };

  if (!isOpen || !item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 font-sans"
    >
      <div className="card relative w-full max-w-[540px] rounded-[18px] border border-slate-200 bg-white p-7 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 cursor-pointer rounded-full bg-slate-50 p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <div className="mb-5 border-b border-slate-100 pb-2.5">
          <h3 className="flex items-center gap-1.5 text-[17px] font-extrabold text-slate-900">
            <Edit3 size={18} className="text-sky-600" /> Edit Line Item Discount &amp; Tax Rates
          </h3>
          <p className="mt-0.5 text-xs font-semibold text-sky-600">
            {item.itemCode || item.id || 'MED-101'} / {item.name || item.brandName} ({item.batchNo || item.batchNumber || 'B26-Pan-01'})
          </p>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                <span>Box Quantity:</span>
                {stockLimit < 999999 && (
                  <span className="font-bold text-sky-600">In Stock: {stockLimit}</span>
                )}
              </label>
              <input
                type="number"
                min="1"
                max={stockLimit < 999999 ? stockLimit : undefined}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full rounded-[10px] border border-slate-300 px-3 py-2 text-[13px] font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Rate per Box (Rs.):
              </label>
              <input
                type="number"
                step="any"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-full rounded-[10px] border border-slate-300 px-3 py-2 text-[13px] font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-[10px] border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-xs font-bold text-slate-700">Gross Amount:</span>
            <span className="text-sm font-extrabold text-slate-900">Rs. {grossAmount.toFixed(2)}</span>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Item Discount %:
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="any"
                value={discPercent}
                onChange={(e) => setDiscPercent(e.target.value)}
                className="flex-1 rounded-[10px] border border-slate-300 px-3 py-2 text-[13px] font-bold text-slate-900 outline-none focus:border-sky-600"
              />
              <span className="min-w-[100px] text-right text-xs font-bold text-red-600">
                - Rs. {discAmount.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Sale Tax %:
                </label>
                <div className="flex gap-1">
                  {[18, 19, 0].map(rateVal => (
                    <button
                      key={rateVal}
                      type="button"
                      onClick={() => setSaleTaxPercent(rateVal)}
                      className={`cursor-pointer rounded border px-1.5 py-0.5 text-[9.5px] font-bold transition-colors ${
                        Number(saleTaxPercent) === rateVal
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {rateVal}%
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="any"
                  value={saleTaxPercent}
                  onChange={(e) => setSaleTaxPercent(e.target.value)}
                  className="w-[60px] rounded-lg border border-slate-300 p-2 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                />
                <span className="text-[11px] font-bold text-sky-600">
                  +Rs. {saleTaxAmount.toFixed(2)}
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Adv Tax (0.5% – Editable):
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="any"
                  value={advTaxPercent}
                  onChange={(e) => setAdvTaxPercent(e.target.value)}
                  className="w-[60px] rounded-lg border border-slate-300 p-2 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                />
                <span className="text-[11px] font-bold text-green-600">
                  +Rs. {advTaxAmount.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* NET ITEM TOTAL LARGE BLUE BOX */}
          <div className="mt-1 flex items-center justify-between rounded-xl bg-sky-600 px-5 py-3.5 text-white">
            <span className="text-[13px] font-extrabold tracking-wider">NET ITEM TOTAL:</span>
            <span className="text-lg font-extrabold">Rs. {netItemTotal.toFixed(2)}</span>
          </div>

          <div className="mt-2 flex gap-3">
            <button type="button" onClick={onClose} className="btn btn-outline flex-1 rounded-[10px]">
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary flex-[2] rounded-[10px] bg-sky-600 hover:bg-sky-700"
            >
              <CheckCircle size={15} /> Save Item Updates
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditLineDiscountTaxModal;
