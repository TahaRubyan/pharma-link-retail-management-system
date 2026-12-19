import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { X, Printer, BarChart3, Building, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth, formatDateDDMMYYYY } from '../../context/AuthContext';

export const CatalogVelocityPrintModal = ({ isOpen, onClose, items = [] }) => {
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

  // Summary Metrics
  const totalCatalogItems = items.length;
  const totalSoldUnits = items.reduce((sum, it) => sum + (Number(it.totalTabsSold) || 0), 0);
  const totalRevenueGenerated = items.reduce((sum, it) => sum + (Number(it.totalRevenue) || 0), 0);
  const totalRemainingStock = items.reduce((sum, it) => sum + (Number(it.boxStock) || 0), 0);

  // A4 pagination: 16 items per page
  const ITEMS_PER_PAGE = 16;
  const pageChunks = [];
  for (let i = 0; i < items.length; i += ITEMS_PER_PAGE) {
    pageChunks.push(items.slice(i, i + ITEMS_PER_PAGE));
  }
  if (pageChunks.length === 0) pageChunks.push([]);

  const renderA4Pages = (isPrint = false) => (
    <div
      id={isPrint ? 'printable-a4-catalog-velocity' : undefined}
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
                  <h1 className="text-[16.5px] font-black m-0 uppercase tracking-[0.03em] text-sky-600">
                    CATALOG VELOCITY & STOCK AGGREGATES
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
                      {totalCatalogItems} Products
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] text-slate-600 font-bold uppercase">
                      Total Units Sold
                    </div>
                    <div className="text-sm font-black text-sky-600">
                      {totalSoldUnits.toLocaleString()} Units / Packs
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] text-slate-600 font-bold uppercase">
                      Total Revenue Generated
                    </div>
                    <div className="text-sm font-black text-green-600">
                      PKR {totalRevenueGenerated.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] text-slate-600 font-bold uppercase">
                      Remaining Warehouse Stock
                    </div>
                    <div className="text-sm font-black text-slate-900">
                      {totalRemainingStock.toLocaleString()} Boxes
                    </div>
                  </div>
                </div>
              )}

              {/* VELOCITY TABLE */}
              <table className="w-full border-collapse border border-black text-[9.5px]">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="border border-black py-1.5 px-1 text-center w-[28px]">Sr.</th>
                    <th className="border border-black py-1.5 px-2 text-left">Medicine Name & Generic Formula</th>
                    <th className="border border-black py-1.5 px-1.5 text-center w-[75px]">Category</th>
                    <th className="border border-black py-1.5 px-1.5 text-left w-[85px]">Shelf Location</th>
                    <th className="border border-black py-1.5 px-1.5 text-center w-[65px]">Total Sold Units</th>
                    <th className="border border-black py-1.5 px-1.5 text-right w-[80px]">Total Revenue</th>
                    <th className="border border-black py-1.5 px-1.5 text-center w-[65px]">Remaining Stock</th>
                    <th className="border border-black py-1.5 px-1.5 text-center w-[70px]">Velocity</th>
                  </tr>
                </thead>
                <tbody>
                  {chunk.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center p-8 border border-black">
                        No catalog velocity records available.
                      </td>
                    </tr>
                  ) : (
                    chunk.map((item, idx) => {
                      const isFast = item.totalTabsSold >= 30;
                      const isModerate = item.totalTabsSold > 0 && item.totalTabsSold < 30;
                      const velocityLabel = isFast ? 'Fast Moving' : isModerate ? 'Moderate' : 'Slow / Dead';

                      return (
                        <tr key={idx} className="border-b border-slate-200">
                          <td className="border border-slate-300 py-1 px-1 text-center font-bold">
                            {pageIdx * ITEMS_PER_PAGE + idx + 1}
                          </td>
                          <td className="border border-slate-300 py-1 px-2">
                            <div className="font-extrabold text-slate-900">{item.tradeName}</div>
                            <div className="text-[8.5px] text-slate-500">{item.genericFormula}</div>
                          </td>
                          <td className="border border-slate-300 py-1 px-1.5 text-center">
                            {item.category}
                          </td>
                          <td className="border border-slate-300 py-1 px-1.5 font-semibold">
                            {item.rackLocation}
                          </td>
                          <td className="border border-slate-300 py-1 px-1.5 text-center font-extrabold text-sky-600">
                            {item.totalTabsSold} Units
                          </td>
                          <td className="border border-slate-300 py-1 px-1.5 text-right font-mono font-extrabold text-green-600">
                            PKR {Number(item.totalRevenue || 0).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="border border-slate-300 py-1 px-1.5 text-center font-bold">
                            {item.boxStock} Boxes
                          </td>
                          <td className="border border-slate-300 py-1 px-1.5 text-center font-bold text-[9px]">
                            {velocityLabel}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* FOOTER & SIGN-OFF */}
            <div className="mt-5">
              {isLastPage && (
                <div className="grid grid-cols-3 gap-6 mb-4 pt-3 border-t border-slate-300 text-[9.5px] text-slate-600">
                  <div>
                    <div className="border-b border-slate-400 w-[150px] h-6"></div>
                    <div className="mt-1 font-bold text-slate-900">Inventory Analyst</div>
                    <div>Stock velocity & turnover logged</div>
                  </div>
                  <div className="text-center">
                    <div className="border-b border-slate-400 w-[150px] h-6 mx-auto"></div>
                    <div className="mt-1 font-bold text-slate-900">Warehouse Incharge</div>
                    <div>Physical shelf balance matched</div>
                  </div>
                  <div className="text-right">
                    <div className="border-b border-slate-400 w-[150px] h-6 ml-auto"></div>
                    <div className="mt-1 font-bold text-slate-900">Managing Pharmacist / Admin</div>
                    <div>Procurement approval & sign-off</div>
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center border-t border-black pt-1.5 text-[9px] text-slate-500">
                <div>
                  Generated via <strong>PharmaLink Multi-Tenant ERP & POS</strong> • Catalog Velocity & Consumption Intelligence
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
              <BarChart3 size={18} className="text-sky-600" />
              <div>
                <h3 className="text-[15px] font-extrabold m-0 text-slate-900">
                  Catalog Velocity & Stock Aggregates (A4 Print / PDF Preview)
                </h3>
                <div className="text-[11px] text-slate-500">
                  {items.length} Products • {totalSoldUnits} Units Sold • {pageChunks.length} A4 Page(s)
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

export default CatalogVelocityPrintModal;
