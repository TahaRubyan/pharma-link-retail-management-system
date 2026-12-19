import React, { useState, useMemo } from 'react';
import { ShieldAlert, Printer, Search, Calendar, ChevronDown, ChevronRight, CheckCircle, Clock } from 'lucide-react';
import { useSales } from '../context/SalesContext';
import { useAuth } from '../context/AuthContext';
import PrintControlledRegisterModal from '../components/modals/PrintControlledRegisterModal';

const MOCK_CONTROLLED_REGISTER_ITEMS = [];

export const ControlledSubstancesPage = () => {
  const { invoices = [] } = useSales();
  const { currentShop } = useAuth();
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [dateRangePreset, setDateRangePreset] = useState('TODAY'); // 'TODAY' | '7DAYS' | '30DAYS' | 'CUSTOM'

  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0];

  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

  const [startDate, setStartDate] = useState(thirtyDaysAgoStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [searchQuery, setSearchQuery] = useState('');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Accordion state: set of expanded dates (Today expanded by default)
  const [expandedDates, setExpandedDates] = useState({ [todayStr]: true });

  const toggleDateAccordion = (dateKey) => {
    setExpandedDates((prev) => ({
      ...prev,
      [dateKey]: !prev[dateKey],
    }));
  };

  // Compile all register rows from real sales invoices
  const allRegisterRows = useMemo(() => {
    const liveRows = [];
    invoices.forEach((inv) => {
      (inv.items || []).forEach((item) => {
        const type = item.controlledType || (item.requiresPrescription ? 'Narcotic' : 'OTC');
        liveRows.push({
          invoiceNo: inv.invoiceNo,
          date: inv.date,
          time: inv.time,
          cashierName: inv.cashierName || 'Testing Shop Admin',
          customerName: inv.customerName || (inv.patient ? inv.patient.name : 'Walk-in Customer'),
          doctorName: inv.doctorName || (inv.patient ? inv.patient.prescribingDoctor : 'Dr. Aamir Khan (PMC-45812)'),
          brandName: item.brandName || item.name,
          batchNumber: item.batchNumber || item.batchNo || 'B-101',
          controlledType: type,
          quantity: item.quantity || item.qty || 1,
          unitSelection: item.unitSelection || 'Tablet',
          unitPrice: Number(item.unitPrice || item.rate || 0),
          total: Number(item.total || (item.quantity || item.qty || 1) * (item.rate || 0)),
        });
      });
    });
    return liveRows;
  }, [invoices]);

  // Filter sales based on category, date preset, and search query
  const filteredSales = useMemo(() => {
    return allRegisterRows.filter((r) => {
      if (activeCategory !== 'ALL' && r.controlledType !== activeCategory) return false;

      if (dateRangePreset === 'TODAY') {
        if (r.date !== todayStr) return false;
      } else if (dateRangePreset === '7DAYS') {
        if (r.date < sevenDaysAgoStr) return false;
      } else if (dateRangePreset === '30DAYS') {
        if (r.date < thirtyDaysAgoStr) return false;
      } else if (dateRangePreset === 'CUSTOM') {
        if (startDate && r.date < startDate) return false;
        if (endDate && r.date > endDate) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          r.brandName.toLowerCase().includes(q) ||
          r.doctorName.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.batchNumber.toLowerCase().includes(q) ||
          r.cashierName.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [allRegisterRows, activeCategory, dateRangePreset, startDate, endDate, searchQuery, todayStr]);

  // Group filtered sales by Date for Daily Accordion
  const dateGroupedSales = useMemo(() => {
    const groups = {};
    filteredSales.forEach((r) => {
      const d = r.date || todayStr;
      if (!groups[d]) {
        groups[d] = [];
      }
      groups[d].push(r);
    });

    // Sort dates descending (newest first)
    const sortedKeys = Object.keys(groups).sort((a, b) => new Date(b) - new Date(a));
    return sortedKeys.map((dateKey) => ({
      date: dateKey,
      isToday: dateKey === todayStr || dateKey === new Date().toISOString().split('T')[0],
      items: groups[dateKey],
      totalItemsSold: groups[dateKey].reduce((sum, item) => sum + Number(item.quantity || 1), 0),
      totalValue: groups[dateKey].reduce((sum, item) => sum + Number(item.total || 0), 0),
    }));
  }, [filteredSales, todayStr]);

  const totalFilteredCount = filteredSales.length;
  const totalFilteredUnits = filteredSales.reduce((sum, r) => sum + Number(r.quantity || 1), 0);
  const totalFilteredAmount = filteredSales.reduce((sum, r) => sum + Number(r.total || 0), 0);

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-xl font-extrabold text-slate-900">
            Controlled Substances Daily PDF Register
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Regulatory audit logbook for Narcotics, Steroids &amp; OTC Sales (DRAP Form 6/7 Compliance with Daily Accordion)
          </p>
        </div>

        <button
          onClick={() => setIsPrintModalOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-0 bg-brand px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-brand-hover"
        >
          <Printer size={15} /> Print / Export PDF Register
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3.5 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Category Pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setActiveCategory('ALL')}
              className={`inline-flex cursor-pointer items-center justify-center rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                activeCategory === 'ALL'
                  ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                  : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
              }`}
            >
              All Items ({allRegisterRows.length})
            </button>
            <button
              onClick={() => setActiveCategory('Narcotic')}
              className={`inline-flex cursor-pointer items-center justify-center rounded-full border border-red-300 px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                activeCategory === 'Narcotic'
                  ? 'bg-red-600 text-white shadow-xs hover:bg-red-700'
                  : 'bg-red-50 text-red-600 hover:bg-red-100'
              }`}
            >
              💊 Narcotics Register
            </button>
            <button
              onClick={() => setActiveCategory('Steroid')}
              className={`inline-flex cursor-pointer items-center justify-center rounded-full border border-amber-200 px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                activeCategory === 'Steroid'
                  ? 'bg-amber-700 text-white shadow-xs hover:bg-amber-800'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
              }`}
            >
              🧪 Steroids Register
            </button>
            <button
              onClick={() => setActiveCategory('OTC')}
              className={`inline-flex cursor-pointer items-center justify-center rounded-full border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                activeCategory === 'OTC'
                  ? 'bg-emerald-700 text-white shadow-xs hover:bg-emerald-800'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              🩹 Counter / OTC Register
            </button>
          </div>

          {/* Time Range Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar size={14} className="text-brand" />
            {['TODAY', '7DAYS', '30DAYS', 'CUSTOM'].map((preset) => (
              <button
                key={preset}
                onClick={() => setDateRangePreset(preset)}
                className={`cursor-pointer rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  dateRangePreset === preset
                    ? 'border-brand bg-brand text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {preset === 'TODAY' ? 'Today (Open)' : preset === '7DAYS' ? '7 Days' : preset === '30DAYS' ? '30 Days' : 'Custom'}
              </button>
            ))}

            {dateRangePreset === 'CUSTOM' && (
              <div className="ml-1.5 flex items-center gap-1">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-md border border-slate-300 p-1 text-[10.5px] outline-none focus:border-brand"
                />
                <span className="text-[10px] text-slate-500">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-md border border-slate-300 p-1 text-[10.5px] outline-none focus:border-brand"
                />
              </div>
            )}
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand" />
          <input
            type="text"
            placeholder="Search Medicine Name, Doctor Name, Patient Name, Batch #, or Dispensed Cashier..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-[10px] border border-slate-300 py-2 pl-9 pr-3 text-xs outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </div>
      </div>

      {/* KPI SUMMARY BAR */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <div className="text-[10px] font-bold text-slate-500">LOGGED DISPENSING DATES</div>
          <div className="mt-0.5 text-lg font-black text-slate-900">
            {dateGroupedSales.length} Day Shifts
          </div>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 shadow-xs">
          <div className="text-[10px] font-bold text-red-800">TOTAL CONTROLLED UNITS DISPENSED</div>
          <div className="mt-0.5 text-lg font-black text-red-600">
            {totalFilteredUnits} Tablets / Units
          </div>
        </div>

        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 shadow-xs">
          <div className="text-[10px] font-bold text-green-800">TOTAL REGISTER AUDIT VALUE</div>
          <div className="mt-0.5 text-lg font-black text-green-600">
            Rs. {totalFilteredAmount.toFixed(2)}
          </div>
        </div>
      </div>

      {/* DAILY ACCORDION REGISTER LIST */}
      <div className="flex flex-col gap-3.5">
        {dateGroupedSales.length === 0 ? (
          <div className="rounded-[14px] border border-slate-200 bg-white p-12 text-center text-slate-400 shadow-xs">
            No controlled substances sales recorded for this date selection.
          </div>
        ) : (
          dateGroupedSales.map((group) => {
            const isExpanded = Boolean(expandedDates[group.date]);

            return (
              <div
                key={group.date}
                className={`overflow-hidden rounded-[14px] bg-white shadow-xs ${
                  group.isToday ? 'border-2 border-brand' : 'border border-slate-300'
                }`}
              >
                {/* ACCORDION HEADER CARD */}
                <div
                  onClick={() => toggleDateAccordion(group.date)}
                  className={`flex cursor-pointer select-none items-center justify-between px-5 py-3.5 transition-colors ${
                    group.isToday ? 'bg-sky-50 hover:bg-sky-100/70' : 'bg-slate-50 hover:bg-slate-100/70'
                  } ${isExpanded ? 'border-b border-slate-200' : ''}`}
                >
                  <div className="flex items-center gap-2.5">
                    {isExpanded ? <ChevronDown size={18} className="text-brand" /> : <ChevronRight size={18} className="text-slate-500" />}
                    <div>
                      <div className="flex items-center gap-2 text-[13.5px] font-extrabold text-slate-900">
                        <span>📅 Date: {group.date}</span>
                        {group.isToday && (
                          <span className="rounded-full bg-brand px-2 py-0.5 text-[9.5px] font-extrabold text-white">
                            TODAY (ACTIVE)
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {group.items.length} Dispensing Records • {group.totalItemsSold} Tablets Dispensed
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <div className="text-[10px] text-slate-500">Shift Total:</div>
                      <div className="text-sm font-black text-green-600">
                        Rs. {group.totalValue.toFixed(2)}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-brand">
                      {isExpanded ? '▲ Collapse' : '▼ Click to Expand'}
                    </span>
                  </div>
                </div>

                {/* EXPANDABLE ITEM TABLE */}
                {isExpanded && (
                  <div className="px-5 py-3">
                    <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                      <table className="w-full border-collapse text-left text-[11px]">
                        <thead>
                          <tr>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Time</th>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Medicine Name</th>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Category Tag</th>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Batch #</th>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Qty Sold</th>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Prescribing Doctor</th>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Patient Name</th>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Dispensed By</th>
                            <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Total (Rs.)</th>
                          </tr>
                        </thead>
                        <tbody className="[&_tr:last-child>td]:border-b-0">
                          {group.items.map((r, rIdx) => (
                            <tr key={rIdx} className="transition-colors hover:bg-slate-50/70">
                              <td className="border-b border-slate-200 px-4 py-3.5 font-mono text-slate-500">{r.time}</td>
                              <td className="border-b border-slate-200 px-4 py-3.5 font-bold text-slate-900">{r.brandName}</td>
                              <td className="border-b border-slate-200 px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider ${
                                    r.controlledType === 'Narcotic'
                                      ? 'bg-red-50 text-red-500'
                                      : r.controlledType === 'Steroid'
                                      ? 'border border-amber-200 bg-amber-50 text-amber-700'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {r.controlledType}
                                </span>
                              </td>
                              <td className="border-b border-slate-200 px-4 py-3.5 font-mono text-slate-900">{r.batchNumber}</td>
                              <td className="border-b border-slate-200 px-4 py-3.5 text-center font-bold text-slate-900">{r.quantity} {r.unitSelection}s</td>
                              <td className="border-b border-slate-200 px-4 py-3.5 text-[10.5px] text-slate-900">{r.doctorName}</td>
                              <td className="border-b border-slate-200 px-4 py-3.5 font-semibold text-slate-900">{r.customerName}</td>
                              <td className="border-b border-slate-200 px-4 py-3.5 text-[10.5px] font-semibold text-brand">{r.cashierName}</td>
                              <td className="border-b border-slate-200 px-4 py-3.5 text-right font-extrabold text-green-600">Rs. {Number(r.total || 0).toFixed(2)}</td>
                            </tr>
                          ))}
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

      {/* HIERARCHICAL PRINT REGISTER MODAL */}
      {isPrintModalOpen && (
        <PrintControlledRegisterModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          records={filteredSales}
          activeCategory={activeCategory}
        />
      )}
    </div>
  );
};

export default ControlledSubstancesPage;
