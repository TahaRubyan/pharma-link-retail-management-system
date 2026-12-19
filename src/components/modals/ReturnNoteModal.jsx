import React, { useState, useEffect } from 'react';
import { FileText, Printer, Check, ArrowLeft, Building2 } from 'lucide-react';
import Modal from '../common/Modal';
import { useSupplier } from '../../context/SupplierContext';
import { STORE_INFO } from '../../data/mockData';

export const ReturnNoteModal = ({ isOpen, onClose, item }) => {
  const { suppliers } = useSupplier();
  const [mode, setMode] = useState('edit'); // 'edit' | 'preview'

  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [returnQty, setReturnQty] = useState(0);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [debitNoteNumber, setDebitNoteNumber] = useState('');

  useEffect(() => {
    if (item) {
      setReturnQty(item.quantity || 0);
      setDebitNoteNumber(`DN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
      
      // Pre-select supplier if item has supplier name
      if (item.supplier && suppliers) {
        const found = suppliers.find(s => s.name.toLowerCase().includes(item.supplier.toLowerCase()));
        if (found) {
          setSelectedSupplierId(found.id);
        } else if (suppliers.length > 0) {
          setSelectedSupplierId(suppliers[0].id);
        }
      } else if (suppliers && suppliers.length > 0) {
        setSelectedSupplierId(suppliers[0].id);
      }
    }
    setMode('edit');
  }, [item, suppliers]);

  if (!isOpen || !item) return null;

  const currentSupplier = suppliers?.find(s => s.id === selectedSupplierId) || suppliers?.[0] || {
    name: item.supplier || 'Authorized Distributor',
    contactPerson: 'Distributor Representative',
    phone: '-',
    gstin: '-',
    address: 'Warehouse / Supply Depot'
  };

  const unitPrice = item.purchasePrice || (item.mrp ? item.mrp * 0.7 : 0);
  const totalValueLoss = (Number(returnQty) || 0) * unitPrice;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'edit' ? "Supplier Return Note Builder" : "Debit Note Preview"}
      subtitle={mode === 'edit' ? `Prepare debit return note for batch ${item.batchNumber}` : `Debit Note #${debitNoteNumber}`}
      icon={FileText}
      maxWidth={mode === 'edit' ? "600px" : "750px"}
    >
      {mode === 'edit' ? (
        <div className="flex flex-col gap-5">
          {/* Target Product Summary */}
          <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="text-[15px] font-extrabold text-slate-900">
              {item.productName}
            </div>
            <div className="text-[13px] text-slate-500">
              Batch #: <strong className="font-mono text-slate-700">{item.batchNumber}</strong> | Expiry: {item.expiryDate} ({item.daysRemaining} days left)
            </div>
            <div className="text-[13px] text-slate-500">
              Available Stock Qty: {item.quantity} units | Purchase Rate: Rs. {unitPrice.toFixed(2)}
            </div>
          </div>

          {/* Supplier Selection */}
          <div>
            <label className="mb-1.5 block text-[13px] font-bold text-slate-800">
              Select Distributor / Supplier *
            </label>
            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
            >
              {suppliers?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.gstin})
                </option>
              ))}
            </select>
          </div>

          {/* Quantity & Reason */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-slate-800">
                Return Quantity (Units) *
              </label>
              <input
                type="number"
                min="1"
                max={item.quantity}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
                value={returnQty}
                onChange={(e) => setReturnQty(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-slate-800">
                Estimated Cost Value Loss
              </label>
              <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[15px] font-extrabold text-red-800">
                Rs. {totalValueLoss.toFixed(2)}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-bold text-slate-800">
              Return Reason
            </label>
            <input
              type="text"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
              placeholder="e.g. Near Expiry Quarantine & Supplier Return"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-bold text-slate-800">
              Additional Notes
            </label>
            <textarea
              className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
              rows="2"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Courier tracking # or Credit note reference..."
            />
          </div>

          {/* Action Buttons */}
          <div className="mt-2 flex justify-end gap-3">
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-gray-800"
              onClick={() => setMode('preview')}
            >
              <FileText size={16} /> Generate Debit Note Preview
            </button>
          </div>
        </div>
      ) : (
        /* Printable Debit Note Mode */
        <div className="flex flex-col gap-5">
          <div
            id="printable-debit-note"
            className="rounded-lg border-2 border-black bg-white p-6 font-sans text-black"
          >
            {/* Header */}
            <div className="mb-4 border-b-2 border-black pb-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black uppercase tracking-wide">
                    {STORE_INFO.name}
                  </h2>
                  <p className="my-0.5 text-xs">{STORE_INFO.address}</p>
                  <p className="text-xs">
                    <strong>DL Numbers:</strong> {STORE_INFO.dlNumber} | <strong>GSTIN:</strong> {STORE_INFO.gstin}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-lg font-black text-red-800">SUPPLIER DEBIT NOTE</div>
                  <div className="font-mono text-sm font-bold">#{debitNoteNumber}</div>
                  <div className="mt-0.5 text-xs">Date: {new Date().toISOString().split('T')[0]}</div>
                </div>
              </div>
            </div>

            {/* Supplier Meta */}
            <div className="mb-4 grid grid-cols-2 gap-4 rounded border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  Debit Issued To (Distributor):
                </div>
                <div className="mt-0.5 text-sm font-extrabold">{currentSupplier.name}</div>
                <div>{currentSupplier.address}</div>
                <div>Phone: {currentSupplier.phone} | Email: {currentSupplier.email}</div>
                <div><strong>GSTIN:</strong> {currentSupplier.gstin}</div>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  Return Audit Reference:
                </div>
                <div className="mt-0.5"><strong>Reason:</strong> {reason}</div>
                <div><strong>Pharmacist in Charge:</strong> {STORE_INFO.pharmacistInCharge}</div>
                {notes && <div><strong>Notes:</strong> {notes}</div>}
              </div>
            </div>

            {/* Items Table */}
            <table className="mb-6 w-full border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-black bg-slate-100 text-left">
                  <th className="p-2">S.No</th>
                  <th className="p-2">Medicine Description</th>
                  <th className="p-2">Batch #</th>
                  <th className="p-2">Expiry Date</th>
                  <th className="p-2 text-right">Return Qty</th>
                  <th className="p-2 text-right">Purchase Rate (Rs.)</th>
                  <th className="p-2 text-right">Total Debit (Rs.)</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="p-2">1</td>
                  <td className="p-2 font-bold">
                    {item.productName}
                    <div className="text-[11px] font-normal text-slate-500">{item.category}</div>
                  </td>
                  <td className="p-2 font-mono font-bold">{item.batchNumber}</td>
                  <td className="p-2">{item.expiryDate}</td>
                  <td className="p-2 text-right font-bold">{returnQty} units</td>
                  <td className="p-2 text-right">Rs. {unitPrice.toFixed(2)}</td>
                  <td className="p-2 text-right font-extrabold">Rs. {totalValueLoss.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>

            {/* Total & Signatures */}
            <div className="mt-4 flex items-start justify-between gap-4 border-t-2 border-black pt-4">
              <div className="max-w-[350px] text-xs">
                <p className="font-bold">Terms & Conditions:</p>
                <p className="text-slate-600">
                  Amount credited to our account against supplier credit note or adjusted against future invoice payments.
                </p>
              </div>

              <div className="text-right">
                <div className="text-sm text-slate-500">Total Amount Claimed</div>
                <div className="text-xl font-black text-red-800">
                  Rs. {totalValueLoss.toFixed(2)}
                </div>
                <div className="mt-10 border-t border-black pt-1 text-xs font-bold">
                  For {STORE_INFO.name}<br />(Authorized Signatory)
                </div>
              </div>
            </div>
          </div>

          {/* Modal Action Buttons */}
          <div className="no-print flex items-center justify-between">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              onClick={() => setMode('edit')}
            >
              <ArrowLeft size={16} /> Back to Edit
            </button>

            <div className="flex gap-3">
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                onClick={onClose}
              >
                Close
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-gray-800"
                onClick={handlePrint}
              >
                <Printer size={16} /> Print Debit Note
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default ReturnNoteModal;
