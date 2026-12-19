import React from 'react';
import { Package, Layers, MapPin, AlertCircle, Edit, Lock } from 'lucide-react';
import Modal from '../common/Modal';
import Badge from '../common/Badge';
import { useAuth } from '../../context/AuthContext';

export const BatchDetailDrawer = ({ isOpen, onClose, product, onOpenOverride }) => {
  const { isAdmin, isCashier, permissions } = useAuth();

  if (!product) return null;

  const totalStock = (product.batches || []).reduce((sum, b) => sum + (b.quantity || 0), 0);
  const activeBatches = (product.batches || []).filter((b) => b.quantity > 0);

  const getDaysRemaining = (expiryDateStr) => {
    if (!expiryDateStr) return 0;
    const today = new Date('2026-08-01');
    const exp = new Date(expiryDateStr);
    return Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Batches for ${product.name}`}
      subtitle={`Master Catalog SKU: ${product.id} | Generic: ${product.genericName}`}
      icon={Layers}
      maxWidth="780px"
    >
      <div className="flex flex-col gap-5">
        {/* Product Meta Header Card */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-lg font-extrabold text-slate-900">
                {product.name}
              </div>
              <div className="mt-0.5 text-[13px] text-slate-500">
                {product.genericName} • Manufacturer: {product.manufacturer || 'N/A'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {product.isScheduleH ? (
                <Badge type="rx" />
              ) : (
                <span className="badge bg-slate-100 text-slate-500">
                  OTC Medicine
                </span>
              )}
              <span className="badge border border-sky-200 bg-sky-50 text-sky-700">
                HSN: {product.hsnCode || '3004'}
              </span>
              <span className="badge bg-slate-100 text-slate-700">
                GST: {product.gstPercentage || 12}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3 border-t border-dashed border-slate-200 pt-3">
            <div>
              <span className="block text-[11.5px] text-slate-500">
                Storage Location
              </span>
              <Badge type="location" label={product.location || 'Rack Unassigned'} />
            </div>

            <div>
              <span className="block text-[11.5px] text-slate-500">
                Total Catalog Stock
              </span>
              <span
                className={`text-[15px] font-extrabold ${
                  totalStock <= product.minStockLevel ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {totalStock} units
              </span>
            </div>

            <div>
              <span className="block text-[11.5px] text-slate-500">
                Min Threshold Level
              </span>
              <span className="text-sm font-bold text-slate-900">
                {product.minStockLevel} units
              </span>
            </div>

            <div>
              <span className="block text-[11.5px] text-slate-500">
                Active Batches
              </span>
              <span className="text-sm font-bold text-sky-600">
                {activeBatches.length} / {product.batches?.length || 0} Available
              </span>
            </div>
          </div>
        </div>

        {/* Batches Table */}
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[15px] font-bold text-slate-900">
              Available Stock Batches (FEFO Sorted)
            </h4>
            <span className="text-xs text-slate-500">
              Earliest expiring batches are dispatched first in POS
            </span>
          </div>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Batch #</th>
                  <th>Expiry Date</th>
                  <th>Expiry Status</th>
                  <th>MRP (Rs.)</th>
                  <th>Purchase Price</th>
                  <th>Stock Qty</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(!product.batches || product.batches.length === 0) ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      No stock batches found for this medicine.
                    </td>
                  </tr>
                ) : (
                  product.batches.map((b, idx) => {
                    const daysLeft = getDaysRemaining(b.expiryDate);
                    return (
                      <tr key={`${b.batchNumber}-${idx}`}>
                        <td className="font-mono font-bold text-slate-900">
                          {b.batchNumber}
                        </td>
                        <td className="font-semibold">{b.expiryDate}</td>
                        <td>
                          <Badge type="expiry" daysRemaining={daysLeft} expiryDate={b.expiryDate} />
                        </td>
                        <td className="font-bold">Rs. {Number(b.mrp).toFixed(2)}</td>
                        <td>
                          {isAdmin ? (
                            <span className="font-semibold text-slate-900">
                              Rs. {Number(b.purchasePrice).toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">
                              🔒 Locked
                            </span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`font-extrabold ${
                              b.quantity === 0 ? 'text-red-600' : 'text-slate-900'
                            }`}
                          >
                            {b.quantity} units
                          </span>
                        </td>
                        <td>
                          {permissions.canOverrideStock ? (
                            <button
                              className="btn btn-outline inline-flex items-center gap-1.5 px-2 py-1 text-[11.5px]"
                              onClick={() => {
                                onClose();
                                if (onOpenOverride) onOpenOverride(product, b);
                              }}
                            >
                              <Edit size={12} /> Override
                            </button>
                          ) : (
                            <button
                              className="btn btn-outline cursor-not-allowed px-2 py-1 text-[11.5px] opacity-50"
                              disabled
                            >
                              <Lock size={12} /> Locked
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            className="btn btn-outline bg-slate-100 text-slate-700 hover:bg-slate-200"
            onClick={onClose}
          >
            Close Drawer
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default BatchDetailDrawer;
