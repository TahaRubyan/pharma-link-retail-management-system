import React from 'react';
import { X, Printer, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useAuth, formatDateDDMMYYYY } from '../../context/AuthContext';

export const PrintExpiryReportModal = ({ isOpen, items = [], onClose }) => {
  const { currentShop } = useAuth();
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="modal-overlay fixed inset-0 bg-slate-900/45 backdrop-blur-[3px] flex items-center justify-center z-[1000] font-sans p-4">
      <div className="card w-full max-w-[840px] p-7 bg-white rounded-[18px] relative shadow-[0_20px_40px_-15px_rgba(15,23,42,0.25)] border border-slate-200 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label="Close expiry report"
          title="Close report"
          className="no-print print:hidden absolute right-5 top-5 bg-slate-50 border-0 cursor-pointer p-1 rounded-full hover:bg-slate-100 transition-colors"
        >
          <X size={18} className="text-slate-500" />
        </button>

        <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-[17px] font-extrabold flex items-center gap-1.5 text-red-600 m-0">
              <AlertTriangle size={18} className="text-red-600" /> Pakistan Pharmacy Expiry Radar & Loss Control Audit Report
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-0">
              {currentShop ? currentShop.shopName : 'TESTING SHOP'} | Generated Date: {formatDateDDMMYYYY(new Date())}
            </p>
          </div>

          <button onClick={handlePrint} className="btn btn-primary rounded-[10px] text-xs bg-red-600 hover:bg-red-700 mr-8">
            <Printer size={15} /> Print Expiry Report PDF
          </button>
        </div>

        {/* REPORT TABLE */}
        <div className="table-container mb-5">
          <table className="table text-[11px]">
            <thead>
              <tr>
                <th>Sr.</th>
                <th>Medicine Trade Name</th>
                <th>Generic Formula</th>
                <th>Batch #</th>
                <th>Rack Location</th>
                <th>Expiry Date</th>
                <th>Status / Days Left</th>
                <th className="text-center">Box Stock</th>
                <th className="text-right">Box MRP (Rs.)</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={idx}>
                  <td>{idx + 1}</td>
                  <td className="font-bold">{item.tradeName || item.name || item.brandName}</td>
                  <td className="text-slate-600">{item.genericFormula || item.formula}</td>
                  <td className="font-mono">{item.batchNo || item.batchNumber}</td>
                  <td>{item.rackLocation || 'Rack B-03 / Shelf 1'}</td>
                  <td className="font-mono">{item.expiryDate}</td>
                  <td>
                    <span className="badge badge-danger">
                      ⚠️ {item.daysLeft || '47 Days Left (<= 6 Months)'}
                    </span>
                  </td>
                  <td className="text-center font-bold">{item.boxStock || 10} Boxes</td>
                  <td className="text-right font-bold">Rs. {Number(item.boxPrice || item.price || 350).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end no-print print:hidden">
          <button onClick={onClose} className="btn btn-primary py-2 px-6 rounded-[10px] bg-gray-900 hover:bg-gray-800">
            Close Report
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrintExpiryReportModal;
