import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Package,
  Search,
  Edit,
  Trash2,
  Printer,
  Plus,
  FileSpreadsheet,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import { useTableKeyboardNav } from '../hooks/useTableKeyboardNav';
import EditPriceModal from '../components/modals/EditPriceModal';
import RetailNewPOModal from '../components/modals/RetailNewPOModal';
import ExcelStockImportModal from '../components/modals/ExcelStockImportModal';
import StockInventoryPrintModal from '../components/modals/StockInventoryPrintModal';

export const InventoryPage = () => {
  const { medicines = [], batches = [], setMedicines, updateMedicineDetails, updateBatchDetails, addAuditLog } = useInventory();
  const { isAdmin, user } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 50;

  // Modals state
  const [editingEntry, setEditingEntry] = useState(null); // { medicine, batch }
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isNewPOOpen, setIsNewPOOpen] = useState(false);
  const [isExcelImportOpen, setIsExcelImportOpen] = useState(false);
  const [excelImportSeed, setExcelImportSeed] = useState({ supplier: '', invoiceNo: '', date: '' });
  const [isPrintStockOpen, setIsPrintStockOpen] = useState(false);

  const searchInputRef = useRef(null);

  useEffect(() => {
    const onFocusSearch = () => {
      if (searchInputRef.current) searchInputRef.current.focus();
    };
    window.addEventListener('pharmalink:focus-search', onFocusSearch);
    return () => window.removeEventListener('pharmalink:focus-search', onFocusSearch);
  }, []);

  // Filtered Catalog Items
  const filteredMedicines = useMemo(() => {
    return medicines.filter((m) => {
      if (selectedCategory !== 'ALL' && m.category !== selectedCategory) return false;
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase().trim();
        return (
          (m.name && m.name.toLowerCase().includes(q)) ||
          (m.brandName && m.brandName.toLowerCase().includes(q)) ||
          (m.formula && m.formula.toLowerCase().includes(q)) ||
          (m.genericFormula && m.genericFormula.toLowerCase().includes(q)) ||
          (m.itemCode && m.itemCode.toString().toLowerCase().includes(q)) ||
          (m.batchNo && m.batchNo.toLowerCase().includes(q)) ||
          (m.rackLocation && m.rackLocation.toLowerCase().includes(q)) ||
          (m.manufacturer && m.manufacturer.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [medicines, selectedCategory, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredMedicines.length / ITEMS_PER_PAGE));
  const paginatedMedicines = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredMedicines.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredMedicines, currentPage]);

  const anyModalOpen = isEditModalOpen || isNewPOOpen || isExcelImportOpen || isPrintStockOpen;
  const { activeIndex, setActiveIndex } = useTableKeyboardNav(paginatedMedicines.length, {
    isDisabled: anyModalOpen,
    onEnter: (idx) => {
      const med = paginatedMedicines[idx];
      if (!med) return;
      const medBatch = batches.find((b) => b.medicineId === med.id || (med.itemCode && b.itemCode === med.itemCode)) || {};
      setEditingEntry({ medicine: med, batch: medBatch });
      setIsEditModalOpen(true);
    },
    onPrevGroup: () => setCurrentPage((p) => Math.max(1, p - 1)),
    onNextGroup: () => setCurrentPage((p) => Math.min(totalPages, p + 1)),
  });

  const handleSaveStockItem = (id, updatedData) => {
    const existing = medicines.find((m) => m.id === id);
    if (typeof updateMedicineDetails === 'function') {
      updateMedicineDetails(id, updatedData);
    } else {
      setMedicines((prev) =>
        prev.map((m) => (m.id === id ? { ...m, ...updatedData } : m))
      );
    }
    if (typeof updateBatchDetails === 'function' && (updatedData.batchId || updatedData.batchNo)) {
      updateBatchDetails(updatedData.batchId || id, updatedData);
    }
    if (typeof addAuditLog === 'function') {
      const performer = user?.name || user?.username || 'Store Admin';
      addAuditLog(
        'Stock & Price Adjusted',
        existing?.name || updatedData.name || id,
        `Updated stock/rate: Box Stock=${updatedData.boxStock ?? existing?.boxStock ?? 0}, Cost=Rs. ${updatedData.purchaseCost ?? existing?.purchaseCost ?? 0}, MRP=Rs. ${updatedData.boxSellingPrice ?? updatedData.boxPrice ?? existing?.boxSellingPrice ?? 0}.`,
        'EDIT',
        performer
      );
    }
  };

  const handleDeleteMedicine = (id) => {
    const existing = medicines.find((m) => m.id === id);
    if (window.confirm('Are you sure you want to delete this medicine from stock?')) {
      setMedicines((prev) => prev.filter((m) => m.id !== id));
      if (typeof addAuditLog === 'function') {
        const performer = user?.name || user?.username || 'Store Admin';
        addAuditLog(
          'Medicine Removed from Catalog',
          existing?.name || id,
          `Deleted catalog item (Code: ${existing?.itemCode || '-'}, Remaining Stock: ${existing?.boxStock ?? 0} boxes).`,
          'DELETE',
          performer
        );
      }
    }
  };

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* HEADER BANNER */}
      <div className="px-5 py-3.5 bg-sky-600 text-white rounded-2xl shadow-xs flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <Package size={22} className="text-white shrink-0" />
          <div>
            <h3 className="text-base font-extrabold m-0">
              Retail Pharmacy Stock &amp; Inventory
            </h3>
            <p className="text-[11px] m-0 text-white/90">
              Complete stock directory with batch numbers, physical shelf locations, cost &amp; retail MRP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="bg-white text-sky-600 px-3 py-1.5 rounded-lg text-xs font-extrabold">
            {medicines.length} Products Registered
          </span>

          <button
            onClick={() => setIsNewPOOpen(true)}
            className="bg-white hover:bg-sky-50 text-sky-600 border-none rounded-lg text-[11px] px-3 py-1.5 inline-flex items-center gap-1.5 font-bold cursor-pointer shadow-xs transition-colors"
            title="Inward new medicine stock / purchase order"
          >
            <Plus size={13} /> Inward New Stock
          </button>

          {isAdmin && (
            <button
              onClick={() => {
                setExcelImportSeed({ supplier: '', invoiceNo: '', date: '' });
                setIsExcelImportOpen(true);
              }}
              className="bg-emerald-500 hover:bg-emerald-600 text-white border border-emerald-400 rounded-lg text-[11px] px-3 py-1.5 inline-flex items-center gap-1.5 font-bold cursor-pointer shadow-xs transition-colors"
              title="Bulk import 50+ stock items from Excel (.xlsx / .xls / .csv) with interactive tally verification"
            >
              <FileSpreadsheet size={13} /> Import Excel
            </button>
          )}

          <button
            onClick={() => setIsPrintStockOpen(true)}
            className="bg-white/20 hover:bg-white/30 text-white border border-white/45 rounded-lg text-[11px] px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer font-bold transition-colors"
            title="Export / Print stock inventory catalog to A4 PDF"
          >
            <Printer size={13} /> Export Stock PDF
          </button>
        </div>
      </div>

      {/* SEARCH & FILTER BAR */}
      <div className="px-4 py-3 bg-white border border-slate-200 rounded-2xl shadow-xs flex items-center justify-between flex-wrap gap-3">
        <div className="relative w-full sm:w-[380px] max-w-full">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-600 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search by Item Code, Medicine Name, Formula, Batch #, Shelf... (Alt+S)"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full py-2 pr-3 pl-9 rounded-[10px] border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-semibold">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="py-1.5 px-2.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 outline-none focus:border-sky-600 cursor-pointer"
            >
              <option value="ALL">ALL Categories</option>
              <option value="Tablets">Tablets</option>
              <option value="Capsules">Capsules</option>
              <option value="Syrups">Syrups</option>
              <option value="Injections">Injections</option>
              <option value="Effervescent">Effervescent</option>
              <option value="Soluble Tablets">Soluble Tablets</option>
            </select>
          </div>

          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] leading-tight uppercase tracking-wider bg-blue-50 text-blue-700 font-bold">
            Showing {filteredMedicines.length} Medicines
          </span>
        </div>
      </div>

      {/* STOCK CATALOG TABLE (11 EXACT COLUMNS) */}
      <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
        <div className="w-full overflow-x-auto border border-slate-200 rounded-2xl bg-white">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Item Code</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Medicine Name</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Formula</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Batch Number</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Drug Type</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Category</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Physical Shelf</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider text-center">Box Stock</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider text-right">Cost Price</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider text-right">Retail MRP</th>
                <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="[&>tr:last-child>td]:border-b-0">
              {filteredMedicines.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center py-14 px-6 text-slate-500 border-b border-slate-200">
                    {medicines.length === 0 ? (
                      <div className="max-w-[400px] mx-auto flex flex-col items-center gap-2.5">
                        <Package size={36} className="text-sky-600" />
                        <div className="text-sm font-extrabold text-slate-900">Stock Catalog is Empty</div>
                        <div className="text-xs text-slate-500">
                          No medicines are currently registered. Click <strong>Inward New Stock</strong> above to add medicines (or load sample data from Settings → Data &amp; System).
                        </div>
                        <button
                          onClick={() => setIsNewPOOpen(true)}
                          className="mt-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs rounded-lg px-3.5 py-2 inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                        >
                          <Plus size={13} /> Inward New Stock
                        </button>
                      </div>
                    ) : (
                      'No medicines match the search criteria.'
                    )}
                  </td>
                </tr>
              ) : (
                paginatedMedicines.map((med, idx) => {
                  const cost = Number(med.purchaseCost !== undefined ? med.purchaseCost : (med.purchasePriceBox !== undefined ? med.purchasePriceBox : (med.boxCost || 0)));
                  const price = Number(med.boxSellingPrice !== undefined ? med.boxSellingPrice : (med.boxPrice !== undefined ? med.boxPrice : (med.price || cost)));
                  const tabs = Number(med.tabletsPerBox || 200);
                  const tabPrice = Number(med.pricePerTablet || (tabs > 0 ? (price / tabs) : 0));
                  const isNarcotic = med.controlledType === 'Narcotic';

                  const medBatch = batches.find((b) => b.medicineId === med.id || (med.itemCode && b.itemCode === med.itemCode) || (b.medicineId && b.medicineId.toLowerCase() === (med.name || '').toLowerCase())) || {};
                  const displayBatchNo = med.batchNo || med.batchNumber || medBatch.batchNo || medBatch.batchNumber || '-';

                  return (
                    <tr
                      key={med.id || idx}
                      onClick={() => setActiveIndex(idx)}
                      className={`cursor-pointer transition-colors ${
                        idx === activeIndex ? 'bg-sky-50/80 ring-1 ring-inset ring-sky-400' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 font-bold font-mono">{med.itemCode || med.id}</td>
                      <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 font-bold">
                        {med.name || med.brandName}
                        {med.manufacturer && <div className="text-[10px] text-slate-500 font-normal">{med.manufacturer}</div>}
                      </td>
                      <td className="px-4 py-3.5 border-b border-slate-200 text-slate-600">{med.formula || med.genericFormula || '-'}</td>

                      <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 font-mono font-bold">
                        {displayBatchNo !== '-' ? (
                          <span className="bg-sky-50 text-sky-700 px-2 py-0.5 rounded-md border border-sky-200 text-[10.5px]">
                            {displayBatchNo}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-[10.5px]">Unassigned</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 border-b border-slate-200">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold leading-tight uppercase tracking-wider ${
                            isNarcotic
                              ? 'bg-red-50 text-red-500'
                              : med.requiresPrescription
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isNarcotic ? 'Narcotic' : med.requiresPrescription ? 'Schedule H Rx' : 'OTC'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 border-b border-slate-200">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold leading-tight uppercase tracking-wider bg-slate-100 text-slate-700">
                          {med.category || 'Tablets'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 border-b border-slate-200">
                        {med.rackLocation ? (
                          <span className="font-semibold text-slate-900">📍 {med.rackLocation}</span>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 border-b border-slate-200 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold leading-tight uppercase tracking-wider ${
                            Number(med.boxStock || 0) > 5
                              ? 'bg-emerald-50 text-emerald-700'
                              : Number(med.boxStock || 0) > 0
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-red-50 text-red-500'
                          }`}
                        >
                          {med.boxStock !== undefined ? med.boxStock : 0} Boxes
                        </span>
                      </td>

                      <td className="px-4 py-3.5 border-b border-slate-200 text-slate-900 text-right font-semibold">Rs. {cost.toFixed(2)}</td>
                      <td className="px-4 py-3.5 border-b border-slate-200 text-right font-bold text-green-600">
                        Rs. {price.toFixed(2)}
                        <div className="text-[9px] text-slate-500">Rs. {tabPrice.toFixed(2)}/tab</div>
                      </td>
                      <td className="px-4 py-3.5 border-b border-slate-200 text-center">
                        <div className="flex gap-1.5 justify-center items-center">
                          <button
                            onClick={() => { setEditingEntry({ medicine: med, batch: medBatch }); setIsEditModalOpen(true); }}
                            className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 font-semibold rounded-lg text-[11px] px-2 py-1 inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title="Edit Medicine, Batch #, Price & Shelf"
                          >
                            <Edit size={11} /> Edit
                          </button>
                          <button
                            onClick={() => handleDeleteMedicine(med.id)}
                            className="bg-transparent border-none text-red-600 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer p-1 transition-colors"
                            title="Delete Medicine"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION NAVIGATION CONTROLS */}
        {filteredMedicines.length > ITEMS_PER_PAGE && (
          <div className="flex items-center justify-between pt-3 px-2 border-t border-slate-100 mt-3 flex-wrap gap-2">
            <div className="text-[11px] text-slate-500">
              Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredMedicines.length)} of {filteredMedicines.length} Medicines
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 font-semibold text-[11px] px-2.5 py-1 rounded-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              <span className="text-[11px] font-bold text-slate-900">
                Page {currentPage} of {totalPages}
              </span>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 font-semibold text-[11px] px-2.5 py-1 rounded-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* UNIFIED EDIT MEDICINE & BATCH MODAL */}
      {isEditModalOpen && editingEntry && (
        <EditPriceModal
          isOpen={isEditModalOpen}
          medicine={editingEntry.medicine}
          batch={editingEntry.batch}
          onClose={() => { setIsEditModalOpen(false); setEditingEntry(null); }}
          onSave={handleSaveStockItem}
        />
      )}

      {/* INWARD STOCK PO MODAL */}
      {isNewPOOpen && (
        <RetailNewPOModal
          isOpen={isNewPOOpen}
          onClose={() => setIsNewPOOpen(false)}
          onOpenExcelImport={(seed) => {
            setIsNewPOOpen(false);
            setExcelImportSeed(seed || { supplier: '', invoiceNo: '', date: '' });
            setIsExcelImportOpen(true);
          }}
        />
      )}

      {/* BULK EXCEL STOCK IMPORT & TALLY MODAL (ADMIN ONLY) */}
      {isAdmin && isExcelImportOpen && (
        <ExcelStockImportModal
          isOpen={isExcelImportOpen}
          onClose={() => setIsExcelImportOpen(false)}
          initialSupplier={excelImportSeed.supplier}
          initialInvoiceNo={excelImportSeed.invoiceNo}
          initialDate={excelImportSeed.date}
        />
      )}

      {/* STOCK INVENTORY PRINT / PDF EXPORT MODAL */}
      {isPrintStockOpen && (
        <StockInventoryPrintModal
          isOpen={isPrintStockOpen}
          onClose={() => setIsPrintStockOpen(false)}
          medicines={filteredMedicines}
          batches={batches}
          isRetail={true}
        />
      )}
    </div>
  );
};

export default InventoryPage;
