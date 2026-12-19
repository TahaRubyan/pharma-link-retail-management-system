import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { X, Printer, Package, Building, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth, formatDateDDMMYYYY } from '../../context/AuthContext';

export const StockInventoryPrintModal = ({ isOpen, onClose, medicines = [], batches = [], isRetail = false }) => {
  const { currentShop } = useAuth();
  const [mountReady, setMountReady] = useState(false);
  const mountElRef = useRef(null);

  useEffect(() => {
    const el = document.getElementById('a4-print-mount');
    if (el) {
      mountElRef.current = el;
      setMountReady(true);
    }
    const handleAfterPrint = () => {
      document.body.classList.remove('printing-a4');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      document.body.classList.remove('printing-a4');
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  if (!isOpen) return null;

  const handlePrint = () => {
    document.body.classList.add('printing-a4');
    setTimeout(() => {
      window.print();
    }, 50);
  };

  const storeName = currentShop?.shopName || 'Testing Shop';
  const ownerNtn = currentShop?.ntn || '4442705-7';
  const ownerStrn = currentShop?.gstin || currentShop?.strn || '3277876174544';
  const storeAddress = currentShop?.address || 'Jalal Pur Jattan, Gujrat';
  const storePhone = currentShop?.phone || '053-3724601, 053-3724602';
  const drugLicense = currentShop?.dlNumber || currentShop?.form20 || currentShop?.form21 || '09-342-0139-045748D';

  // Calculate catalog aggregates
  const totalItemsCount = medicines.length;
  let totalBoxesCount = 0;
  let totalCostValuation = 0;
  let totalTradeValuation = 0;

  const preparedItems = medicines.map((med, idx) => {
    const cost = Number(med.purchaseCost !== undefined ? med.purchaseCost : (med.purchasePriceBox !== undefined ? med.purchasePriceBox : (med.boxCost || 0)));
    const price = Number(med.boxSellingPrice !== undefined ? med.boxSellingPrice : (med.boxPrice !== undefined ? med.boxPrice : (med.price || cost)));
    const stockBoxes = Number(med.boxStock || 0);

    const medBatch = batches.find((b) => 
      b.medicineId === med.id || 
      (med.itemCode && b.itemCode === med.itemCode) || 
      (b.medicineId && b.medicineId.toLowerCase() === (med.name || '').toLowerCase())
    ) || {};
    const displayBatchNo = med.batchNo || med.batchNumber || medBatch.batchNo || medBatch.batchNumber || '-';
    const displayExpiry = med.expiryDate || medBatch.expiryDate || '-';

    const lineCostValue = stockBoxes * cost;
    const lineTradeValue = stockBoxes * price;

    totalBoxesCount += stockBoxes;
    totalCostValuation += lineCostValue;
    totalTradeValuation += lineTradeValue;

    return {
      sr: idx + 1,
      itemCode: med.itemCode || `MED-${idx + 1001}`,
      name: med.name || med.brandName || 'Unnamed Medicine',
      formula: med.formula || med.genericFormula || '-',
      batchNo: displayBatchNo,
      expiryDate: displayExpiry,
      category: med.category || 'Tablets',
      rack: med.rackLocation || 'Rack A-01',
      stockBoxes,
      cost,
      price,
      lineCostValue,
      lineTradeValue,
    };
  });

  // A4 pagination: 16 items per page for clean layout without overflow
  const ITEMS_PER_PAGE = 16;
  const pageChunks = [];
  for (let i = 0; i < preparedItems.length; i += ITEMS_PER_PAGE) {
    pageChunks.push(preparedItems.slice(i, i + ITEMS_PER_PAGE));
  }
  if (pageChunks.length === 0) pageChunks.push([]);

  const renderA4Pages = (isPrint = false) => (
    <div
      id={isPrint ? 'printable-a4-stock-inventory' : undefined}
      className={`flex flex-col ${isPrint ? 'gap-0' : 'gap-8'}`}
    >
      {pageChunks.map((chunk, pageIdx) => {
        const isFirstPage = pageIdx === 0;
        const isLastPage = pageIdx === pageChunks.length - 1;

        return (
          <div
            key={pageIdx}
            className={`a4-page-container bg-white border-2 border-gray-900 p-5 min-h-[1020px] flex flex-col justify-between text-black text-[10.5px] leading-[1.35] box-border ${isPrint && !isLastPage ? 'break-after-page' : 'break-after-auto'}`}
          >
            {/* TOP HEADER */}
            <div>
              <div className="flex justify-between items-start border-b-2 border-black pb-2 mb-2.5">
                <div>
                  <h2 className="text-[17px] font-black text-black m-0 uppercase tracking-[-0.02em]">
                    {storeName}
                  </h2>
                  <div className="text-[10.5px] font-semibold mt-0.5">
                    Owner N.T.N.: <strong>{ownerNtn}</strong> • STRN/GSTN: <strong>{ownerStrn}</strong>
                  </div>
                  <div className="text-[10px]">
                    Address: {storeAddress} • Tel: {storePhone}
                  </div>
                  <div className="text-[10px]">
                    Drug License Form 20/21: <strong>{drugLicense}</strong>
                  </div>
                </div>

                <div className="text-right">
                  <h1 className="text-[18px] font-black m-0 uppercase tracking-[0.04em] text-sky-600">
                    STOCK & INVENTORY REPORT
                  </h1>
                  <div className="text-[10px] mt-1">
                    Report Date: {formatDateDDMMYYYY(new Date())}, {new Date().toLocaleTimeString()}
                  </div>
                  <div className="border border-black py-0.5 px-2.5 font-extrabold text-[10.5px] mt-1.5 inline-block">
                    Page {pageIdx + 1} of {pageChunks.length}
                  </div>
                </div>
              </div>

              {/* SUMMARY STATS (PAGE 1 ONLY) */}
              {isFirstPage && (
                <div className="grid grid-cols-4 border border-black bg-slate-50 py-2 px-3 mb-2.5 gap-3">
                  <div>
                    <div className="text-[9.5px] text-slate-600 font-bold uppercase">
                      Catalog Medicines
                    </div>
                    <div className="text-sm font-black text-slate-900">
                      {totalItemsCount} Products
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] text-slate-600 font-bold uppercase">
                      Total Available Stock
                    </div>
                    <div className="text-sm font-black text-sky-600">
                      {totalBoxesCount.toLocaleString()} Boxes
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] text-slate-600 font-bold uppercase">
                      Cost Valuation (PO Rate)
                    </div>
                    <div className="text-sm font-black text-slate-900">
                      PKR {totalCostValuation.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] text-slate-600 font-bold uppercase">
                      Trade / Retail Valuation
                    </div>
                    <div className="text-sm font-black text-green-600">
                      PKR {totalTradeValuation.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              )}

              {/* ITEMS TABLE */}
              <table className="w-full border-collapse border border-black text-[9.5px]">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="border border-black py-1.5 px-1 text-center w-[28px]">Sr.</th>
                    <th className="border border-black py-1.5 px-1.5 text-left w-[70px]">Item Code</th>
                    <th className="border border-black py-1.5 px-2 text-left">Medicine Trade Name & Formula</th>
                    <th className="border border-black py-1.5 px-1.5 text-center w-[70px]">Batch Lot #</th>
                    <th className="border border-black py-1.5 px-1.5 text-center w-[60px]">Expiry</th>
                    <th className="border border-black py-1.5 px-1.5 text-left w-[85px]">Shelf Location</th>
                    <th className="border border-black py-1.5 px-1.5 text-center w-[55px]">Box Stock</th>
                    <th className="border border-black py-1.5 px-1.5 text-right w-[70px]">Cost Price</th>
                    <th className="border border-black py-1.5 px-1.5 text-right w-[70px]">{isRetail ? 'Retail MRP' : 'Trade Rate'}</th>
                    <th className="border border-black py-1.5 px-1.5 text-right w-[85px]">Stock Value</th>
                  </tr>
                </thead>
                <tbody>
                  {chunk.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center p-8 border border-black">
                        No medicines available in current stock report.
                      </td>
                    </tr>
                  ) : (
                    chunk.map((item) => (
                      <tr key={item.sr} className="border-b border-slate-200">
                        <td className="border border-slate-300 py-1 px-1 text-center font-bold">
                          {item.sr}
                        </td>
                        <td className="border border-slate-300 py-1 px-1.5 font-mono font-semibold">
                          {item.itemCode}
                        </td>
                        <td className="border border-slate-300 py-1 px-2">
                          <div className="font-extrabold text-slate-900">{item.name}</div>
                          <div className="text-[8.5px] text-slate-500">{item.formula}</div>
                        </td>
                        <td className="border border-slate-300 py-1 px-1.5 text-center font-mono font-bold">
                          {item.batchNo}
                        </td>
                        <td className="border border-slate-300 py-1 px-1.5 text-center font-mono">
                          {item.expiryDate}
                        </td>
                        <td className="border border-slate-300 py-1 px-1.5">
                          {item.rack}
                        </td>
                        <td className={`border border-slate-300 py-1 px-1.5 text-center font-extrabold ${item.stockBoxes > 0 ? 'text-slate-900' : 'text-red-600'}`}>
                          {item.stockBoxes}
                        </td>
                        <td className="border border-slate-300 py-1 px-1.5 text-right font-mono">
                          {item.cost.toFixed(2)}
                        </td>
                        <td className="border border-slate-300 py-1 px-1.5 text-right font-mono font-semibold">
                          {item.price.toFixed(2)}
                        </td>
                        <td className="border border-slate-300 py-1 px-1.5 text-right font-mono font-extrabold text-green-600">
                          {item.lineTradeValue.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* FOOTER & COMPLIANCE SIGNATURES */}
            <div className="mt-5">
              {isLastPage && (
                <div className="grid grid-cols-3 gap-6 mb-4 pt-3 border-t border-slate-300 text-[9.5px] text-slate-600">
                  <div>
                    <div className="border-b border-slate-400 w-[150px] h-6"></div>
                    <div className="mt-1 font-bold text-slate-900">Stock Audit Officer</div>
                    <div>Physical count & batch audit verified</div>
                  </div>
                  <div className="text-center">
                    <div className="border-b border-slate-400 w-[150px] h-6 mx-auto"></div>
                    <div className="mt-1 font-bold text-slate-900">Warehouse Supervisor</div>
                    <div>Shelf rack placement cleared</div>
                  </div>
                  <div className="text-right">
                    <div className="border-b border-slate-400 w-[150px] h-6 ml-auto"></div>
                    <div className="mt-1 font-bold text-slate-900">Managing Pharmacist / Owner</div>
                    <div>Authorized sign & license stamp</div>
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center border-t border-black pt-1.5 text-[9px] text-slate-500">
                <div>
                  Generated via <strong>PharmaLink Multi-Tenant ERP & POS</strong> • Compliant with Pakistan Drugs Act 1976 & DRAP Guidelines
                </div>
                <div>
                  Page <strong>{pageIdx + 1}</strong> of <strong>{pageChunks.length}</strong>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* 1. ISOLATED A4 PRINT PORTAL */}
      {mountReady && mountElRef.current && ReactDOM.createPortal(
        renderA4Pages(true),
        mountElRef.current
      )}

      {/* 2. ON-SCREEN MODAL PREVIEW */}
      <div className="a4-no-print modal-overlay fixed inset-0 bg-slate-900/55 backdrop-blur-[3px] flex items-center justify-center z-[1100] font-sans p-4">
        <div className="card w-[95vw] max-w-[960px] max-h-[92vh] bg-white rounded-2xl relative shadow-[0_25px_50px_-12px_rgba(15,23,42,0.25)] border border-slate-200 flex flex-col overflow-hidden p-0">
          {/* HEADER BAR */}
          <div className="py-4 px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2">
              <Package size={18} className="text-sky-600" />
              <div>
                <h3 className="text-[15px] font-extrabold m-0 text-slate-900">
                  Stock & Inventory Catalog Report (A4 Print / PDF Preview)
                </h3>
                <div className="text-[11px] text-slate-500">
                  {medicines.length} Catalog Products • {totalBoxesCount} Total Boxes • {pageChunks.length} A4 Page(s)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="btn btn-primary text-xs py-2 px-4 rounded-lg inline-flex items-center gap-1.5 font-bold bg-sky-600 hover:bg-sky-700"
              >
                <Printer size={14} /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="bg-slate-100 border-0 cursor-pointer p-1.5 rounded-full flex items-center justify-center hover:bg-slate-200 transition-colors"
              >
                <X size={18} className="text-slate-500" />
              </button>
            </div>
          </div>

          {/* SCROLLABLE PREVIEW CONTENT */}
          <div className="p-6 overflow-y-auto flex-1 bg-slate-100">
            <div className="max-w-[840px] mx-auto shadow-md">
              {renderA4Pages(false)}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default StockInventoryPrintModal;
