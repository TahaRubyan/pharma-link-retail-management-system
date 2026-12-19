import React, { useState, useEffect } from 'react';
import { X, Edit, CheckCircle } from 'lucide-react';

export const EditPriceModal = ({ isOpen, medicine, batch = null, onClose, onSave }) => {
  const [itemCode, setItemCode] = useState('');
  const [name, setName] = useState('');
  const [formula, setFormula] = useState('');
  const [category, setCategory] = useState('Tablets');
  const [drugType, setDrugType] = useState('OTC'); // 'OTC' | 'RX' | 'NARCOTIC'
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [boxStock, setBoxStock] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [boxSellingPrice, setBoxSellingPrice] = useState('');
  const [rackLocation, setRackLocation] = useState('');

  useEffect(() => {
    if (medicine) {
      const b = batch || {};
      setItemCode(medicine.itemCode || '');
      setName(medicine.name || medicine.brandName || '');
      setFormula(medicine.formula || medicine.genericFormula || '');
      setCategory(medicine.category || 'Tablets');
      if (medicine.controlledType === 'Narcotic') {
        setDrugType('NARCOTIC');
      } else if (medicine.requiresPrescription) {
        setDrugType('RX');
      } else {
        setDrugType('OTC');
      }
      setBatchNo(b.batchNo || b.batchNumber || medicine.batchNo || medicine.batchNumber || '');
      setExpiryDate(b.expiryDate || medicine.expiryDate || '');
      setBoxStock(String(medicine.boxStock !== undefined ? medicine.boxStock : (b.boxStock !== undefined ? b.boxStock : 0)));
      setPurchaseCost(String(medicine.purchaseCost !== undefined ? medicine.purchaseCost : (medicine.purchasePriceBox !== undefined ? medicine.purchasePriceBox : (b.purchasePriceBox || 0))));
      setBoxSellingPrice(String(medicine.boxSellingPrice !== undefined ? medicine.boxSellingPrice : (medicine.boxPrice !== undefined ? medicine.boxPrice : (medicine.price || 0))));
      setRackLocation(medicine.rackLocation || b.rackLocation || '');
    }
  }, [medicine, batch, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!medicine) return;
    const selling = Math.max(0, Number(boxSellingPrice) || 0);
    const cost = Math.max(0, Number(purchaseCost) || 0);
    const stock = Math.max(0, Number(boxStock) || 0);
    const tabsPerBox = Number(medicine.tabletsPerBox || 100);
    const stripsPerBox = Number(medicine.stripsPerBox || 10);

    onSave(medicine.id, {
      batchId: batch?.id || null,
      medicineId: medicine.id,
      itemCode: itemCode.trim() || medicine.itemCode,
      name: name.trim() || medicine.name,
      brandName: name.trim() || medicine.brandName || medicine.name,
      formula: formula.trim(),
      genericFormula: formula.trim(),
      category: category || 'Tablets',
      controlledType: drugType === 'NARCOTIC' ? 'Narcotic' : 'None',
      requiresPrescription: drugType === 'RX' || drugType === 'NARCOTIC',
      batchNo: batchNo.trim(),
      batchNumber: batchNo.trim(),
      expiryDate: expiryDate.trim() || medicine.expiryDate || '2028-12-31',
      boxStock: stock,
      totalTabletsAvailable: stock * tabsPerBox,
      tabletsPerBox: tabsPerBox,
      purchaseCost: cost,
      purchasePriceBox: cost,
      boxSellingPrice: selling,
      boxPrice: selling,
      price: selling,
      stripPrice: stripsPerBox > 0 ? Number((selling / stripsPerBox).toFixed(2)) : selling,
      pricePerTablet: tabsPerBox > 0 ? Number((selling / tabsPerBox).toFixed(2)) : selling,
      rackLocation: rackLocation.trim(),
    });
    onClose();
  };

  if (!isOpen || !medicine) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 font-sans"
    >
      <div className="card relative max-h-[90vh] w-full max-w-[580px] overflow-y-auto rounded-[18px] border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 cursor-pointer rounded-full bg-slate-50 p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          title="Close Modal"
        >
          <X size={18} />
        </button>

        <div className="mb-4 border-b border-slate-100 pb-2.5">
          <h3 className="m-0 flex items-center gap-1.5 text-base font-extrabold text-sky-600">
            <Edit size={17} className="text-sky-600" /> Edit Stock Item &amp; Batch Details
          </h3>
          <p className="mt-0.5 text-[11.5px] text-slate-500">
            {medicine.name || medicine.brandName} • Item Code: <strong className="text-slate-800">{medicine.itemCode || medicine.id}</strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-[1fr_2fr] gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-900">
                Item Code *:
              </label>
              <input
                type="text"
                value={itemCode}
                onChange={(e) => setItemCode(e.target.value)}
                placeholder="e.g. 1001"
                className="w-full rounded-[9px] border border-sky-600 bg-sky-50 px-2.5 py-2 font-mono text-[12.5px] font-extrabold text-slate-900 outline-none focus:ring-2 focus:ring-sky-500/20"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-900">
                Medicine Name *:
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Panadol 500mg"
                className="w-full rounded-[9px] border border-slate-300 px-2.5 py-2 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-[1.5fr_1fr_1fr] gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Generic Formula:
              </label>
              <input
                type="text"
                value={formula}
                onChange={(e) => setFormula(e.target.value)}
                placeholder="e.g. Paracetamol 500mg"
                className="w-full rounded-[9px] border border-slate-300 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-sky-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Drug Type:
              </label>
              <select
                value={drugType}
                onChange={(e) => setDrugType(e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-sky-600"
              >
                <option value="OTC">OTC</option>
                <option value="RX">Schedule H Rx</option>
                <option value="NARCOTIC">Narcotic</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Category:
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-sky-600"
              >
                <option value="Tablets">Tablets</option>
                <option value="Capsules">Capsules</option>
                <option value="Syrups">Syrups</option>
                <option value="Injections">Injections</option>
                <option value="Effervescent">Effervescent</option>
                <option value="Soluble Tablets">Soluble Tablets</option>
                <option value="Drops / Ointment">Drops / Ointment</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Batch Number:
              </label>
              <input
                type="text"
                value={batchNo}
                onChange={(e) => setBatchNo(e.target.value)}
                placeholder="e.g. B26-PAN-01"
                className="w-full rounded-[9px] border border-slate-300 px-2.5 py-2 font-mono text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Expiry Date:
              </label>
              <input
                type="text"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                placeholder="YYYY-MM-DD or MM-YYYY"
                className="w-full rounded-[9px] border border-slate-300 px-2.5 py-2 font-mono text-xs text-slate-900 outline-none focus:border-sky-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Physical Shelf:
              </label>
              <input
                type="text"
                placeholder="e.g. Shelf A-1"
                value={rackLocation}
                onChange={(e) => setRackLocation(e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-sky-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Box Stock *:
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={boxStock}
                onChange={(e) => setBoxStock(e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 px-2.5 py-2 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Cost Price / Box (Rs.) *:
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 px-2.5 py-2 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Retail MRP / Box (Rs.) *:
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={boxSellingPrice}
                onChange={(e) => setBoxSellingPrice(e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 px-2.5 py-2 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>
          </div>

          <div className="mt-1.5 flex gap-3 border-t border-slate-100 pt-3">
            <button type="button" onClick={onClose} className="btn btn-outline flex-1 rounded-[10px]">
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary flex-[2] rounded-[10px] bg-sky-600 hover:bg-sky-700"
            >
              <CheckCircle size={15} /> Save Stock Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditPriceModal;
