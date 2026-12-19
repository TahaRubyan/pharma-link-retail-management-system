import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, 
  ShoppingCart, 
  Package, 
  AlertTriangle, 
  Truck, 
  DollarSign, 
  ShieldAlert, 
  ArrowUpRight, 
  Activity
} from 'lucide-react';
import { useSales } from '../context/SalesContext';
import { useInventory } from '../context/InventoryContext';
import { useCustomerDebt } from '../context/CustomerDebtContext';

export const DashboardPage = ({ onNavigate }) => {
  const { invoices = [] } = useSales();
  const { medicines = [], batches = [] } = useInventory();
  const { debtCustomers = [] } = useCustomerDebt();

  const [activeMetric, setActiveMetric] = useState('REVENUE'); // 'REVENUE' | 'TRANSACTIONS' | 'RX'
  const [hoveredIndex, setHoveredIndex] = useState(null);

  // Calculations from live state
  const todayStr = new Date().toISOString().split('T')[0];
  const todayInvoices = invoices.filter(inv => inv.date === todayStr);
  const todayTurnover = todayInvoices.reduce((sum, inv) => sum + Number(inv.netTotal || inv.subtotal || 0), 0);

  // Cash Received Today = Today's Cash POS Sales + Today's Khata Cash Recoveries (excludes unpaid Udhar)
  const todayCashInvoices = todayInvoices.filter(
    (inv) =>
      inv.paymentMode !== 'CREDIT' &&
      inv.paymentMode !== 'Credit / Khata' &&
      inv.paymentStatus !== 'NOT_PAID'
  );
  const todayCashSales = todayCashInvoices.reduce(
    (sum, inv) => sum + Number(inv.netTotal || inv.subtotal || 0),
    0
  );
  const todayKhataRecoveries = debtCustomers.reduce((sum, cust) => {
    const recoveredToday = (cust.settledCyclesHistory || [])
      .filter((cy) => cy.settledDate === todayStr)
      .reduce((cSum, cy) => cSum + Number(cy.settledAmount || 0), 0);
    return sum + recoveredToday;
  }, 0);
  const todayCashReceived = todayCashSales + todayKhataRecoveries;

  // Real Estimated Profit = Sum of (Selling - Cost) across today's sales
  const todayProfit = useMemo(() => {
    return todayInvoices.reduce((profitSum, inv) => {
      const invNet = Number(inv.netTotal || inv.subtotal || 0);
      const items = inv.items || [];
      if (items.length === 0) return profitSum + invNet * 0.22;

      const invCost = items.reduce((costSum, item) => {
        const med = medicines.find(
          (m) =>
            (item.medicineId && m.id === item.medicineId) ||
            (item.id && m.id === item.id) ||
            (item.brandName && (m.brandName === item.brandName || m.name === item.brandName)) ||
            (item.name && (m.name === item.name || m.brandName === item.name))
        );
        const boxCost = Number(
          item.purchaseCost ||
          item.purchasePriceBox ||
          med?.purchaseCost ||
          med?.purchasePriceBox ||
          0
        );
        const qty = Number(item.qty || item.quantity || 1);
        const unit = item.unitSelection || item.unitType || 'Box';
        if (boxCost > 0) {
          const stripsPerBox = Math.max(1, Number(med?.stripsPerBox || 10));
          const tabsPerBox = Math.max(1, Number(med?.tabletsPerBox || 100));
          const unitCost =
            unit === 'Box'
              ? boxCost
              : unit === 'Strip'
              ? boxCost / stripsPerBox
              : boxCost / tabsPerBox;
          return costSum + unitCost * qty;
        }
        const lineRev = Number(item.total || qty * Number(item.unitPrice || item.price || 0));
        return costSum + lineRev * 0.78;
      }, 0);

      return profitSum + (invNet - invCost);
    }, 0);
  }, [todayInvoices, medicines]);

  const avgMarginPercent = todayTurnover > 0 ? (todayProfit / todayTurnover) * 100 : 0;

  const lowStockCount = medicines.filter(m => (m.boxStock !== undefined ? m.boxStock : 0) <= 5).length;

  const nearExpiryCount = useMemo(() => {
    const now = new Date();
    const sixMonthsFromNow = new Date();
    sixMonthsFromNow.setMonth(now.getMonth() + 6);

    return batches.filter((b) => {
      if (!b.expiryDate) return false;
      let expDate;
      if (b.expiryDate.includes('-')) {
        const parts = b.expiryDate.split('-');
        if (parts[0].length === 2 && parts[1].length === 4) {
          expDate = new Date(Number(parts[1]), Number(parts[0]) - 1, 28);
        } else if (parts[0].length === 4) {
          expDate = new Date(b.expiryDate);
        }
      } else if (b.expiryDate.includes('/')) {
        const parts = b.expiryDate.split('/');
        if (parts[0].length === 2 && parts[1].length === 4) {
          expDate = new Date(Number(parts[1]), Number(parts[0]) - 1, 28);
        }
      }
      return expDate && expDate <= sixMonthsFromNow;
    }).length;
  }, [batches]);

  const chartData = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const result = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const isoDate = d.toISOString().split('T')[0];
      const dayName = days[d.getDay()];
      const isToday = i === 0;

      const dayInvoices = invoices.filter(inv => inv.date === isoDate);
      const amount = dayInvoices.reduce((sum, inv) => sum + Number(inv.netTotal || inv.subtotal || 0), 0);
      const txCount = dayInvoices.length;
      const rxCount = dayInvoices.filter(inv => Boolean(inv.patient || inv.rxPatient)).length;

      result.push({
        day: isToday ? `${dayName} (Today)` : dayName,
        date: `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        amount,
        txCount,
        rxCount,
      });
    }
    return result;
  }, [invoices]);

  const maxVal = Math.max(...chartData.map(d => activeMetric === 'REVENUE' ? d.amount : activeMetric === 'TRANSACTIONS' ? d.txCount : d.rxCount)) * 1.15 || 100;
  const totalWeekRevenue = chartData.reduce((sum, d) => sum + d.amount, 0);
  const peakDay = [...chartData].sort((a, b) => b.amount - a.amount)[0];

  // Compact SVG dimensions so no scroll is needed
  const svgWidth = 600;
  const svgHeight = 120;
  const paddingX = 35;
  const paddingY = 18;
  const chartW = svgWidth - paddingX * 2;
  const chartH = svgHeight - paddingY * 2;

  const getPoints = () => {
    return chartData.map((d, i) => {
      const x = paddingX + (i / (chartData.length - 1)) * chartW;
      const val = activeMetric === 'REVENUE' ? d.amount : activeMetric === 'TRANSACTIONS' ? d.txCount : d.rxCount;
      const y = svgHeight - paddingY - (val / maxVal) * chartH;
      return { x, y, ...d, val };
    });
  };

  const points = getPoints();
  const pathD = points.reduce((acc, p, i, arr) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = arr[i - 1];
    const cp1x = prev.x + (p.x - prev.x) / 2;
    const cp1y = prev.y;
    const cp2x = prev.x + (p.x - prev.x) / 2;
    const cp2y = p.y;
    return `${acc} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p.x} ${p.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${svgHeight - paddingY} L ${points[0].x} ${svgHeight - paddingY} Z`;

  return (
    <div className="flex flex-col gap-3.5 font-sans max-h-[calc(100vh-80px)] overflow-hidden">
      {/* Page Header (Compact) */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 m-0">
            Retail Pharmacy Dashboard
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Live counter cash received, real profit margin, low stock alerts & batch expiry radar
          </p>
        </div>

        <button
          onClick={() => onNavigate('pos')}
          className="inline-flex items-center justify-center gap-1.5 rounded-[10px] text-[11px] bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-1.5 font-bold shadow-xs cursor-pointer transition-colors"
        >
          <ShoppingCart size={13} /> Open POS Counter
        </button>
      </div>

      {/* 4 KPI METRIC CARDS (Compact) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* Cash Received Today */}
        <div className="relative bg-white border border-slate-200 p-3 rounded-xl shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-600 hover:shadow-md">
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold uppercase text-[9.5px] text-slate-500">Cash Received Today</span>
            <div className="w-6 h-6 rounded-md bg-sky-50 flex items-center justify-center">
              <DollarSign size={14} className="text-sky-600" />
            </div>
          </div>
          <div className="text-lg font-black text-slate-900">
            Rs. {todayCashReceived.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-green-600 font-bold mt-0.5 flex items-center gap-0.5 flex-wrap">
            <ArrowUpRight size={11} />
            {todayKhataRecoveries > 0
              ? `${todayCashInvoices.length} Cash Bills + Rs. ${todayKhataRecoveries.toLocaleString('en-PK')} Khata`
              : `${todayCashInvoices.length} Cash Bills Received`}
          </div>
        </div>

        {/* Est. Profit */}
        <div className="relative bg-white border border-slate-200 p-3 rounded-xl shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-600 hover:shadow-md">
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold uppercase text-[9.5px] text-slate-500">Est. Profit</span>
            <div className="w-6 h-6 rounded-md bg-emerald-50 flex items-center justify-center">
              <TrendingUp size={14} className="text-emerald-700" />
            </div>
          </div>
          <div className="text-lg font-black text-emerald-700">
            Rs. {todayProfit.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {todayTurnover > 0 ? `${avgMarginPercent.toFixed(1)}% Actual Margin (Selling − Cost)` : 'Actual Selling − Cost Margin'}
          </div>
        </div>

        {/* Low Stock Warnings */}
        <div
          onClick={() => onNavigate && onNavigate('inventory')}
          title="View Low Stock Medicines in Stock & Inventory"
          className={`relative border p-3 rounded-xl shadow-xs cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.995] ${
            lowStockCount > 0
              ? 'bg-amber-50 border-amber-200 hover:border-amber-400'
              : 'bg-white border-slate-200 hover:border-sky-600'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className={`font-bold uppercase text-[9.5px] ${lowStockCount > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
              Low Stock Items
            </span>
            <div className={`w-6 h-6 rounded-md flex items-center justify-center ${lowStockCount > 0 ? 'bg-amber-200 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
              <AlertTriangle size={14} />
            </div>
          </div>
          <div className={`text-lg font-black ${lowStockCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {lowStockCount} Medicines
          </div>
          <div className={`text-[10px] mt-0.5 ${lowStockCount > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
            Stock count &le; 5 boxes • Click to view
          </div>
        </div>

        {/* Near-Expiry Radar */}
        <div
          onClick={() => onNavigate && onNavigate('expiry')}
          title="Open Expiry Radar to inspect near-expiry batches"
          className="relative bg-white border border-slate-200 p-3 rounded-xl shadow-xs cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-600 hover:shadow-md active:scale-[0.995]"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold uppercase text-[9.5px] text-slate-500">Near Batch Expiry</span>
            <div className="w-6 h-6 rounded-md bg-red-50 flex items-center justify-center">
              <ShieldAlert size={14} className="text-red-500" />
            </div>
          </div>
          <div className="text-lg font-black text-red-500">
            {nearExpiryCount} Batches
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Expiring in &le; 6 months • Click to view
          </div>
        </div>
      </div>

      {/* COMPACT 7-DAY SALES TREND VISUALIZATION */}
      <div className="px-4 py-3.5 bg-white border border-slate-200 rounded-[14px] shadow-xs">
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 m-0">
              <Activity size={15} className="text-sky-600" /> 7-Day Performance Graph Visualizer
            </h3>
          </div>

          {/* Metric Toggle Tabs */}
          <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveMetric('REVENUE')}
              className={`px-2.5 py-1 rounded-md border-none font-bold text-[10.5px] cursor-pointer transition-all ${
                activeMetric === 'REVENUE'
                  ? 'bg-white text-sky-600 shadow-xs'
                  : 'bg-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              💰 Revenue (PKR)
            </button>
            <button
              onClick={() => setActiveMetric('TRANSACTIONS')}
              className={`px-2.5 py-1 rounded-md border-none font-bold text-[10.5px] cursor-pointer transition-all ${
                activeMetric === 'TRANSACTIONS'
                  ? 'bg-white text-sky-600 shadow-xs'
                  : 'bg-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              🧾 Total Bills
            </button>
            <button
              onClick={() => setActiveMetric('RX')}
              className={`px-2.5 py-1 rounded-md border-none font-bold text-[10.5px] cursor-pointer transition-all ${
                activeMetric === 'RX'
                  ? 'bg-white text-sky-600 shadow-xs'
                  : 'bg-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              💊 Rx Prescriptions
            </button>
          </div>
        </div>

        {/* Compact SVG Graph */}
        <div className="relative w-full">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-[115px]">
            <defs>
              <linearGradient id="chartGradientCompact" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines */}
            {[0, 0.33, 0.66, 1].map((ratio, idx) => {
              const y = paddingY + ratio * chartH;
              return (
                <line
                  key={idx}
                  x1={paddingX}
                  y1={y}
                  x2={svgWidth - paddingX}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}

            {/* Filled Area Gradient */}
            <path d={areaD} fill="url(#chartGradientCompact)" />

            {/* Trend Line */}
            <path d={pathD} fill="none" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

            {/* Data Points */}
            {points.map((p, idx) => {
              const isHovered = hoveredIndex === idx;
              return (
                <g key={idx} onMouseEnter={() => setHoveredIndex(idx)} onMouseLeave={() => setHoveredIndex(null)} className="cursor-pointer">
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 5 : 3.5}
                    fill={isHovered ? '#0284c7' : '#ffffff'}
                    stroke="#0284c7"
                    strokeWidth={isHovered ? 2.5 : 1.5}
                  />

                  {/* Value Tag on Top */}
                  <text
                    x={p.x}
                    y={p.y - 7}
                    textAnchor="middle"
                    fill={isHovered ? '#0f172a' : '#64748b'}
                    fontSize={isHovered ? '9.5' : '8.5'}
                    fontWeight={isHovered ? '800' : '600'}
                  >
                    {activeMetric === 'REVENUE' ? `${(p.amount / 1000).toFixed(1)}k` : p.val}
                  </text>

                  {/* Day Label on X-axis */}
                  <text
                    x={p.x}
                    y={svgHeight - 4}
                    textAnchor="middle"
                    fill={idx === points.length - 1 ? '#0284c7' : '#94a3b8'}
                    fontSize="9.5"
                    fontWeight={idx === points.length - 1 ? '800' : '600'}
                  >
                    {p.day.split(' ')[0]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Footer Mini Stats */}
        <div className="grid grid-cols-3 gap-2 mt-1.5 border-t border-slate-100 pt-1.5 text-center text-[11px]">
          <div>
            <span className="text-slate-500 text-[10px]">7-Day Total: </span>
            <strong className="text-slate-900">Rs. {totalWeekRevenue.toLocaleString('en-PK')}</strong>
          </div>
          <div>
            <span className="text-slate-500 text-[10px]">Peak Sales: </span>
            <strong className="text-green-600">
              {peakDay && peakDay.amount > 0 ? `${peakDay.day.split(' ')[0]} (${(peakDay.amount / 1000).toFixed(1)}k)` : 'None yet (0k)'}
            </strong>
          </div>
          <div>
            <span className="text-slate-500 text-[10px]">Daily Avg: </span>
            <strong className="text-sky-600">Rs. {Math.round(totalWeekRevenue / 7).toLocaleString('en-PK')}/day</strong>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
