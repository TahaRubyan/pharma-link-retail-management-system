import React, { useState, useMemo } from 'react';
import {
  Package,
  Search,
  Edit,
  Trash2,
  Printer,
  Plus,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import EditPriceModal from '../components/modals/EditPriceModal';
import RetailNewPOModal from '../components/modals/RetailNewPOModal';
import StockInventoryPrintModal from '../components/modals/StockInventoryPrintModal';

export const InventoryPage = () => {
  const { medicines = [], batches = [], setMedicines, updateMedicineDetails, updateBatchDetails } = useInventory();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 50;

  // Modals state
  const [editingEntry, setEditingEntry] = useState(null); // { medicine, batch }
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isNewPOOpen, setIsNewPOOpen] = useState(false);
  const [isPrintStockOpen, setIsPrintStockOpen] = useState(false);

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

  const handleSaveStockItem = (id, updatedData) => {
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
  };

  const handleDeleteMedicine = (id) => {
    if (window.confirm('Are you sure you want to delete this medicine from stock?')) {
      setMedicines((prev) => prev.filter((m) => m.id !== id));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', fontFamily: 'var(--font-sans)' }}>
      {/* HEADER BANNER */}
      <div className="card" style={{ padding: '0.85rem 1.25rem', backgroundColor: '#0284c7', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Package size={22} color="#ffffff" />
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>
              Retail Pharmacy Stock &amp; Inventory
            </h3>
            <p style={{ fontSize: '11px', margin: 0, opacity: 0.9 }}>
              Complete stock directory with batch numbers, physical shelf locations, cost &amp; retail MRP
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ backgroundColor: '#ffffff', color: '#0284c7', padding: '0.35rem 0.75rem', borderRadius: '8px', fontSize: '12px', fontWeight: 800 }}>
            {medicines.length} Products Registered
          </span>

          <button
            onClick={() => setIsNewPOOpen(true)}
            className="btn btn-outline"
            style={{
              backgroundColor: '#ffffff',
              color: '#0284c7',
              border: 'none',
              borderRadius: '8px',
              fontSize: '11px',
              padding: '0.35rem 0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
            }}
            title="Inward new medicine stock / purchase order"
          >
            <Plus size={13} /> Inward New Stock
          </button>

          <button
            onClick={() => setIsPrintStockOpen(true)}
            className="btn btn-outline"
            style={{
              backgroundColor: 'rgba(255,255,255,0.18)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.45)',
              borderRadius: '8px',
              fontSize: '11px',
              padding: '0.35rem 0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              cursor: 'pointer',
              fontWeight: 700
            }}
            title="Export / Print stock inventory catalog to A4 PDF"
          >
            <Printer size={13} /> Export Stock PDF
          </button>
        </div>
      </div>

      {/* SEARCH & FILTER BAR */}
      <div className="card" style={{ padding: '0.75rem 1rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ position: 'relative', width: '380px', maxWidth: '100%' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#0284c7' }} />
          <input
            type="text"
            placeholder="Search by Item Code, Medicine Name, Formula, Batch #, Shelf..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: '100%', padding: '0.45rem 0.75rem 0.45rem 2.3rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '12px' }}>
            <span className="subtext" style={{ fontWeight: 600 }}>Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              style={{ padding: '0.4rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none', cursor: 'pointer' }}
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

          <span className="badge badge-otc" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', fontWeight: 700 }}>
            Showing {filteredMedicines.length} Medicines
          </span>
        </div>
      </div>

      {/* STOCK CATALOG TABLE (11 EXACT COLUMNS) */}
      <div className="card" style={{ padding: '1.25rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
        <div className="table-container">
          <table className="table" style={{ fontSize: '11px' }}>
            <thead>
              <tr>
                <th>Item Code</th>
                <th>Medicine Name</th>
                <th>Formula</th>
                <th>Batch Number</th>
                <th>Drug Type</th>
                <th>Category</th>
                <th>Physical Shelf</th>
                <th style={{ textAlign: 'center' }}>Box Stock</th>
                <th style={{ textAlign: 'right' }}>Cost Price</th>
                <th style={{ textAlign: 'right' }}>Retail MRP</th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMedicines.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '3.5rem 1.5rem', color: '#64748b' }}>
                    {medicines.length === 0 ? (
                      <div style={{ maxWidth: '400px', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem' }}>
                        <Package size={36} color="#0284c7" />
                        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>Stock Catalog is Empty</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          No medicines are currently registered. Click <strong>Inward New Stock</strong> above to add medicines (or load sample data from Settings → Data &amp; System).
                        </div>
                        <button
                          onClick={() => setIsNewPOOpen(true)}
                          className="btn btn-primary"
                          style={{ marginTop: '0.35rem', backgroundColor: '#0284c7', fontSize: '12px', borderRadius: '8px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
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
                    <tr key={med.id || idx}>
                      <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{med.itemCode || med.id}</td>
                      <td style={{ fontWeight: 700 }}>
                        {med.name || med.brandName}
                        {med.manufacturer && <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 400 }}>{med.manufacturer}</div>}
                      </td>
                      <td style={{ color: '#475569' }}>{med.formula || med.genericFormula || '-'}</td>

                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                        {displayBatchNo !== '-' ? (
                          <span style={{ backgroundColor: '#f0f9ff', color: '#0369a1', padding: '0.15rem 0.45rem', borderRadius: '6px', border: '1px solid #bae6fd', fontSize: '10.5px' }}>
                            {displayBatchNo}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '10.5px' }}>Unassigned</span>
                        )}
                      </td>

                      <td>
                        <span className={`badge ${isNarcotic ? 'badge-danger' : med.requiresPrescription ? 'badge-warning' : 'badge-otc'}`}>
                          {isNarcotic ? 'Narcotic' : med.requiresPrescription ? 'Schedule H Rx' : 'OTC'}
                        </span>
                      </td>

                      <td><span className="badge badge-otc">{med.category || 'Tablets'}</span></td>
                      <td>
                        {med.rackLocation ? (
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>📍 {med.rackLocation}</span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '11px' }}>Unassigned</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`badge ${Number(med.boxStock || 0) > 5 ? 'badge-success' : Number(med.boxStock || 0) > 0 ? 'badge-warning' : 'badge-danger'}`}>
                          {med.boxStock !== undefined ? med.boxStock : 0} Boxes
                        </span>
                      </td>

                      <td style={{ textAlign: 'right', fontWeight: 600 }}>Rs. {cost.toFixed(2)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#16a34a' }}>
                        Rs. {price.toFixed(2)}
                        <div style={{ fontSize: '9px', color: '#64748b' }}>Rs. {tabPrice.toFixed(2)}/tab</div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'center' }}>
                          <button
                            onClick={() => { setEditingEntry({ medicine: med, batch: medBatch }); setIsEditModalOpen(true); }}
                            className="btn btn-outline"
                            style={{ fontSize: '11px', padding: '0.2rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                            title="Edit Medicine, Batch #, Price & Shelf"
                          >
                            <Edit size={11} /> Edit
                          </button>
                          <button
                            onClick={() => handleDeleteMedicine(med.id)}
                            style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '0.2rem' }}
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 0.5rem 0 0.5rem', borderTop: '1px solid #f1f5f9', marginTop: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ fontSize: '11px', color: '#64748b' }}>
              Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredMedicines.length)} of {filteredMedicines.length} Medicines
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="btn btn-outline"
                style={{ fontSize: '11px', padding: '0.25rem 0.65rem', borderRadius: '6px', opacity: currentPage <= 1 ? 0.5 : 1, cursor: currentPage <= 1 ? 'not-allowed' : 'pointer' }}
              >
                Previous
              </button>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#0f172a' }}>
                Page {currentPage} of {totalPages}
              </span>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="btn btn-outline"
                style={{ fontSize: '11px', padding: '0.25rem 0.65rem', borderRadius: '6px', opacity: currentPage >= totalPages ? 0.5 : 1, cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer' }}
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
