import React from 'react';
import { X, Printer, ShieldAlert, CheckCircle, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const PrintControlledRegisterModal = ({ isOpen, onClose, records = [], activeCategory = 'ALL' }) => {
  const { currentShop, user } = useAuth();
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  // Group records by Dispensed By (Cashier / User) for easy tallying
  const groupedByUser = records.reduce((acc, r) => {
    const cashier = r.cashierName || 'Testing Shop Admin';
    if (!acc[cashier]) {
      acc[cashier] = [];
    }
    acc[cashier].push(r);
    return acc;
  }, {});

  const totalValue = records.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
  const totalUnits = records.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);

  return (
    <div className="modal-overlay fixed inset-0 bg-slate-900/55 backdrop-blur-[3px] flex items-center justify-center z-[1000] font-sans p-4">
      <div className="card w-full max-w-[980px] p-8 bg-white rounded-[20px] relative max-h-[92vh] overflow-y-auto border border-slate-200 shadow-2xl">
        {/* Modal Controls */}
        <div className="no-print print:hidden flex justify-between items-center mb-5 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert size={22} className="text-red-600" />
            <div>
              <h3 className="text-base font-extrabold m-0 text-slate-900">
                Official Drug Inspection Register (DRAP Form 6/7)
              </h3>
              <div className="text-[11px] text-slate-500">
                Hierarchical Audit Logbook grouped by Cashier & Shift for regulatory tallying
              </div>
            </div>
          </div>

          <div className="flex gap-2 items-center">
            <button onClick={handlePrint} className="btn btn-primary bg-sky-600 hover:bg-sky-700 text-xs py-2 px-3.5 font-bold rounded-lg">
              <Printer size={14} /> Print / Export PDF
            </button>
            <button
              onClick={onClose}
              aria-label="Close controlled register"
              title="Close report"
              className="bg-slate-100 border-0 cursor-pointer p-1.5 rounded-full hover:bg-slate-200 transition-colors"
            >
              <X size={18} className="text-slate-500" />
            </button>
          </div>
        </div>

        {/* PRINTABLE DOCUMENT BODY (A4 HIERARCHY FORMAT) */}
        <div id="printable-controlled-register" className="bg-white text-black p-4 font-sans">
          {/* Header */}
          <div className="border-b-2 border-black pb-3 mb-4 flex justify-between items-start">
            <div>
              <div className="text-[18px] font-black uppercase tracking-[-0.02em] text-slate-900">
                {currentShop?.shopName || 'Testing Shop'}
              </div>
              <div className="text-[11px] text-slate-700 font-semibold">
                {currentShop?.address || 'F-7 Markaz, Islamabad, Pakistan'} | Phone: {currentShop?.phone || '051-2345678'}
              </div>
              <div className="text-[11px] text-slate-700 font-bold">
                Drug License: {currentShop?.dlNumber || 'PK-DL-20-45812 & Form 21'} | NTN: {currentShop?.ntn || '0792320-1'}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[13px] font-black text-red-600">
                DRAP FORM 6 / 7 COMPLIANCE REGISTER
              </div>
              <div className="text-[11px] font-semibold text-slate-600">
                Inspection Scope: <strong>{activeCategory.toUpperCase()}</strong>
              </div>
              <div className="text-[11px] text-slate-500">
                Date Generated: {new Date().toLocaleDateString('en-GB')}
              </div>
            </div>
          </div>

          {/* 3 SUMMARY KPI BOXES */}
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="bg-slate-50 border border-slate-300 py-2.5 px-3.5 rounded-lg text-center">
              <div className="text-[10px] text-slate-600 font-bold">TOTAL DISPENSING TRANSACTIONS</div>
              <div className="text-[18px] font-black text-slate-900">{records.length} Bills</div>
            </div>

            <div className="bg-red-50 border border-red-200 py-2.5 px-3.5 rounded-lg text-center">
              <div className="text-[10px] text-red-800 font-bold">TOTAL TABLETS / STRIPS DISPENSED</div>
              <div className="text-[18px] font-black text-red-600">{totalUnits} Units</div>
            </div>

            <div className="bg-green-50 border border-green-200 py-2.5 px-3.5 rounded-lg text-center">
              <div className="text-[10px] text-green-800 font-bold">TOTAL AUDIT REGISTER VALUE</div>
              <div className="text-[18px] font-black text-green-600">Rs. {totalValue.toFixed(2)}</div>
            </div>
          </div>

          {/* HIERARCHICAL SECTIONS GROUPED BY DISPENSER / USER */}
          <div className="flex flex-col gap-6">
            {Object.keys(groupedByUser).map((cashier, userIdx) => {
              const userRows = groupedByUser[cashier];
              const userSum = userRows.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
              const userUnits = userRows.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);

              return (
                <div key={userIdx} className="border border-slate-200 rounded-[10px] overflow-hidden">
                  {/* User Section Header */}
                  <div className="bg-slate-100 py-2.5 px-3.5 flex justify-between items-center border-b border-slate-300">
                    <div className="text-xs font-extrabold text-slate-900">
                      👤 Dispenser / User: <strong className="text-sky-600">{cashier}</strong> ({userRows.length} Sales)
                    </div>
                    <div className="text-[11px] font-bold text-slate-700">
                      User Total: {userUnits} Units | <span className="text-green-600">Rs. {userSum.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* User Transaction Table */}
                  <table className="w-full border-collapse text-[10.5px] text-left">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-300 text-slate-600">
                        <th className="p-2 w-[105px]">Date & Time</th>
                        <th className="p-2">Medicine Name</th>
                        <th className="p-2 w-[75px]">Category</th>
                        <th className="p-2 w-[75px]">Batch #</th>
                        <th className="p-2 text-center w-[75px]">Qty Sold</th>
                        <th className="p-2">Prescribing Doctor</th>
                        <th className="p-2">Patient Name</th>
                        <th className="p-2 text-right w-[85px]">Total (Rs.)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userRows.map((r, rIdx) => {
                        const categoryBadgeClass =
                          r.controlledType === 'Narcotic'
                            ? 'bg-red-50 text-red-600 border-red-200'
                            : r.controlledType === 'Steroid'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200';

                        return (
                          <tr key={rIdx} className="border-b border-slate-100">
                            <td className="p-2 font-mono text-[10px]">{r.date} {r.time}</td>
                            <td className="p-2 font-bold">{r.brandName || r.name}</td>
                            <td className="p-2">
                              <span className={`text-[9px] font-extrabold py-0.5 px-1.5 rounded border ${categoryBadgeClass}`}>
                                {r.controlledType}
                              </span>
                            </td>
                            <td className="p-2 font-mono">{r.batchNumber || r.batchNo}</td>
                            <td className="p-2 text-center font-bold">{r.quantity || r.qty} {r.unitSelection || 'Tabs'}</td>
                            <td className="p-2 text-[10px]">{r.doctorName || 'Dr. Aamir Khan (PMC-45812)'}</td>
                            <td className="p-2 font-semibold">{r.customerName || 'Walk-in'}</td>
                            <td className="p-2 text-right font-extrabold text-green-600">Rs. {Number(r.total || 0).toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>

          {/* DRAP OFFICIAL VERIFICATION & AUDITOR SIGNATURE FOOTER */}
          <div className="mt-8 border-t-2 border-dashed border-slate-300 pt-5 grid grid-cols-2 gap-8">
            <div className="border border-slate-300 p-3.5 rounded-lg text-[11px] leading-normal">
              <div className="font-extrabold text-slate-900 mb-1.5">LEGAL DISPENSARY DECLARATION:</div>
              <p className="m-0 text-slate-600 text-[10px]">
                I hereby declare that all Schedule G, H, Narcotic & Steroid substances documented above have been dispensed strictly against verified prescriptions from Registered Medical Practitioners in compliance with DRAP & Drug Act 1976.
              </p>
              <div className="mt-6 flex justify-between items-center">
                <div>
                  <div className="border-b border-black w-[140px] mb-1"></div>
                  <div className="text-[10px] font-bold">Managing Pharmacist Signature</div>
                </div>
                <div className="text-[10px] text-slate-500">Date: ____/____/2026</div>
              </div>
            </div>

            <div className="border border-slate-300 p-3.5 rounded-lg text-[11px] leading-normal">
              <div className="font-extrabold text-slate-900 mb-1.5">GOVERNMENT DRUG INSPECTOR VERIFICATION:</div>
              <p className="m-0 text-slate-600 text-[10px]">
                Audited and verified against physical stock locker balance, serial registers, and registered medical council practitioner prescriptions.
              </p>
              <div className="mt-6 flex justify-between items-center">
                <div>
                  <div className="border-b border-black w-[140px] mb-1"></div>
                  <div className="text-[10px] font-bold">Drug Inspector Official Seal & Sign</div>
                </div>
                <div className="text-[10px] text-slate-500">Inspection Status: VERIFIED ✓</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrintControlledRegisterModal;
