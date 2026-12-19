import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Receipt,
  Search,
  Printer,
  FileText,
  RotateCcw,
  Eye,
  Clock,
} from 'lucide-react';
import { useSales } from '../context/SalesContext';
import { getInvoiceReturnSummary } from '../utils/salesReturnsUtils';
import { fromPaisa, toPaisa } from '../utils/arithmetic';
import { useTableKeyboardNav } from '../hooks/useTableKeyboardNav';
import TransactionDetailModal from '../components/modals/TransactionDetailModal';
import RetailSalesReturnModal from '../components/modals/RetailSalesReturnModal';
import ThermalPrintModal from '../components/modals/ThermalPrintModal';
import A4InvoicePrintModal from '../components/modals/A4InvoicePrintModal';

const DATE_PRESETS = [
  { id: 'ALL', label: 'All Dates' },
  { id: 'TODAY', label: 'Today' },
  { id: '7D', label: 'Last 7 Days' },
  { id: '30D', label: 'Last 30 Days' },
];

export const SalesHistoryPage = () => {
  const { invoices = [], returns = [] } = useSales();

  const [activeTab, setActiveTab] = useState('INVOICES'); // 'INVOICES' | 'RETURNS'
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [datePreset, setDatePreset] = useState('ALL');
  const [customDate, setCustomDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 40;

  // Modals State
  const [detailInvoice, setDetailInvoice] = useState(null);
  const [returnInvoice, setReturnInvoice] = useState(null);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [thermalInvoice, setThermalInvoice] = useState(null);
  const [a4Invoice, setA4Invoice] = useState(null);

  const searchInputRef = useRef(null);

  useEffect(() => {
    const onFocusSearch = () => {
      if (searchInputRef.current) searchInputRef.current.focus();
    };
    window.addEventListener('pharmalink:focus-search', onFocusSearch);
    return () => window.removeEventListener('pharmalink:focus-search', onFocusSearch);
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];

  const isWithinDateFilter = (recordDate) => {
    const dStr = String(recordDate || '').trim();
    if (customDate) return dStr === customDate;
    if (datePreset === 'ALL') return true;
    if (datePreset === 'TODAY') return dStr === todayStr;
    if (!dStr) return false;
    const dTime = new Date(dStr).getTime();
    if (isNaN(dTime)) return false;
    const diffDays = (new Date(todayStr).getTime() - dTime) / 86400000;
    if (datePreset === '7D') return diffDays >= 0 && diffDays <= 7;
    if (datePreset === '30D') return diffDays >= 0 && diffDays <= 30;
    return true;
  };

  // Filtered Invoices
  const filteredInvoices = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return invoices.filter((inv) => {
      if (!isWithinDateFilter(inv.date)) return false;

      const isCredit =
        inv.paymentMode === 'CREDIT' ||
        inv.paymentMode === 'Credit / Khata' ||
        inv.paymentStatus === 'NOT_PAID';
      if (paymentFilter === 'CASH' && isCredit) return false;
      if (paymentFilter === 'CREDIT' && !isCredit) return false;

      if (q) {
        const itemsText = (inv.items || [])
          .map((i) => `${i.name || i.brandName || ''} ${i.batchNo || i.batchNumber || ''}`)
          .join(' ')
          .toLowerCase();
        return (
          String(inv.invoiceNo || inv.id || '').toLowerCase().includes(q) ||
          String(inv.customerName || inv.patient?.name || '').toLowerCase().includes(q) ||
          String(inv.customerPhone || inv.patient?.phone || '').toLowerCase().includes(q) ||
          String(inv.cashierName || inv.salesPerson || '').toLowerCase().includes(q) ||
          itemsText.includes(q)
        );
      }
      return true;
    });
  }, [invoices, searchQuery, paymentFilter, datePreset, customDate, todayStr]);

  // Filtered Returns
  const filteredReturns = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return returns.filter((ret) => {
      if (!isWithinDateFilter(ret.date || ret.returnDate)) return false;
      if (q) {
        const itemsText = (ret.items || [])
          .map((i) => `${i.name || i.brandName || ''}`)
          .join(' ')
          .toLowerCase();
        return (
          String(ret.id || '').toLowerCase().includes(q) ||
          String(ret.invoiceNo || ret.originalInvoiceNo || '').toLowerCase().includes(q) ||
          String(ret.customerName || '').toLowerCase().includes(q) ||
          String(ret.reason || '').toLowerCase().includes(q) ||
          itemsText.includes(q)
        );
      }
      return true;
    });
  }, [returns, searchQuery, datePreset, customDate, todayStr]);

  const activeList = activeTab === 'INVOICES' ? filteredInvoices : filteredReturns;
  const totalPages = Math.max(1, Math.ceil(activeList.length / ITEMS_PER_PAGE));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return activeList.slice(start, start + ITEMS_PER_PAGE);
  }, [activeList, currentPage]);

  // Financial KPIs (integer-paisa accurate)
  const kpis = useMemo(() => {
    let totalSalesPaisa = 0;
    let cashSalesPaisa = 0;
    let creditSalesPaisa = 0;

    for (const inv of invoices) {
      const amtPaisa = toPaisa(inv.netTotal ?? inv.grandTotal ?? inv.subtotal ?? 0);
      totalSalesPaisa += amtPaisa;
      const isCredit =
        inv.paymentMode === 'CREDIT' ||
        inv.paymentMode === 'Credit / Khata' ||
        inv.paymentStatus === 'NOT_PAID';
      if (isCredit) creditSalesPaisa += amtPaisa;
      else cashSalesPaisa += amtPaisa;
    }

    const totalRefundsPaisa = returns.reduce(
      (sum, r) => sum + toPaisa(r.refundAmount ?? r.totalRefund ?? r.amount ?? 0),
      0
    );

    return {
      totalSales: fromPaisa(totalSalesPaisa),
      cashSales: fromPaisa(cashSalesPaisa),
      creditSales: fromPaisa(creditSalesPaisa),
      totalRefunds: fromPaisa(totalRefundsPaisa),
    };
  }, [invoices, returns]);

  const anyModalOpen =
    Boolean(detailInvoice) ||
    isReturnModalOpen ||
    Boolean(thermalInvoice) ||
    Boolean(a4Invoice);

  const openReturnForInvoice = (inv) => {
    setReturnInvoice(inv || null);
    setIsReturnModalOpen(true);
  };

  const { activeIndex, setActiveIndex } = useTableKeyboardNav(paginatedRows.length, {
    isDisabled: anyModalOpen,
    onEnter: (idx) => {
      if (activeTab === 'INVOICES' && paginatedRows[idx]) {
        setDetailInvoice(paginatedRows[idx]);
      }
    },
    onPrevGroup: () => {
      setActiveTab((prev) => (prev === 'RETURNS' ? 'INVOICES' : 'RETURNS'));
      setCurrentPage(1);
    },
    onNextGroup: () => {
      setActiveTab((prev) => (prev === 'INVOICES' ? 'RETURNS' : 'INVOICES'));
      setCurrentPage(1);
    },
    customAltActions: {
      t: (idx) => {
        if (activeTab === 'INVOICES' && paginatedRows[idx]) {
          setThermalInvoice(paginatedRows[idx]);
        }
      },
      a: (idx) => {
        if (activeTab === 'INVOICES' && paginatedRows[idx]) {
          setA4Invoice(paginatedRows[idx]);
        }
      },
      b: (idx) => {
        if (activeTab === 'INVOICES' && paginatedRows[idx]) {
          openReturnForInvoice(paginatedRows[idx]);
        }
      },
    },
  });

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* HEADER BANNER */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sky-600 px-5 py-3.5 text-white shadow-xs">
        <div className="flex items-center gap-2.5">
          <Receipt size={22} className="shrink-0 text-white" />
          <div>
            <h3 className="m-0 text-base font-extrabold">
              Sales History, Invoice Reprints &amp; Returns
            </h3>
            <p className="m-0 text-[11px] text-white/90">
              Search past receipts, inspect itemized FEFO batches, reprint 80mm / A4 bills, and process partial or full returns
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-sky-600">
            {invoices.length} Invoices • {returns.length} Returns
          </span>
          <button
            type="button"
            onClick={() => openReturnForInvoice(null)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-red-600 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs transition-colors hover:bg-red-700"
          >
            <RotateCcw size={13} /> Process Return by Receipt #
          </button>
        </div>
      </div>

      {/* KPI SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="kpi-card rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Billed Sales</div>
          <div className="mt-1 text-2xl font-black text-slate-900">
            Rs. {kpis.totalSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">{invoices.length} total invoice(s)</div>
        </div>

        <div className="kpi-card rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Cash POS Sales</div>
          <div className="mt-1 text-2xl font-black text-emerald-700">
            Rs. {kpis.cashSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">Immediate counter settlements</div>
        </div>

        <div className="kpi-card rounded-2xl border border-sky-200 bg-sky-50/50 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800">Credit / Khata Sales</div>
          <div className="mt-1 text-2xl font-black text-sky-700">
            Rs. {kpis.creditSales.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-0.5 text-[11px] text-sky-700">Recorded to Khata ledger</div>
        </div>

        <div className="kpi-card rounded-2xl border border-red-200 bg-red-50/50 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-red-800">Returns &amp; Refunds</div>
          <div className="mt-1 text-2xl font-black text-red-700">
            Rs. {kpis.totalRefunds.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-0.5 text-[11px] text-red-700">{returns.length} return slip(s) issued</div>
        </div>
      </div>

      {/* SEARCH, TABS & FILTER BAR */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('INVOICES');
                setCurrentPage(1);
                setActiveIndex(0);
              }}
              className={`cursor-pointer rounded-lg border-0 px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                activeTab === 'INVOICES'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Sales Invoices ({filteredInvoices.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('RETURNS');
                setCurrentPage(1);
                setActiveIndex(0);
              }}
              className={`cursor-pointer rounded-lg border-0 px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                activeTab === 'RETURNS'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Returns &amp; Refunds ({filteredReturns.length})
            </button>
          </div>

          <span className="text-[11px] text-slate-500">
            Keyboard: <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">↑↓</kbd> row •{' '}
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd> view •{' '}
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Alt+T</kbd> 80mm •{' '}
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Alt+A</kbd> A4 •{' '}
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Alt+B</kbd> return •{' '}
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Shift+←/→</kbd> tab
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-full sm:w-[360px]">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sky-600" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search Invoice #, Customer, Phone, Medicine, Batch... (Alt+S)"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-[10px] border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'INVOICES' && (
              <select
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-sky-600"
              >
                <option value="ALL">All Payment Modes</option>
                <option value="CASH">Cash Sales Only</option>
                <option value="CREDIT">Credit / Khata Only</option>
              </select>
            )}

            <div className="flex flex-wrap gap-1">
              {DATE_PRESETS.map((dp) => (
                <button
                  key={dp.id}
                  type="button"
                  onClick={() => {
                    setDatePreset(dp.id);
                    setCustomDate('');
                    setCurrentPage(1);
                  }}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-colors ${
                    !customDate && datePreset === dp.id
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {dp.label}
                </button>
              ))}
            </div>

            <input
              type="date"
              value={customDate}
              onChange={(e) => {
                setCustomDate(e.target.value);
                setCurrentPage(1);
              }}
              title="Filter by exact date"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-600"
            />
          </div>
        </div>
      </div>

      {/* DATA TABLE CONTAINER */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          {activeTab === 'INVOICES' ? (
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Invoice #</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Date &amp; Time</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Customer / Patient</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Items Summary</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Payment &amp; Return Status</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Net Total</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody className="[&>tr:last-child>td]:border-b-0">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <Clock size={30} className="mx-auto mb-2 block text-slate-400" />
                      <div className="text-[13px] font-bold text-slate-900">No Matching Sales Invoices</div>
                      <div className="mt-1 text-xs">
                        Completed POS checkouts appear here automatically with 80mm thermal, A4 reprint, and return support.
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((inv, idx) => {
                    const isHighlighted = idx === activeIndex;
                    const isCredit =
                      inv.paymentMode === 'CREDIT' ||
                      inv.paymentMode === 'Credit / Khata' ||
                      inv.paymentStatus === 'NOT_PAID';
                    const retSummary = getInvoiceReturnSummary(inv, returns);
                    const netTotal = Number(inv.netTotal ?? inv.grandTotal ?? inv.subtotal ?? 0);
                    const itemsList = inv.items || [];
                    const firstItemNames = itemsList
                      .slice(0, 2)
                      .map((i) => i.name || i.brandName)
                      .filter(Boolean)
                      .join(', ');

                    return (
                      <tr
                        key={inv.invoiceNo || inv.id || idx}
                        onClick={() => setActiveIndex(idx)}
                        className={`cursor-pointer transition-colors ${
                          isHighlighted
                            ? 'bg-sky-50/80 ring-1 ring-inset ring-sky-400'
                            : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="border-b border-slate-200 px-4 py-3.5 font-mono font-bold text-sky-700">
                          {inv.invoiceNo || inv.id}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-200 px-4 py-3.5 text-slate-700">
                          <div className="font-semibold text-slate-900">{inv.date || '-'}</div>
                          <div className="text-[10px] text-slate-500">{inv.time || ''}</div>
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5">
                          <div className="font-bold text-slate-900">
                            {inv.customerName || inv.patient?.name || 'Walk-in Cash Customer'}
                          </div>
                          {(inv.customerPhone || inv.patient?.phone) && (
                            <div className="text-[10px] text-slate-500">
                              {inv.customerPhone || inv.patient?.phone}
                            </div>
                          )}
                        </td>
                        <td className="max-w-[260px] border-b border-slate-200 px-4 py-3.5 text-slate-700">
                          <div className="font-semibold text-slate-900">
                            {itemsList.length} item(s)
                          </div>
                          {firstItemNames && (
                            <div className="truncate text-[10px] text-slate-500">
                              {firstItemNames}
                              {itemsList.length > 2 ? ` +${itemsList.length - 2} more` : ''}
                            </div>
                          )}
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                isCredit
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {isCredit ? 'Credit / Khata' : inv.paymentMode || 'Cash'}
                            </span>
                            {retSummary.returnStatus === 'FULL' && (
                              <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                                Returned
                              </span>
                            )}
                            {retSummary.returnStatus === 'PARTIAL' && (
                              <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                                Partial Return
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-200 px-4 py-3.5 text-right font-extrabold text-slate-900">
                          Rs. {netTotal.toFixed(2)}
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailInvoice(inv);
                              }}
                              title="View Invoice Breakdown (Enter)"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-800 hover:bg-slate-50"
                            >
                              <Eye size={11} /> View
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setThermalInvoice(inv);
                              }}
                              title="Reprint 80mm Thermal Receipt (Alt+T)"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-[10.5px] font-bold text-sky-700 hover:bg-sky-100"
                            >
                              <Printer size={11} /> 80mm
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setA4Invoice(inv);
                              }}
                              title="Reprint A4 Commercial Invoice (Alt+A)"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-800 hover:bg-slate-50"
                            >
                              <FileText size={11} /> A4
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openReturnForInvoice(inv);
                              }}
                              title="Process Return / Refund (Alt+B)"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[10.5px] font-bold text-red-700 hover:bg-red-100"
                            >
                              <RotateCcw size={11} /> Return
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Return ID</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Original Invoice #</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Date &amp; Time</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Customer</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Items Restocked</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Reason &amp; Staff</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Cash Refund</th>
                </tr>
              </thead>
              <tbody className="[&>tr:last-child>td]:border-b-0">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                      <RotateCcw size={30} className="mx-auto mb-2 block text-slate-400" />
                      <div className="text-[13px] font-bold text-slate-900">No Sales Returns Recorded Yet</div>
                      <div className="mt-1 text-xs">
                        Processed customer returns automatically restock shelf/FEFO batches and log refund amounts here.
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((ret, idx) => {
                    const isHighlighted = idx === activeIndex;
                    const refundAmt = Number(ret.refundAmount ?? ret.totalRefund ?? ret.amount ?? 0);
                    const retSummaryText = (ret.items || [])
                      .map((i) => `${i.name || i.brandName} (${i.qty || i.quantity})`)
                      .join(', ');

                    return (
                      <tr
                        key={ret.id || idx}
                        onClick={() => setActiveIndex(idx)}
                        className={`transition-colors ${
                          isHighlighted ? 'bg-red-50/70 ring-1 ring-inset ring-red-300' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="border-b border-slate-200 px-4 py-3.5 font-mono font-bold text-red-700">
                          {ret.id}
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5 font-mono font-bold text-sky-700">
                          {ret.invoiceNo || ret.originalInvoiceNo}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-200 px-4 py-3.5 text-slate-700">
                          <div className="font-semibold text-slate-900">{ret.date || ret.returnDate}</div>
                          <div className="text-[10px] text-slate-500">{ret.time || ''}</div>
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5 font-semibold text-slate-900">
                          {ret.customerName || 'Walk-in Cash Customer'}
                        </td>
                        <td className="max-w-[260px] border-b border-slate-200 px-4 py-3.5 text-slate-700">
                          {retSummaryText || `${ret.totalUnitsReturned || 0} unit(s)`}
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5 text-slate-700">
                          <div className="font-semibold text-slate-900">{ret.reason || 'Counter Return'}</div>
                          <div className="text-[10px] text-slate-500">By: {ret.processedBy || 'Staff'}</div>
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-200 px-4 py-3.5 text-right font-black text-red-600">
                          − Rs. {refundAmt.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* PAGINATION */}
        {activeList.length > ITEMS_PER_PAGE && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-2 pt-3">
            <div className="text-[11px] text-slate-500">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* TRANSACTION BREAKDOWN MODAL */}
      <TransactionDetailModal
        isOpen={Boolean(detailInvoice)}
        onClose={() => setDetailInvoice(null)}
        transaction={detailInvoice}
        onPrintThermal={(inv) => {
          setDetailInvoice(null);
          setThermalInvoice(inv);
        }}
        onPrintA4={(inv) => {
          setDetailInvoice(null);
          setA4Invoice(inv);
        }}
        onProcessReturn={(inv) => {
          setDetailInvoice(null);
          openReturnForInvoice(inv);
        }}
      />

      {/* SALES RETURN & RESTOCK MODAL */}
      <RetailSalesReturnModal
        isOpen={isReturnModalOpen}
        onClose={() => {
          setIsReturnModalOpen(false);
          setReturnInvoice(null);
        }}
        initialInvoice={returnInvoice}
      />

      {/* 80MM THERMAL REPRINT PORTAL MODAL */}
      {thermalInvoice && (
        <ThermalPrintModal
          invoice={thermalInvoice}
          onClose={() => setThermalInvoice(null)}
        />
      )}

      {/* A4 INVOICE REPRINT PORTAL MODAL */}
      {a4Invoice && (
        <A4InvoicePrintModal
          invoice={a4Invoice}
          onClose={() => setA4Invoice(null)}
        />
      )}
    </div>
  );
};

export default SalesHistoryPage;
