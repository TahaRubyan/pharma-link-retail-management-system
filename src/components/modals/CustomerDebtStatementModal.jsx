import React from 'react';
import { X, Printer, CheckCircle, FileText, Calendar, DollarSign, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const CustomerDebtStatementModal = ({ isOpen, onClose, customer, activeCycle = null }) => {
  const { currentShop } = useAuth();
  if (!isOpen || !customer) return null;

  const handlePrint = () => {
    window.print();
  };

  const shopName = currentShop?.shopName || 'Testing Shop';
  const shopAddress = currentShop?.address || 'F-7 Markaz, Islamabad, Pakistan';
  const shopPhone = currentShop?.phone || '051-2345678';
  const shopDL = currentShop?.dlNumber || 'PK-DL-20-45812 & Form 21';
  const shopNTN = currentShop?.ntn || '0792320-1';

  // If viewing a settled historical cycle, render cycle items; otherwise render active unpaid transactions
  const isHistoricalCycle = Boolean(activeCycle);
  const transactions = isHistoricalCycle ? [] : (customer.activeTransactions || []);
  const cycleItems = isHistoricalCycle ? (activeCycle.settledItems || []) : [];

  const totalAmount = isHistoricalCycle
    ? Number(activeCycle.settledAmount || 0)
    : customer.currentBalance;

  return (
    <div className="modal-overlay fixed inset-0 bg-slate-900/55 backdrop-blur-[3px] flex items-center justify-center z-[1000] font-sans p-4">
      <div className="card w-full max-w-[880px] p-8 bg-white rounded-[20px] relative max-h-[92vh] overflow-y-auto border border-slate-200 shadow-2xl">
        {/* Controls */}
        <div className="no-print print:hidden flex justify-between items-center mb-5 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FileText size={22} className="text-sky-600" />
            <div>
              <h3 className="text-base font-extrabold m-0 text-slate-900">
                {isHistoricalCycle ? `Settled Debt Archive Statement (#${activeCycle.cycleId})` : `Active Customer Debt Statement (Khata Statement)`}
              </h3>
              <div className="text-[11px] text-slate-500">
                Itemized breakdown of all medicine purchases on credit
              </div>
            </div>
          </div>

          <div className="flex gap-2 items-center">
            <button onClick={handlePrint} className="btn btn-primary bg-sky-600 hover:bg-sky-700 text-xs py-2 px-3.5 font-bold rounded-lg">
              <Printer size={14} /> Print A4 Statement
            </button>
            <button onClick={onClose} className="bg-slate-100 border-0 cursor-pointer p-1.5 rounded-full hover:bg-slate-200 transition-colors">
              <X size={18} className="text-slate-500" />
            </button>
          </div>
        </div>

        {/* PRINTABLE DOCUMENT BODY */}
        <div id="printable-customer-statement" className="bg-white text-black p-4 font-sans">
          {/* Header */}
          <div className="border-b-2 border-black pb-3 mb-4 flex justify-between items-start">
            <div>
              <div className="text-[18px] font-black uppercase tracking-[-0.02em] text-slate-900">
                {shopName}
              </div>
              <div className="text-[11px] text-slate-700 font-semibold">
                {shopAddress} | Phone: {shopPhone}
              </div>
              <div className="text-[11px] text-slate-700 font-bold">
                Drug License: {shopDL} | NTN: {shopNTN}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[13px] font-black text-sky-600">
                CUSTOMER KHATA & DEBT LEDGER
              </div>
              <div className="text-[11px] font-semibold text-slate-600">
                Statement Date: {new Date().toLocaleDateString('en-GB')}
              </div>
              {isHistoricalCycle && (
                <div className="text-[10px] bg-emerald-50 text-emerald-700 py-0.5 px-2 rounded font-extrabold mt-1 inline-block">
                  PAID & SETTLED ✓
                </div>
              )}
            </div>
          </div>

          {/* Customer Info Card */}
          <div className="bg-slate-50 border border-slate-300 p-3.5 rounded-[10px] mb-5 grid grid-cols-[1.2fr_1fr] gap-4 text-[11.5px]">
            <div>
              <div className="text-slate-500 font-bold text-[10px] uppercase">Customer Profile:</div>
              <div className="text-sm font-extrabold text-slate-900 mt-0.5">{customer.name}</div>
              <div>Phone: <strong>{customer.phone}</strong></div>
              <div>Address: {customer.address || 'Local Area'}</div>
              <div>CNIC: {customer.cnic || '-'}</div>
            </div>

            <div className="text-right flex flex-col justify-center">
              <div className="text-slate-500 font-bold text-[10px] uppercase">
                {isHistoricalCycle ? 'Settled Payment Total:' : 'Current Outstanding Balance:'}
              </div>
              <div className={`text-[22px] font-black mt-1 ${isHistoricalCycle ? 'text-green-600' : 'text-red-600'}`}>
                Rs. {totalAmount.toFixed(2)}
              </div>
              {!isHistoricalCycle && (
                <div className="text-[10px] text-sky-600 font-semibold">
                  Khata Status: Active Unpaid Purchases
                </div>
              )}
            </div>
          </div>

          {/* ITEM TRANSACTIONS TABLE */}
          <div className="mb-6">
            <div className="text-xs font-extrabold text-slate-900 mb-2 border-b border-slate-200 pb-1.5">
              Itemized Medicines & Purchases Breakdown
            </div>

            {!isHistoricalCycle ? (
              // Active Unpaid Transactions
              transactions.length === 0 ? (
                <div className="p-8 text-center text-slate-400 italic">
                  No unpaid credit purchases. Khata balance is currently clear (Rs. 0.00).
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {transactions.map((tx, tIdx) => (
                    <div key={tIdx} className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="bg-slate-100 py-2 px-3 flex justify-between text-[11px] font-bold border-b border-slate-300">
                        <span>Bill #{tx.invoiceNo} • Date: {tx.date} {tx.time}</span>
                        <span>Bill Amount: <strong className="text-sky-600">Rs. {Number(tx.netTotal).toFixed(2)}</strong></span>
                      </div>

                      <table className="w-full border-collapse text-[10.5px] text-left">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-300 text-slate-600">
                            <th className="py-1.5 px-2.5 w-[35px]">#</th>
                            <th className="py-1.5 px-2.5">Medicine Name</th>
                            <th className="py-1.5 px-2.5 text-center">Qty</th>
                            <th className="py-1.5 px-2.5 text-right">Unit Rate</th>
                            <th className="py-1.5 px-2.5 text-right">Total (Rs.)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(tx.items || []).map((item, iIdx) => {
                            const q = Number(item.qty || item.quantity || 1);
                            const price = Number(item.unitPrice || item.price || item.boxPrice || 10);
                            const lineTot = Number(item.total || (q * price));
                            return (
                              <tr key={iIdx} className="border-b border-slate-100">
                                <td className="py-1.5 px-2.5 text-slate-500">{iIdx + 1}</td>
                                <td className="py-1.5 px-2.5 font-bold">{item.name || item.brandName}</td>
                                <td className="py-1.5 px-2.5 text-center font-semibold">{q} {item.unitSelection || 'Units'}</td>
                                <td className="py-1.5 px-2.5 text-right">Rs. {price.toFixed(2)}</td>
                                <td className="py-1.5 px-2.5 text-right font-extrabold text-slate-900">Rs. {lineTot.toFixed(2)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )
            ) : (
              // Historical Settled Cycle Items Table
              <table className="w-full border-collapse text-[10.5px] text-left border border-slate-200">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-600">
                    <th className="p-2 w-[35px]">#</th>
                    <th className="p-2">Medicine / Item Name</th>
                    <th className="p-2 text-center">Qty</th>
                    <th className="p-2 text-right">Total (Rs.)</th>
                  </tr>
                </thead>
                <tbody>
                  {cycleItems.map((item, iIdx) => (
                    <tr key={iIdx} className="border-b border-slate-100">
                      <td className="p-2 text-slate-500">{iIdx + 1}</td>
                      <td className="p-2 font-bold">{item.name || item.brandName}</td>
                      <td className="p-2 text-center">{item.qty || 1} {item.unitSelection || 'Units'}</td>
                      <td className="p-2 text-right font-bold">Rs. {Number(item.total || (item.qty * 10)).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* TOTAL SUMMARY & SIGNATURE BLOCK */}
          <div className="flex justify-between items-end border-t-2 border-dashed border-slate-300 pt-5 mt-6">
            <div>
              <div className="border-b border-black w-[180px] mb-1"></div>
              <div className="text-[10px] font-bold text-slate-700">Customer Signature / Verification</div>
            </div>

            <div className="text-right">
              <div className="text-xs font-extrabold text-slate-600">NET OUTSTANDING TOTAL:</div>
              <div className={`text-[20px] font-black ${isHistoricalCycle ? 'text-green-600' : 'text-sky-600'}`}>
                Rs. {totalAmount.toFixed(2)}
              </div>
              <div className="border-b border-black w-[180px] mt-5 mb-1 ml-auto"></div>
              <div className="text-[10px] font-bold text-slate-700">Authorized Medical Store Signature & Seal</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerDebtStatementModal;
