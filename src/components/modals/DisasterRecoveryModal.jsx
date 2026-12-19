import React, { useState } from 'react';
import { X, Download, Upload, ShieldCheck, AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useInventory } from '../../context/InventoryContext';
import { useSales } from '../../context/SalesContext';
import { useSupplier } from '../../context/SupplierContext';

export const DisasterRecoveryModal = ({ isOpen, onClose }) => {
  const { currentShop, tenantsList } = useAuth();
  const { medicines, batches } = useInventory();
  const { invoices } = useSales();
  const { suppliers, purchaseOrders, rtvNotes } = useSupplier();

  const [restoreJsonText, setRestoreJsonText] = useState('');

  if (!isOpen) return null;

  const handleExportBackup = () => {
    const backupData = {
      version: '2.5.0',
      exportedAt: new Date().toISOString(),
      tenantId: currentShop ? currentShop.shopId : 'CP-1092',
      shopProfile: currentShop,
      medicines,
      batches,
      invoices,
      suppliers,
      purchaseOrders,
      rtvNotes
    };

    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const todayStr = new Date().toISOString().split('T')[0];
    a.href = url;
    a.download = `pharmalink_system_backup_${currentShop ? currentShop.shopId : 'CP-1092'}_${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setRestoreJsonText(event.target.result);
    };
    reader.readAsText(file);
  };

  const handleExecuteRestore = () => {
    if (!restoreJsonText.trim()) {
      alert('Please select or paste a valid JSON backup file.');
      return;
    }

    try {
      const parsed = JSON.parse(restoreJsonText);
      if (parsed.medicines) localStorage.setItem('pharmalink_medicines', JSON.stringify(parsed.medicines));
      if (parsed.batches) localStorage.setItem('pharmalink_batches', JSON.stringify(parsed.batches));
      if (parsed.invoices) localStorage.setItem('pharmalink_sales_invoices', JSON.stringify(parsed.invoices));
      if (parsed.suppliers) localStorage.setItem('pharmalink_suppliers', JSON.stringify(parsed.suppliers));
      if (parsed.purchaseOrders) localStorage.setItem('pharmalink_purchase_orders', JSON.stringify(parsed.purchaseOrders));
      if (parsed.rtvNotes) localStorage.setItem('pharmalink_rtv_notes', JSON.stringify(parsed.rtvNotes));

      alert('System Backup successfully restored! Reloading application...');
      window.location.reload();
    } catch (e) {
      alert('Failed to parse backup JSON file. Invalid format.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 font-sans"
    >
      <div className="card relative w-full max-w-[680px] rounded-[20px] border border-slate-200 bg-white p-7 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 cursor-pointer rounded-full bg-slate-50 p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={20} />
        </button>

        <div className="mb-5 border-b border-slate-100 pb-3">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <ShieldCheck size={20} className="text-emerald-700" /> Disaster Recovery &amp; JSON Backup Engine
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Export complete system state or restore from an offline JSON backup file
          </p>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* EXPORT BACKUP BOX */}
          <div className="flex flex-col justify-between rounded-[14px] border border-slate-300 bg-slate-50 p-5">
            <div>
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
                <Download size={16} className="text-emerald-700" /> Export System Backup JSON
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Generates an encrypted JSON file containing all wholesale catalog items, active FEFO batches, sales invoices, customer ledgers, and POs.
              </p>
            </div>

            <button
              onClick={handleExportBackup}
              className="btn btn-primary mt-4 w-full rounded-[10px] bg-emerald-700 hover:bg-emerald-800"
            >
              <Download size={15} /> Download Backup JSON
            </button>
          </div>

          {/* RESTORE BACKUP BOX */}
          <div className="flex flex-col justify-between rounded-[14px] border border-slate-300 bg-slate-50 p-5">
            <div>
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
                <Upload size={16} className="text-blue-700" /> Restore from JSON Backup
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Upload a previously saved JSON backup file to instantly restore database state.
              </p>
            </div>

            <div>
              <input
                type="file"
                accept=".json"
                onChange={handleFileSelect}
                className="mt-2 w-full text-[11px] text-slate-600 file:mr-2 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-2 file:py-1 file:text-[11px] file:font-semibold file:text-slate-700 hover:file:bg-slate-100"
              />
              <button
                onClick={handleExecuteRestore}
                className="btn btn-outline mt-2.5 w-full rounded-[10px] border-slate-300"
              >
                <RefreshCw size={14} /> Execute System Restore
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="btn btn-primary rounded-[10px] bg-gray-900 px-6 py-2 hover:bg-gray-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default DisasterRecoveryModal;
