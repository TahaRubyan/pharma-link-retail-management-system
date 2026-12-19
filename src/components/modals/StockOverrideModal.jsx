import React, { useState, useEffect } from 'react';
import { Edit, ShieldAlert, Check, Lock } from 'lucide-react';
import Modal from '../common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useInventory } from '../../context/InventoryContext';
import { useCart } from '../../context/CartContext';

export const StockOverrideModal = ({ isOpen, onClose, product, batch }) => {
  const { permissions } = useAuth();
  const { updateBatchStock } = useInventory();
  const { addToast } = useCart();

  const [newQuantity, setNewQuantity] = useState('');
  const [reason, setReason] = useState('Physical Stock Count Adjustment');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (batch) {
      setNewQuantity(batch.quantity !== undefined ? String(batch.quantity) : '0');
    }
  }, [batch]);

  if (!isOpen) return null;

  // RBAC Access Check Guard
  if (!permissions.canOverrideStock) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Stock Override - Access Denied"
        icon={ShieldAlert}
        maxWidth="480px"
      >
        <div className="p-4 text-center text-red-700">
          <Lock size={48} className="mx-auto mb-4 opacity-80" />
          <h4 className="mb-2 text-lg font-extrabold">
            Admin Authorization Required
          </h4>
          <p className="mb-6 text-[13.5px] text-slate-500">
            Cashiers are not permitted to manually override batch stock levels. Please contact the Managing Pharmacist or Administrator.
          </p>
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </Modal>
    );
  }

  if (!product || !batch) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const qtyVal = Math.max(0, parseInt(newQuantity, 10) || 0);

    updateBatchStock(product.id, batch.batchNumber, qtyVal);

    if (addToast) {
      addToast(
        'Stock Adjusted',
        `Batch ${batch.batchNumber} stock updated from ${batch.quantity} to ${qtyVal} units.`,
        'success'
      );
    }

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Admin Stock Override Audit"
      subtitle={`Adjust stock for ${product.name} (Batch: ${batch.batchNumber})`}
      icon={Edit}
      maxWidth="540px"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* Info Box */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5">
          <div className="text-sm font-bold text-slate-900">
            {product.name}
          </div>
          <div className="text-[13px] text-slate-500">
            Batch #: <strong className="font-mono text-slate-700">{batch.batchNumber}</strong> | Expiry: {batch.expiryDate}
          </div>
          <div className="text-[13px] text-slate-500">
            Current System Qty: <strong className="text-sky-600">{batch.quantity} units</strong>
          </div>
        </div>

        {/* Form Fields */}
        <div>
          <label className="mb-1.5 block text-[13px] font-bold text-slate-800">
            New Stock Quantity (Units) *
          </label>
          <input
            type="number"
            min="0"
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            value={newQuantity}
            onChange={(e) => setNewQuantity(e.target.value)}
            placeholder="Enter physical count quantity"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[13px] font-bold text-slate-800">
            Reason for Adjustment *
          </label>
          <select
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            <option value="Physical Stock Count Adjustment">Physical Stock Count Adjustment</option>
            <option value="Damaged / Broken Vials">Damaged / Broken Vials</option>
            <option value="Expired Goods Removal">Expired Goods Removal</option>
            <option value="Supplier Return Inward">Supplier Return Inward</option>
            <option value="Other Audit Correction">Other Audit Correction</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[13px] font-bold text-slate-800">
            Audit Notes / Remarks
          </label>
          <textarea
            className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            rows="3"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add verification notes or invoice references for auditor records..."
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
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-gray-800"
          >
            <Check size={16} /> Confirm Stock Override
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default StockOverrideModal;
