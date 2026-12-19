import React, { useState } from 'react';
import { X, RotateCcw, Truck, Package, AlertTriangle, Printer, CheckCircle } from 'lucide-react';
import { useSupplier } from '../../context/SupplierContext';
import { useInventory } from '../../context/InventoryContext';

export const RTVModal = ({ isOpen, onClose }) => {
  const { suppliers = [], createRTVNote } = useSupplier();
  const { medicines = [], batches = [], markItemAsRTV } = useInventory();

  const [selectedSupplierName, setSelectedSupplierName] = useState(suppliers[0]?.name || '');
  const [selectedBatchNumber, setSelectedBatchNumber] = useState(batches[0]?.batchNumber || batches[0]?.batchNo || '');
  const [returnedBoxes, setReturnedBoxes] = useState('');
  const [agreedRefund, setAgreedRefund] = useState('');
  const [reason, setReason] = useState('');

  if (!isOpen) return null;

  const currentSupplier = suppliers.find((s) => s.name === selectedSupplierName) || suppliers[0];
  const currentBatch = batches.find((b) => (b.batchNumber || b.batchNo) === selectedBatchNumber) || batches[0];
  const currentMed = medicines.find((m) => m.id === currentBatch?.medicineId) || medicines[0];

  const totalCreditVal = Number(agreedRefund || 0) * (Number(returnedBoxes) || 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    const rtvNote = {
      rtvNumber: `RTV-${Date.now().toString().slice(-6)}`,
      supplierName: selectedSupplierName,
      batchNo: selectedBatchNumber,
      brandName: currentMed?.name || currentMed?.brandName || 'Medicine',
      reason: reason || 'Near Expiry Stock Return to Distributor',
      boxesReturned: Number(returnedBoxes) || 1,
      refundAmount: totalCreditVal,
      date: new Date().toISOString().split('T')[0],
      status: 'APPROVED',
    };

    createRTVNote(rtvNote);
    if (currentBatch) {
      markItemAsRTV(currentBatch.id || currentBatch.batchNumber, Number(returnedBoxes) || 1, reason);
    }

    alert(`RTV Debit Note ${rtvNote.rtvNumber} created! Rs. ${totalCreditVal.toFixed(2)} credited to ${selectedSupplierName} balance.`);
    window.print();
    onClose();
  };

  return (
    <div className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-4 font-sans backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-[640px] overflow-y-auto rounded-[18px] border border-slate-200 bg-white p-7 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="no-print absolute top-5 right-5 rounded-full bg-slate-50 p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <div className="mb-5 border-b border-slate-100 pb-2.5 pr-8">
          <h3 className="flex items-center gap-1.5 text-[17px] font-bold text-red-600">
            <RotateCcw size={18} className="text-red-600" /> Return Near-Expiry Stock to Distributor (RTV Debit Note)
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Ref #: RTV-{Date.now().toString().slice(-4)} | Deducts inventory & credits supplier ledger balance
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Select Pharmaceutical Distributor / Supplier *:
            </label>
            <select
              value={selectedSupplierName}
              onChange={(e) => setSelectedSupplierName(e.target.value)}
              className="w-full cursor-pointer rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
              required
            >
              {suppliers.map((s, idx) => (
                <option key={idx} value={s.name}>
                  {s.name} (Balance Due: Rs. {Number(s.pendingBalance || 0).toLocaleString()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Select Near-Expiry / Target Inventory Batch *:
            </label>
            <select
              value={selectedBatchNumber}
              onChange={(e) => setSelectedBatchNumber(e.target.value)}
              className="w-full cursor-pointer rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            >
              {batches.map((b, idx) => {
                const med = medicines.find((m) => m.id === b.medicineId);
                return (
                  <option key={idx} value={b.batchNumber || b.batchNo}>
                    {med?.name || med?.brandName || 'Medicine'} — Batch: {b.batchNumber || b.batchNo} (Exp: {b.expiryDate}) | Available: {b.boxStock || 0} Boxes
                  </option>
                );
              })}
            </select>
          </div>

          {/* 3 STATUS BADGES */}
          <div className="grid grid-cols-3 gap-2 rounded-[10px] border border-orange-200 bg-orange-50 px-3.5 py-2.5">
            <div>
              <div className="text-[10px] font-bold text-orange-800">SELECTED MEDICINE:</div>
              <div className="text-xs font-bold text-orange-950">{currentMed?.name || currentMed?.brandName || 'No Medicine'}</div>
            </div>

            <div>
              <div className="text-[10px] font-bold text-orange-800">BATCH & EXPIRY:</div>
              <div className="text-xs font-bold text-orange-950">{currentBatch ? `${currentBatch.batchNumber || currentBatch.batchNo} (${currentBatch.expiryDate})` : 'None'}</div>
            </div>

            <div>
              <div className="text-[10px] font-bold text-orange-800">STOCK AVAILABLE:</div>
              <div className="text-xs font-bold text-orange-950">{currentBatch?.boxStock !== undefined ? `${currentBatch.boxStock} Boxes` : '0 Boxes'}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Returned Boxes Quantity *:
              </label>
              <input
                type="number"
                min="1"
                placeholder="e.g. 5"
                max={currentBatch?.boxStock || 100}
                value={returnedBoxes}
                onChange={(e) => setReturnedBoxes(e.target.value)}
                className="w-full rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Agreed Refund / Credit Amount (Rs.) *:
              </label>
              <input
                type="number"
                step="any"
                placeholder="e.g. 2400"
                value={agreedRefund}
                onChange={(e) => setAgreedRefund(e.target.value)}
                className="w-full rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reason for Return / Debit Note Notes:
            </label>
            <input
              type="text"
              placeholder="e.g. Near Expiry Stock Return to Distributor"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          {/* TOTAL CREDIT VALUE PINK BOX */}
          <div className="mt-1 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-5 py-3.5">
            <span className="text-xs font-extrabold text-rose-800">TOTAL RTV DEBIT NOTE CREDIT VALUE:</span>
            <span className="text-lg font-extrabold text-rose-600">Rs. {totalCreditVal.toFixed(2)}</span>
          </div>

          <div className="no-print mt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex flex-1 items-center justify-center rounded-[10px] border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex flex-2 items-center justify-center gap-1.5 rounded-[10px] bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-rose-700"
            >
              <CheckCircle size={15} /> [Process RTV & Print Debit Note PDF]
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RTVModal;
