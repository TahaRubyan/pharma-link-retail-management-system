import React from 'react';
import { X, Printer, TrendingUp, DollarSign } from 'lucide-react';
import { useAuth, formatDateDDMMYYYY } from '../../context/AuthContext';

const TOP_MED_GRID_COLS = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

export const AnalyticsReportModal = ({ isOpen, onClose, analyticsData, invoices: propInvoices }) => {
  const { currentShop } = useAuth();
  if (!isOpen) return null;

  const invoices = propInvoices || analyticsData?.invoices || [];

  const handlePrint = () => {
    window.print();
  };

  // Dynamic calculations
  const grossTurnover = invoices.reduce((sum, inv) => sum + Number(inv.netTotal || inv.grossTotal || 0), 0);
  const estProfit = invoices.reduce((sum, inv) => sum + (Number(inv.netTotal || inv.grossTotal || 0) * 0.25), 0);
  const outstandingDebt = invoices.reduce((sum, inv) => sum + Number(inv.remainingDebt || 0), 0);

  // Top 5 fast moving medicines
  const medicineMap = {};
  invoices.forEach((inv) => {
    (inv.items || []).forEach((item) => {
      const name = item.name || item.brandName || 'Item';
      const qty = Number(item.qty || item.quantity || 1);
      const total = Number(item.total || (qty * (item.price || item.unitPrice || 0)));
      if (!medicineMap[name]) {
        medicineMap[name] = { name, qty: 0, total: 0 };
      }
      medicineMap[name].qty += qty;
      medicineMap[name].total += total;
    });
  });

  const topMedicines = Object.values(medicineMap)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  // Group by date for Daily Summary & Reconciliation
  const dailyMap = {};
  invoices.forEach((inv) => {
    const date = inv.date || 'Unknown';
    if (!dailyMap[date]) {
      dailyMap[date] = { date, count: 0, turnover: 0, profit: 0, debt: 0 };
    }
    const net = Number(inv.netTotal || inv.grossTotal || 0);
    dailyMap[date].count += 1;
    dailyMap[date].turnover += net;
    dailyMap[date].profit += net * 0.25;
    dailyMap[date].debt += Number(inv.remainingDebt || 0);
  });

  const dailySummaries = Object.values(dailyMap).sort((a, b) => b.date.localeCompare(a.date));

  const topGridColsClass = TOP_MED_GRID_COLS[Math.min(topMedicines.length, 5)] || 'grid-cols-5';

  return (
    <div className="modal-overlay fixed inset-0 bg-slate-900/45 backdrop-blur-[3px] flex items-center justify-center z-[1000] font-sans p-4">
      <div className="card w-full max-w-[840px] p-7 bg-white rounded-[18px] relative shadow-[0_20px_40px_-15px_rgba(15,23,42,0.25)] border border-slate-200 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="no-print print:hidden absolute right-5 top-5 bg-slate-50 border-0 cursor-pointer p-1 rounded-full hover:bg-slate-100 transition-colors"
        >
          <X size={18} className="text-slate-500" />
        </button>

        <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-[17px] font-extrabold flex items-center gap-1.5 text-sky-600 m-0">
              <TrendingUp size={18} className="text-sky-600" /> Official Commercial Sales & Profit Analytics Report
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-0">
              {currentShop ? currentShop.shopName : 'Testing Shop'} | Generated: {formatDateDDMMYYYY(new Date())}
            </p>
          </div>

          <button onClick={handlePrint} className="btn btn-primary rounded-[10px] text-xs bg-sky-600 hover:bg-sky-700 mr-8">
            <Printer size={15} /> Print Analytics PDF
          </button>
        </div>

        {/* 3 KPI BOXES */}
        <div className="grid grid-cols-3 gap-3 mb-5 text-center">
          <div className="bg-slate-50 p-3.5 rounded-[10px] border border-slate-200">
            <div className="text-[10px] text-slate-500 font-bold">GROSS WHOLESALE TURNOVER</div>
            <div className="text-[18px] font-extrabold text-slate-900 mt-1">
              Rs. {grossTurnover.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="bg-green-50 p-3.5 rounded-[10px] border border-green-200">
            <div className="text-[10px] text-green-600 font-bold">ESTIMATED NET PROFIT (25%)</div>
            <div className="text-[18px] font-extrabold text-green-600 mt-1">
              Rs. {estProfit.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="bg-orange-50 p-3.5 rounded-[10px] border border-orange-200">
            <div className="text-[10px] text-orange-600 font-bold">OUTSTANDING CUSTOMER DEBT</div>
            <div className="text-[18px] font-extrabold text-orange-600 mt-1">
              Rs. {outstandingDebt.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* TOP 5 RANKED MEDICINES */}
        <div className="mb-5">
          <div className="text-xs font-bold text-slate-700 mb-1.5">
            🏆 Top Fast-Moving Medicines:
          </div>

          {topMedicines.length === 0 ? (
            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 text-center text-slate-500 text-xs">
              No medicine sales recorded for this period.
            </div>
          ) : (
            <div className={`grid ${topGridColsClass} gap-2 text-center`}>
              {topMedicines.map((med, idx) => (
                <div key={idx} className="bg-slate-50 py-2.5 px-1.5 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-extrabold text-sky-600">Rank #{idx + 1}</div>
                  <div className="text-[11px] font-bold mt-0.5 whitespace-nowrap overflow-hidden text-ellipsis">{med.name}</div>
                  <div className="text-[10px] text-slate-500">{med.qty} Units | Rs. {med.total.toFixed(2)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* DAILY RECONCILIATION TABLE */}
        <div>
          <div className="text-xs font-bold text-slate-700 mb-1.5">
            📅 Daily Sales Summary & Reconciliation:
          </div>

          <div className="table-container">
            <table className="table text-[11px]">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Total Wholesale Orders</th>
                  <th className="text-right">Daily Gross Turnover</th>
                  <th className="text-right">Est. Daily Profit (25%)</th>
                  <th className="text-right">Outstanding Credit Debt</th>
                  <th className="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {dailySummaries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center p-5 text-slate-500">
                      No sales records found for this period.
                    </td>
                  </tr>
                ) : (
                  dailySummaries.map((day, idx) => (
                    <tr key={idx}>
                      <td>{day.date}</td>
                      <td>{day.count} Orders</td>
                      <td className="text-right font-bold">Rs. {day.turnover.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="text-right font-bold text-green-600">Rs. {day.profit.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className={`text-right ${day.debt > 0 ? 'text-orange-600' : 'text-slate-500'}`}>Rs. {day.debt.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="text-center">
                        <span className={`badge ${day.debt === 0 ? 'badge-success' : 'badge-warning'}`}>
                          {day.debt === 0 ? 'RECONCILED' : 'OUTSTANDING'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end mt-5 no-print print:hidden">
          <button onClick={onClose} className="btn btn-primary py-2 px-6 rounded-[10px] bg-gray-900 hover:bg-gray-800">
            Close Report
          </button>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsReportModal;
