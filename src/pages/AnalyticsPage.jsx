import React, { useState, useMemo, useEffect } from 'react';
import {
  TrendingUp,
  DollarSign,
  Calendar,
  FileText,
  Printer,
  ShieldCheck,
  Search,
  CheckCircle,
  Eye,
  Activity,
  Package,
  Layers,
  Percent,
  ArrowUpRight,
  ArrowDownRight,
  Truck,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  BarChart3,
  UserCheck,
} from 'lucide-react';
import { useSales } from '../context/SalesContext';
import { useInventory } from '../context/InventoryContext';
import { useAuth, formatDateDDMMYYYY } from '../context/AuthContext';
import AnalyticsReportModal from '../components/modals/AnalyticsReportModal';
import A4InvoicePrintModal from '../components/modals/A4InvoicePrintModal';
import TraceabilityLedgerPrintModal from '../components/modals/TraceabilityLedgerPrintModal';
import CatalogVelocityPrintModal from '../components/modals/CatalogVelocityPrintModal';

export const AnalyticsPage = () => {
  const { invoices = [] } = useSales();
  const { medicines = [] } = useInventory();
  const { currentShop } = useAuth();
  const isRetail = currentShop?.mode === 'RETAIL';

  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0];

  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

  // Movement & Traceability view modes
  const [activeTab, setActiveTab] = useState('SALES_LOGS'); // 'SALES_LOGS' | 'MEDICINE_MOVEMENT'
  const [movementViewMode, setMovementViewMode] = useState('TRACEABILITY'); // 'TRACEABILITY' | 'VELOCITY'
  const [selectedPeriod, setSelectedPeriod] = useState('30_DAYS'); // 'TODAY' | '7_DAYS' | '30_DAYS' | 'CUSTOM'
  const [startDate, setStartDate] = useState(thirtyDaysAgoStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [searchLogQuery, setSearchLogQuery] = useState('');
  const [movementSearch, setMovementSearch] = useState('');

  // Modals state
  const [isAnalyticsReportOpen, setIsAnalyticsReportOpen] = useState(false);
  const [viewInvoice, setViewInvoice] = useState(null);
  const [isTraceabilityPrintOpen, setIsTraceabilityPrintOpen] = useState(false);
  const [isVelocityPrintOpen, setIsVelocityPrintOpen] = useState(false);

  const round2 = (num) => Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;

  // 1. FILTERED SALES TRANSACTIONS
  const filteredInvoices = useMemo(() => {
    const q = searchLogQuery.toLowerCase().trim();
    return invoices.filter((inv) => {
      // If user is searching by invoice # or customer/shop query, search all historical invoices
      if (q.length > 0) {
        return (
          (inv.invoiceNo && inv.invoiceNo.toLowerCase().includes(q)) ||
          (inv.customerName && inv.customerName.toLowerCase().includes(q)) ||
          (inv.shopName && inv.shopName.toLowerCase().includes(q)) ||
          (inv.paymentMode && inv.paymentMode.toLowerCase().includes(q))
        );
      }

      if (selectedPeriod === 'TODAY') {
        if (inv.date !== todayStr) return false;
      } else if (selectedPeriod === '7_DAYS') {
        if (inv.date < sevenDaysAgoStr) return false;
      } else if (selectedPeriod === '30_DAYS') {
        if (inv.date < thirtyDaysAgoStr) return false;
      } else if (selectedPeriod === 'CUSTOM') {
        if (startDate && inv.date < startDate) return false;
        if (endDate && inv.date > endDate) return false;
      }

      return true;
    });
  }, [invoices, selectedPeriod, startDate, endDate, searchLogQuery, todayStr, sevenDaysAgoStr, thirtyDaysAgoStr]);

  // Turnover Metrics with strict 2-decimal precision
  const grossTurnover = round2(filteredInvoices.reduce((sum, inv) => sum + Number(inv.subtotal || inv.grossTotal || inv.netTotal || 0), 0));
  const totalDiscounts = round2(filteredInvoices.reduce((sum, inv) => sum + Number(inv.discount || 0), 0));
  const netTurnover = round2(filteredInvoices.reduce((sum, inv) => sum + Number(inv.netTotal || inv.subtotal || 0), 0));
  const estProfit = round2(netTurnover * 0.22);

  // Accordion State for Daily Logs
  const [expandedDates, setExpandedDates] = useState({ [todayStr]: true });

  // Auto-expand all dates that contain search query matches
  useEffect(() => {
    if (searchLogQuery.trim().length > 0) {
      const q = searchLogQuery.toLowerCase().trim();
      const matchMap = {};
      invoices.forEach((inv) => {
        if (
          (inv.invoiceNo && inv.invoiceNo.toLowerCase().includes(q)) ||
          (inv.customerName && inv.customerName.toLowerCase().includes(q)) ||
          (inv.shopName && inv.shopName.toLowerCase().includes(q))
        ) {
          matchMap[inv.date || todayStr] = true;
        }
      });
      setExpandedDates((prev) => ({ ...prev, ...matchMap }));
    }
  }, [searchLogQuery, invoices, todayStr]);

  const toggleDateAccordion = (dateKey) => {
    setExpandedDates((prev) => ({
      ...prev,
      [dateKey]: !prev[dateKey],
    }));
  };

  // Group Invoices by Date for Daily Collapsible Cards
  const dateGroupedInvoices = useMemo(() => {
    const groups = {};
    filteredInvoices.forEach((inv) => {
      const d = inv.date || todayStr;
      if (!groups[d]) groups[d] = [];
      groups[d].push(inv);
    });
    const sortedKeys = Object.keys(groups).sort((a, b) => new Date(b) - new Date(a));
    return sortedKeys.map((dateKey) => ({
      date: dateKey,
      isToday: dateKey === todayStr,
      invoices: groups[dateKey],
      dayGross: groups[dateKey].reduce((sum, i) => sum + Number(i.subtotal || i.grossTotal || i.netTotal || 0), 0),
      dayNet: groups[dateKey].reduce((sum, i) => sum + Number(i.netTotal || 0), 0),
    }));
  }, [filteredInvoices, todayStr]);

  // 2. ITEMIZED MEDICINE MOVEMENT & TRACEABILITY LOGS
  const itemizedMovementLogs = useMemo(() => {
    const logs = [];
    invoices.forEach((inv) => {
      const invDate = inv.date || '';
      const customer = inv.shopName || inv.customerName || 'Walk-in Client';
      const paymentMode = inv.paymentMode || inv.paymentMethod || 'Cash';
      const invoiceNo = inv.invoiceNo;

      (inv.items || []).forEach((item, itemIdx) => {
        const tradeName = item.name || item.brandName || 'Medicine';
        const generic = item.formula || item.genericFormula || '-';
        const batchNo = item.batchNo || item.batchNumber || item.batch || 'B26-BATCH-01';
        const qty = Number(item.qty || item.quantity || 1);
        const unitPrice = Number(item.boxPrice || item.price || item.unitPrice || 0);
        const total = Number(item.total !== undefined ? item.total : qty * unitPrice);

        logs.push({
          id: `${invoiceNo}-${itemIdx}`,
          invoiceNo,
          date: invDate,
          customer,
          paymentMode,
          tradeName,
          generic,
          batchNo,
          qty,
          unitPrice,
          total,
        });
      });
    });

    if (movementSearch.trim()) {
      const q = movementSearch.toLowerCase().trim();
      return logs.filter(
        (log) =>
          log.tradeName.toLowerCase().includes(q) ||
          log.generic.toLowerCase().includes(q) ||
          log.batchNo.toLowerCase().includes(q) ||
          log.customer.toLowerCase().includes(q) ||
          log.invoiceNo.toLowerCase().includes(q)
      );
    }
    return logs;
  }, [invoices, movementSearch]);

  // 3. MEDICINE VELOCITY CALCULATIONS (Aggregated Catalog View)
  const medicineMovementData = useMemo(() => {
    const movementMap = new Map();

    medicines.forEach((med) => {
      const key = (med.name || med.brandName).toLowerCase().trim();
      movementMap.set(key, {
        medicineId: med.id,
        tradeName: med.name || med.brandName,
        genericFormula: med.formula || med.genericFormula,
        category: med.category || 'Tablets',
        rackLocation: med.rackLocation || 'Rack A-01',
        boxStock: med.boxStock !== undefined ? med.boxStock : 10,
        totalTabsSold: 0,
        totalRevenue: 0,
        retailWalkinCount: 0,
        creditDebtCount: 0,
      });
    });

    invoices.forEach((inv) => {
      const isCredit = inv.saleType?.includes('Credit') || inv.paymentMode === 'CREDIT';
      (inv.items || []).forEach((item) => {
        const key = (item.name || item.brandName || '').toLowerCase().trim();
        const existing = movementMap.get(key) || {
          medicineId: item.medicineId || 'MED-GEN',
          tradeName: item.name || item.brandName,
          genericFormula: item.formula || item.genericFormula || 'Formula',
          category: 'Tablets',
          rackLocation: 'Rack A-01',
          boxStock: 10,
          totalTabsSold: 0,
          totalRevenue: 0,
          retailWalkinCount: 0,
          creditDebtCount: 0,
        };

        const qty = Number(item.qty || item.quantity || 1);
        const lineTot = Number(item.total || qty * (item.price || item.boxPrice || 10));
        existing.totalTabsSold += qty;
        existing.totalRevenue += lineTot;
        if (isCredit) {
          existing.creditDebtCount += qty;
        } else {
          existing.retailWalkinCount += qty;
        }
        movementMap.set(key, existing);
      });
    });

    let list = Array.from(movementMap.values());
    if (movementSearch.trim()) {
      const q = movementSearch.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.tradeName.toLowerCase().includes(q) ||
          m.genericFormula.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          m.rackLocation.toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => b.totalTabsSold - a.totalTabsSold);
  }, [medicines, invoices, movementSearch]);

  // Movement KPI Totals
  const movementStats = useMemo(() => {
    const totalDispatched = itemizedMovementLogs.reduce((sum, l) => sum + l.qty, 0);
    const totalBilled = itemizedMovementLogs.reduce((sum, l) => sum + l.total, 0);
    const uniqueBuyers = new Set(itemizedMovementLogs.map((l) => l.customer)).size;
    return { totalDispatched, totalBilled, uniqueBuyers };
  }, [itemizedMovementLogs]);

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* 2 PRIMARY TOP TAB CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('SALES_LOGS')}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'SALES_LOGS'
                ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
            }`}
          >
            <TrendingUp size={14} /> Daily &amp; Detailed Sales Logs ({filteredInvoices.length})
          </button>

          <button
            onClick={() => setActiveTab('MEDICINE_MOVEMENT')}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'MEDICINE_MOVEMENT'
                ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Activity size={14} /> Medicine Movement &amp; Traceability ({itemizedMovementLogs.length} Records)
          </button>
        </div>

        <button
          onClick={() => setIsAnalyticsReportOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border-0 bg-brand px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover"
        >
          <Printer size={14} /> Export Analytics PDF
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: DAILY & DETAILED SALES LOGS */}
      {/* ========================================================================= */}
      {activeTab === 'SALES_LOGS' && (
        <div className="flex flex-col gap-5">
          {/* 4 SUMMARY KPI CARDS */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-slate-500">Gross Sales Turnover</div>
              <div className="mt-1 text-xl font-black text-slate-900">
                Rs. {grossTurnover.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-slate-500">From {filteredInvoices.length} Orders</div>
            </div>

            <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3.5 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-green-800">Net Collected Revenue</div>
              <div className="mt-1 text-xl font-black text-green-600">
                Rs. {netTurnover.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-green-600">After Rs. {totalDiscounts.toFixed(2)} discounts</div>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3.5 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-blue-800">Estimated Profit (22%)</div>
              <div className="mt-1 text-xl font-black text-brand">
                Rs. {estProfit.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-brand">Gross margin on net billing</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-slate-500">Average Order Value</div>
              <div className="mt-1 text-xl font-black text-slate-900">
                Rs. {filteredInvoices.length > 0 ? (netTurnover / filteredInvoices.length).toFixed(2) : '0.00'}
              </div>
              <div className="text-[10px] text-slate-500">Per counter transaction</div>
            </div>
          </div>

          {/* DEDICATED PREVIOUS INVOICE SEARCH BAR */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Search size={16} className="text-brand" />
                <span className="text-[13px] font-extrabold text-slate-900">
                  Search Previous Invoice by Invoice #:
                </span>
              </div>
              {searchLogQuery && (
                <button
                  onClick={() => setSearchLogQuery('')}
                  className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-bold text-red-500 transition-colors hover:text-red-600"
                >
                  ✕ Clear Search
                </button>
              )}
            </div>

            <div className="relative w-full">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Type Invoice Number (e.g. INV-20260822-320791 or 320791) to locate previous invoices across all dates..."
                value={searchLogQuery}
                onChange={(e) => setSearchLogQuery(e.target.value)}
                className={`w-full rounded-[10px] py-2 pl-9.5 pr-3.5 text-[12.5px] font-semibold outline-none transition-colors ${
                  searchLogQuery
                    ? 'border-2 border-brand bg-sky-50'
                    : 'border border-slate-300 bg-white focus:border-brand focus:ring-2 focus:ring-brand/15'
                }`}
              />
            </div>

            {searchLogQuery && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sky-100 px-3.5 py-2 text-[11.5px]">
                <span className="font-bold text-sky-700">
                  ✓ Found {filteredInvoices.length} matching invoice(s) • Date group(s) auto-expanded below
                </span>
                {filteredInvoices.length === 1 && (
                  <button
                    onClick={() => setViewInvoice(filteredInvoices[0])}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border-0 bg-brand px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover"
                  >
                    <FileText size={13} /> View A4 Commercial Invoice
                  </button>
                )}
              </div>
            )}
          </div>

          {/* DATE RANGE FILTER CONTROLS */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Filter Period:</span>
              {[
                { id: 'TODAY', label: "Today's Sales" },
                { id: '7_DAYS', label: 'Past 7 Days' },
                { id: '30_DAYS', label: 'Past 30 Days' },
                { id: 'CUSTOM', label: 'Custom Date Range' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => setSelectedPeriod(btn.id)}
                  className={`inline-flex cursor-pointer items-center justify-center rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    selectedPeriod === btn.id
                      ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                      : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {btn.label}
                </button>
              ))}

              {selectedPeriod === 'CUSTOM' && (
                <div className="ml-2 flex items-center gap-1.5">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="rounded-md border border-slate-300 px-2 py-1 text-[11px] outline-none focus:border-brand"
                  />
                  <span className="text-[11px] text-slate-500">to</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="rounded-md border border-slate-300 px-2 py-1 text-[11px] outline-none focus:border-brand"
                  />
                </div>
              )}
            </div>

            <span className="text-[11px] text-slate-500">
              Showing {filteredInvoices.length} transactions
            </span>
          </div>

          {/* DAILY COLLAPSIBLE SALES ACCORDIONS */}
          <div className="flex flex-col gap-3">
            {dateGroupedInvoices.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
                <p className="text-xs text-slate-500">No transactions found for the selected period.</p>
              </div>
            ) : (
              dateGroupedInvoices.map((group) => {
                const isOpen = !!expandedDates[group.date];
                return (
                  <div key={group.date} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                    <div
                      onClick={() => toggleDateAccordion(group.date)}
                      className={`flex cursor-pointer items-center justify-between px-5 py-3.5 transition-colors ${
                        group.isToday ? 'bg-green-50 hover:bg-green-100/60' : 'bg-slate-50 hover:bg-slate-100/70'
                      } ${isOpen ? 'border-b border-slate-200' : ''}`}
                    >
                      <div className="flex items-center gap-3">
                        {isOpen ? <ChevronDown size={16} className="text-brand" /> : <ChevronRight size={16} className="text-slate-500" />}
                        <Calendar size={15} className={group.isToday ? 'text-green-600' : 'text-brand'} />
                        <span className="text-[13px] font-extrabold text-slate-900">
                          {formatDateDDMMYYYY(group.date)} {group.isToday && '(Today)'}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-700">
                          {group.invoices.length} Invoices
                        </span>
                      </div>

                      <div className="flex items-center gap-5">
                        <div className="text-right">
                          <span className="text-[10px] text-slate-500">Day Gross: </span>
                          <span className="text-xs font-bold text-slate-900">Rs. {group.dayGross.toFixed(2)}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-green-800">Net: </span>
                          <span className="text-[13px] font-extrabold text-green-600">Rs. {group.dayNet.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="px-5 py-3.5">
                        <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                          <table className="w-full border-collapse text-left text-[11px]">
                            <thead>
                              <tr>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Invoice #</th>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Time</th>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Customer / Shop</th>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Payment Mode</th>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Subtotal</th>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Discount</th>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Net Total</th>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Status</th>
                                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Action</th>
                              </tr>
                            </thead>
                            <tbody className="[&_tr:last-child>td]:border-b-0">
                              {group.invoices.map((inv) => {
                                const isMatched = searchLogQuery.trim().length > 0 && inv.invoiceNo && inv.invoiceNo.toLowerCase().includes(searchLogQuery.toLowerCase().trim());
                                return (
                                  <tr key={inv.invoiceNo} className={isMatched ? 'bg-blue-50' : 'transition-colors hover:bg-slate-50/70'}>
                                    <td className={`border-b border-slate-200 px-4 py-3.5 font-mono font-bold ${isMatched ? 'text-brand' : 'text-slate-900'}`}>
                                      {inv.invoiceNo}
                                    </td>
                                    <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">{inv.time || '-'}</td>
                                    <td className="border-b border-slate-200 px-4 py-3.5 font-bold text-slate-900">{inv.shopName || inv.customerName || 'Walk-in'}</td>
                                    <td className="border-b border-slate-200 px-4 py-3.5">
                                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-emerald-700">
                                        {inv.paymentMode || 'Cash'}
                                      </span>
                                    </td>
                                    <td className="border-b border-slate-200 px-4 py-3.5 text-right text-slate-900">Rs. {Number(inv.subtotal || inv.grossTotal || inv.netTotal || 0).toFixed(2)}</td>
                                    <td className="border-b border-slate-200 px-4 py-3.5 text-right text-red-600">Rs. {Number(inv.discount || 0).toFixed(2)}</td>
                                    <td className="border-b border-slate-200 px-4 py-3.5 text-right font-extrabold text-slate-900">Rs. {Number(inv.netTotal || 0).toFixed(2)}</td>
                                    <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                                      <span
                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider ${
                                          inv.paymentStatus === 'PAID'
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-red-50 text-red-500'
                                        }`}
                                      >
                                        {inv.paymentStatus || 'PAID'}
                                      </span>
                                    </td>
                                    <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                                      <button
                                        onClick={() => setViewInvoice(inv)}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-900 transition-colors hover:bg-slate-50"
                                        title="View Commercial A4 Tax Invoice (Form 2A)"
                                      >
                                        <FileText size={11} className="text-brand" /> A4 Invoice
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MEDICINE MOVEMENT & TRACEABILITY */}
      {/* ========================================================================= */}
      {activeTab === 'MEDICINE_MOVEMENT' && (
        <div className="flex flex-col gap-5">
          {/* TRACEABILITY KPI METRICS */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="text-[10.5px] font-bold uppercase text-slate-500">Total Traceable Dispatches</div>
              <div className="mt-1 text-xl font-black text-brand">
                {movementStats.totalDispatched.toLocaleString()} Units / Packs
              </div>
              <div className="text-[10.5px] text-slate-500">Across {itemizedMovementLogs.length} Sale Item Lines</div>
            </div>

            <div className="rounded-xl border border-green-200 bg-green-50 p-4 shadow-xs">
              <div className="text-[10.5px] font-bold uppercase text-green-800">Dispatched Product Volume</div>
              <div className="mt-1 text-xl font-black text-green-600">
                Rs. {movementStats.totalBilled.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[10.5px] text-green-600">B2B &amp; Counter Movement Revenue</div>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 shadow-xs">
              <div className="text-[10.5px] font-bold uppercase text-blue-800">Verified Destination Buyers</div>
              <div className="mt-1 text-xl font-black text-slate-900">
                {movementStats.uniqueBuyers} Distinct Pharmacies / Clients
              </div>
              <div className="text-[10.5px] text-brand">Complete DRAP-compliant batch custody</div>
            </div>
          </div>

          {/* VIEW SWITCHER & SEARCH CONTROLS */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setMovementViewMode('TRACEABILITY')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-[11.5px] font-semibold transition-colors ${
                  movementViewMode === 'TRACEABILITY'
                    ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                    : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                <ClipboardList size={13} /> Itemized Sales Traceability Ledger (Audit Trail)
              </button>

              <button
                onClick={() => setMovementViewMode('VELOCITY')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-[11.5px] font-semibold transition-colors ${
                  movementViewMode === 'VELOCITY'
                    ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                    : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                <BarChart3 size={13} /> Catalog Velocity &amp; Stock Aggregates
              </button>
            </div>

            <div className="relative w-80 max-w-full">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand" />
              <input
                type="text"
                placeholder="Search Medicine, Batch #, Buyer Shop, Invoice..."
                value={movementSearch}
                onChange={(e) => setMovementSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-2.5 text-[11.5px] outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </div>

          {/* VIEW 1: ITEMIZED SALES TRACEABILITY LEDGER */}
          {movementViewMode === 'TRACEABILITY' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="m-0 text-sm font-extrabold text-slate-900">
                    Itemized Medicine Traceability Log (Sold To Destination Audit)
                  </h3>
                  <div className="text-[11px] text-slate-500">
                    DRAP-compliant batch tracking: identifies exact shop/person, date, batch number, quantity, and unit price for every sold medicine
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-emerald-700">
                    {itemizedMovementLogs.length} Line Items Traced
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsTraceabilityPrintOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-brand px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition-colors hover:bg-brand-hover"
                    title="Export / Print itemized sales traceability ledger to A4 PDF"
                  >
                    <Printer size={13} /> Export Traceability PDF
                  </button>
                </div>
              </div>

              <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Date</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Medicine Name &amp; Formula</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Batch Number</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Sold To (Customer / Pharmacy)</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Invoice #</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Quantity Sold</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Unit Price</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Line Total</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Payment Mode</th>
                    </tr>
                  </thead>
                  <tbody className="[&_tr:last-child>td]:border-b-0">
                    {itemizedMovementLogs.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-slate-500">
                          No medicine movements match the search criteria.
                        </td>
                      </tr>
                    ) : (
                      itemizedMovementLogs.map((log) => (
                        <tr key={log.id} className="transition-colors hover:bg-slate-50/70">
                          <td className="border-b border-slate-200 px-4 py-3.5 font-mono text-[11px] text-slate-900">{formatDateDDMMYYYY(log.date)}</td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">
                            <div className="font-extrabold text-slate-900">{log.tradeName}</div>
                            <div className="text-[10px] text-slate-500">{log.generic}</div>
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5">
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase leading-tight tracking-wider text-slate-700">
                              {log.batchNo}
                            </span>
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 font-bold text-brand">
                            {log.customer}
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 font-mono font-bold text-slate-900">
                            {log.invoiceNo}
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-center text-xs font-extrabold text-slate-900">
                            {log.qty}
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-right font-semibold text-slate-900">
                            Rs. {log.unitPrice.toFixed(2)}
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-right font-extrabold text-green-600">
                            Rs. {log.total.toFixed(2)}
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-emerald-700">
                              {log.paymentMode}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW 2: CATALOG VELOCITY & STOCK AGGREGATES */}
          {movementViewMode === 'VELOCITY' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="m-0 text-sm font-extrabold text-slate-900">
                    Medicine Sales Velocity &amp; Stock Consumption Register
                  </h3>
                  <div className="text-[11px] text-slate-500">
                    Aggregated consumption velocity, channel distribution (Counter vs Credit), and warehouse shelf location
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-700">
                    {medicineMovementData.length} Catalog Items
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsVelocityPrintOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-brand px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition-colors hover:bg-brand-hover"
                    title="Export / Print catalog velocity & stock aggregates to A4 PDF"
                  >
                    <Printer size={13} /> Export Velocity PDF
                  </button>
                </div>
              </div>

              <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Medicine Trade Name</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Generic Formula</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Category</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Shelf Location</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Units Sold</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Counter vs Debt</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Revenue</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Remaining Stock</th>
                      <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Movement Velocity</th>
                    </tr>
                  </thead>
                  <tbody className="[&_tr:last-child>td]:border-b-0">
                    {medicineMovementData.map((item, idx) => {
                      const isFast = item.totalTabsSold >= 30;
                      const isModerate = item.totalTabsSold > 0 && item.totalTabsSold < 30;

                      return (
                        <tr key={idx} className="transition-colors hover:bg-slate-50/70">
                          <td className="border-b border-slate-200 px-4 py-3.5 font-extrabold text-slate-900">{item.tradeName}</td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-slate-600">{item.genericFormula}</td>
                          <td className="border-b border-slate-200 px-4 py-3.5">
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-700">
                              {item.category}
                            </span>
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900"><strong>📍 {item.rackLocation}</strong></td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-center text-xs font-extrabold text-brand">
                            {item.totalTabsSold} Units
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-center text-[10.5px]">
                            <span className="font-bold text-green-600">{item.retailWalkinCount} Cash</span> /{' '}
                            <span className="font-bold text-red-600">{item.creditDebtCount} Debt</span>
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-right font-extrabold text-green-600">
                            Rs. {item.totalRevenue.toFixed(2)}
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-center font-bold text-slate-900">
                            {item.boxStock} Boxes
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider ${
                                isFast
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : isModerate
                                  ? 'border border-amber-200 bg-amber-50 text-amber-700'
                                  : 'bg-red-50 text-red-500'
                              }`}
                            >
                              {isFast ? '⚡ Fast Moving' : isModerate ? '⏳ Moderate' : '🛑 Slow / Dead'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODALS */}
      {isAnalyticsReportOpen && (
        <AnalyticsReportModal
          isOpen={isAnalyticsReportOpen}
          invoices={filteredInvoices}
          onClose={() => setIsAnalyticsReportOpen(false)}
        />
      )}

      {viewInvoice && (
        <A4InvoicePrintModal
          invoice={viewInvoice}
          onClose={() => setViewInvoice(null)}
        />
      )}

      {/* TRACEABILITY LEDGER PRINT / PDF MODAL */}
      {isTraceabilityPrintOpen && (
        <TraceabilityLedgerPrintModal
          isOpen={isTraceabilityPrintOpen}
          onClose={() => setIsTraceabilityPrintOpen(false)}
          logs={itemizedMovementLogs}
        />
      )}

      {/* CATALOG VELOCITY PRINT / PDF MODAL */}
      {isVelocityPrintOpen && (
        <CatalogVelocityPrintModal
          isOpen={isVelocityPrintOpen}
          onClose={() => setIsVelocityPrintOpen(false)}
          items={medicineMovementData}
        />
      )}
    </div>
  );
};

export default AnalyticsPage;
