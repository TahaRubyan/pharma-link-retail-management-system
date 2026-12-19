import React, { useState, useEffect } from 'react';
import { X, Layers, Calendar, DollarSign, Package, MapPin, CheckCircle } from 'lucide-react';

export const EditBatchModal = ({ isOpen, medicine, batch, onClose, onSave }) => {
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [boxStock, setBoxStock] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [boxPrice, setBoxPrice] = useState('');
  const [rackLocation, setRackLocation] = useState('');

  useEffect(() => {
    if (medicine || batch) {
      const b = batch || {};
      const currentBatchNo = b.batchNo || b.batchNumber || medicine?.batchNo || medicine?.batchNumber || '';
      const currentExpiry = b.expiryDate || medicine?.expiryDate || '12-2028';
      const currentStock = b.boxStock !== undefined ? b.boxStock : (medicine?.boxStock !== undefined ? medicine.boxStock : 10);
      const currentCost = b.purchaseCost !== undefined ? b.purchaseCost : (b.purchasePriceBox !== undefined ? b.purchasePriceBox : (medicine?.purchaseCost !== undefined ? medicine.purchaseCost : (medicine?.boxCost || 0)));
      const currentPrice = b.boxPrice !== undefined ? b.boxPrice : (b.boxSellingPrice !== undefined ? b.boxSellingPrice : (medicine?.boxSellingPrice !== undefined ? medicine.boxSellingPrice : (medicine?.boxPrice || currentCost)));
      const currentRack = b.rackLocation || medicine?.rackLocation || '';

      setBatchNo(currentBatchNo);
      setExpiryDate(currentExpiry);
      setBoxStock(String(currentStock));
      setPurchaseCost(String(currentCost));
      setBoxPrice(String(currentPrice));
      setRackLocation(currentRack);
    }
  }, [medicine, batch, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!batchNo.trim()) {
      alert('Batch Number is compulsory. Please enter a valid batch lot number.');
      return;
    }

    if (typeof onSave === 'function') {
      onSave(batch?.id || medicine?.id, {
        batchId: batch?.id,
        medicineId: medicine?.id,
        batchNo: batchNo.trim(),
        batchNumber: batchNo.trim(),
        expiryDate: expiryDate.trim() || '12-2028',
        boxStock: Math.max(0, Number(boxStock) || 0),
        purchaseCost: Math.max(0, Number(purchaseCost) || 0),
        boxPrice: Math.max(0, Number(boxPrice) || 0),
        boxSellingPrice: Math.max(0, Number(boxPrice) || 0),
        rackLocation: rackLocation.trim(),
      });
    }
    onClose();
  };

  if (!isOpen || (!medicine && !batch)) return null;

  const medName = medicine?.name || medicine?.brandName || batch?.medicineName || 'Medicine';
  const medCode = medicine?.itemCode || medicine?.id || batch?.itemCode || '-';
  const formula = medicine?.formula || medicine?.genericFormula || '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 font-sans"
    >
      <div className="card relative w-full max-w-[520px] rounded-[18px] border border-slate-200 bg-white p-7 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 cursor-pointer rounded-full bg-slate-50 p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <div className="mb-5 border-b border-slate-100 pb-2.5">
          <h3 className="flex items-center gap-1.5 text-[17px] font-extrabold text-sky-600">
            <Layers size={18} className="text-sky-600" /> Edit Batch Details &amp; Lot Number
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {medName} {formula ? `(${formula})` : ''} • Item Code: <strong className="text-slate-800">{medCode}</strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-900">
              Batch Number / Lot # (Strict PO Match) *:
            </label>
            <input
              type="text"
              value={batchNo}
              onChange={(e) => setBatchNo(e.target.value)}
              placeholder="e.g. EN-2602, B-334, LOT-981"
              className="w-full rounded-[10px] border-2 border-sky-600 bg-sky-50 px-3 py-2 font-mono text-[13px] font-extrabold text-slate-900 outline-none focus:ring-2 focus:ring-sky-500/20"
              required
              autoFocus
            />
            <span className="mt-1 block text-[10.5px] text-sky-600">
              This batch number will appear identically in Stock, POS billing, and on generated A4/Thermal invoices.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Expiry Date (MM-YYYY) *:
              </label>
              <input
                type="text"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                placeholder="MM-YYYY e.g. 12-2028"
                className="w-full rounded-[10px] border border-slate-300 px-3 py-2 font-mono text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Available Box Stock *:
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={boxStock}
                onChange={(e) => setBoxStock(e.target.value)}
                className="w-full rounded-[10px] border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Purchase Cost / Box (Rs.) *:
              </label>
              <input
                type="number"
                step="any"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                className="w-full rounded-[10px] border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Trade Base Rate / Price (Rs.) *:
              </label>
              <input
                type="number"
                step="any"
                value={boxPrice}
                onChange={(e) => setBoxPrice(e.target.value)}
                className="w-full rounded-[10px] border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Physical Shelf / Rack Location:
            </label>
            <input
              type="text"
              value={rackLocation}
              onChange={(e) => setRackLocation(e.target.value)}
              placeholder="e.g. Rack B-04 / Shelf 2"
              className="w-full rounded-[10px] border border-slate-300 px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600"
            />
          </div>

          <div className="mt-2 flex justify-end gap-2.5 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-outline rounded-lg px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-5 py-2 text-xs font-bold hover:bg-sky-700"
            >
              <CheckCircle size={14} /> Update Batch &amp; Sync
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditBatchModal;
