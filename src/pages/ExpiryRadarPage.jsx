import React, { useState, useMemo } from 'react';
import { 
  AlertTriangle, 
  Printer, 
  RotateCcw, 
  Search, 
  Calendar, 
  Package,
  ShieldAlert
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import PrintExpiryReportModal from '../components/modals/PrintExpiryReportModal';

export const ExpiryRadarPage = () => {
  const { batches = [], medicines = [], markItemAsRTV } = useInventory();
  const { user } = useAuth();
  const [filterTab, setFilterTab] = useState('ALL'); // 'ALL' | 'NEAR' | 'EXPIRED'
  const [searchQuery, setSearchQuery] = useState('');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const handleReturnToVendor = (item) => {
    const defaultTabs = (item.boxStock || 1) * 200;
    const confirmMsg = `Return Batch ${item.batchNo} of "${item.tradeName}" to Vendor (RTV)?\n\nExpiry: ${item.expiryDate} (<= 6 Months Wholesale Rule)\nStock: ${item.boxStock} Boxes\n\nThis will remove it from active stock and queue an RTV claim in the Vendor Returns ledger.`;
    if (window.confirm(confirmMsg)) {
      if (typeof markItemAsRTV === 'function') {
        markItemAsRTV(item.id || item.batchNo, defaultTabs, `Wholesale Expiry Rule: ${item.expiryDate} (<= 6 Months)`, user?.name || 'Testing Admin');
      }
      alert(`Success! Batch ${item.batchNo} has been quarantined and dispatched to Vendor RTV queue.`);
    }
  };

  const atRiskItems = useMemo(() => {
    const now = new Date();
    const sixMonthsFromNow = new Date();
    sixMonthsFromNow.setMonth(now.getMonth() + 6);

    const items = [];
    batches.forEach((b) => {
      if (!b.expiryDate) return;
      let expDate;
      if (b.expiryDate.includes('-')) {
        const parts = b.expiryDate.split('-');
        if (parts[0].length === 2 && parts[1].length === 4) {
          // MM-YYYY
          expDate = new Date(Number(parts[1]), Number(parts[0]) - 1, 28);
        } else if (parts[0].length === 4) {
          // YYYY-MM
          expDate = new Date(b.expiryDate);
        }
      } else if (b.expiryDate.includes('/')) {
        const parts = b.expiryDate.split('/');
        if (parts[0].length === 2 && parts[1].length === 4) {
          // MM/YYYY
          expDate = new Date(Number(parts[1]), Number(parts[0]) - 1, 28);
        }
      }

      if (!expDate) return;

      const diffTime = expDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      const isExpired = diffDays <= 0;

      if (expDate <= sixMonthsFromNow) {
        const med = medicines.find((m) => m.id === b.medicineId);
        items.push({
          id: b.id || b.batchNumber,
          tradeName: med?.name || med?.brandName || b.medicineName || 'Medicine',
          genericFormula: med?.genericName || med?.genericFormula || '',
          batchNo: b.batchNumber || b.batchNo || 'LOT-01',
          rackLocation: med?.rackLocation || b.shelfLocation || 'Main Storage',
          expiryDate: b.expiryDate,
          daysLeft: isExpired ? `Expired ${Math.abs(diffDays)} Days Ago` : `${diffDays} Days Left (<= 6 Months)`,
          boxStock: b.boxStock || b.quantity || 0,
          boxPrice: b.boxPrice || b.boxMrp || b.mrp || 0,
          isExpired,
        });
      }
    });

    return items;
  }, [batches, medicines]);

  const nearCount = useMemo(() => atRiskItems.filter(i => !i.isExpired).length, [atRiskItems]);
  const expiredCount = useMemo(() => atRiskItems.filter(i => i.isExpired).length, [atRiskItems]);

  const displayedItems = useMemo(() => {
    let items = atRiskItems;
    if (filterTab === 'NEAR') items = items.filter((i) => !i.isExpired);
    if (filterTab === 'EXPIRED') items = items.filter((i) => i.isExpired);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      items = items.filter(
        (i) =>
          i.tradeName.toLowerCase().includes(q) ||
          i.genericFormula.toLowerCase().includes(q) ||
          i.batchNo.toLowerCase().includes(q) ||
          i.rackLocation.toLowerCase().includes(q)
      );
    }
    return items;
  }, [atRiskItems, filterTab, searchQuery]);

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* TOP BANNER */}
      <div className="px-5 py-3.5 bg-sky-600 text-white rounded-2xl shadow-xs flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldAlert size={22} className="text-white shrink-0" />
          <div>
            <h3 className="text-base font-extrabold m-0">
              Pharmacy Expiry Radar & Loss Control Center
            </h3>
            <p className="text-[11px] m-0 text-white/90">
              Track near-expiry batches (≤ 6 months), quarantine expired stock & generate audit reports
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setIsPrintModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-sky-50 text-sky-600 border-none rounded-[10px] text-xs font-bold px-3.5 py-2 cursor-pointer shadow-xs transition-colors"
          >
            <Printer size={14} /> Print Expiry Report PDF
          </button>
          <span className="bg-red-600 text-white px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold">
            {atRiskItems.length} At-Risk Batches
          </span>
        </div>
      </div>

      {/* 3 FILTER TABS + SEARCH BAR */}
      <div className="px-4 py-3 bg-white border border-slate-200 rounded-2xl shadow-xs flex justify-between items-center flex-wrap gap-3">
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setFilterTab('ALL')}
            className={`inline-flex items-center justify-center text-[11px] font-semibold rounded-lg px-3 py-1.5 border cursor-pointer transition-colors ${
              filterTab === 'ALL'
                ? 'bg-gray-900 text-white border-transparent shadow-xs'
                : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
            }`}
          >
            All At-Risk Items ({atRiskItems.length})
          </button>
          <button
            onClick={() => setFilterTab('NEAR')}
            className={`inline-flex items-center justify-center text-[11px] font-semibold rounded-lg px-3 py-1.5 border cursor-pointer transition-colors ${
              filterTab === 'NEAR'
                ? 'bg-gray-900 text-white border-transparent shadow-xs'
                : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Expiring in ≤ 6 Months ({nearCount})
          </button>
          <button
            onClick={() => setFilterTab('EXPIRED')}
            className={`inline-flex items-center justify-center text-[11px] font-semibold rounded-lg px-3 py-1.5 border border-red-300 cursor-pointer transition-colors ${
              filterTab === 'EXPIRED'
                ? 'bg-red-600 text-white shadow-xs'
                : 'bg-transparent text-red-600 hover:bg-red-50'
            }`}
          >
            Already Expired ({expiredCount})
          </button>
        </div>

        <div className="relative w-full sm:w-[320px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-600 pointer-events-none" />
          <input
            type="text"
            placeholder="Search Medicine, Formula, Batch, Rack..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full py-1.5 pr-2.5 pl-9 rounded-lg border border-slate-300 text-[11px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
          />
        </div>
      </div>

      {/* TABLE */}
      <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3.5">
          <div className="text-[13px] font-extrabold text-red-600">
            - Medicines Expiry & Audit Schedule (≤ 6 Months & Expired)
          </div>
          <span className="text-[10px] font-extrabold text-red-600 uppercase tracking-wider">
            CRITICAL EXPIRY LIST
          </span>
        </div>

        <div className="w-full overflow-x-auto border border-slate-200 rounded-2xl bg-white">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr>
                <th className="w-8 bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Sr.</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Medicine Trade Name</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Generic Formula</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Batch #</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Rack Location</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Expiry Date</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Status / Days Left</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider text-center">Box Stock</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider text-right">Box MRP (Rs.)</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider text-center">Vendor Return Action</th>
              </tr>
            </thead>
            <tbody className="[&>tr:last-child>td]:border-b-0">
              {displayedItems.length === 0 ? (
                <tr>
                  <td colSpan="10" className="text-center p-12 text-slate-500 border-b border-slate-200">
                    No matching items found.
                  </td>
                </tr>
              ) : (
                displayedItems.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900">{idx + 1}</td>
                    <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 font-bold">{item.tradeName}</td>
                    <td className="px-4 py-3.5 border-b border-slate-200 text-slate-600">{item.genericFormula}</td>
                    <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 font-mono">{item.batchNo}</td>
                    <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900">📍 {item.rackLocation}</td>
                    <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 font-mono">{item.expiryDate}</td>
                    <td className="px-4 py-3.5 border-b border-slate-200">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold leading-tight uppercase tracking-wider ${
                          item.isExpired
                            ? 'bg-red-50 text-red-500'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        ⚠️ {item.daysLeft}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 text-center font-bold">{item.boxStock} Boxes</td>
                    <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 text-right font-bold">Rs. {item.boxPrice.toFixed(2)}</td>
                    <td className="px-4 py-3.5 border-b border-slate-200 text-center">
                      <button
                        type="button"
                        onClick={() => handleReturnToVendor(item)}
                        className="text-[10.5px] px-2.5 py-1 bg-white hover:bg-red-50 text-red-600 border border-red-300 rounded-md font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        title="Quarantine batch and return to vendor"
                      >
                        <RotateCcw size={12} /> Return to Vendor (RTV)
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PRINT EXPORT MODAL */}
      {isPrintModalOpen && (
        <PrintExpiryReportModal
          isOpen={isPrintModalOpen}
          items={displayedItems}
          onClose={() => setIsPrintModalOpen(false)}
        />
      )}
    </div>
  );
};

export default ExpiryRadarPage;
