import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ShieldAlert,
  Search,
  Download,
  Printer,
  PlusCircle,
  Edit3,
  Trash2,
  AlertTriangle,
  Info,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import { filterAuditLogs, exportAuditLogsToCsv } from '../utils/salesReturnsUtils';
import { useTableKeyboardNav } from '../hooks/useTableKeyboardNav';

const SEVERITY_FILTERS = ['ALL', 'ADD', 'EDIT', 'WARN', 'DELETE', 'SECURITY', 'INFO'];

export const AuditLogPage = () => {
  const { auditLogs = [] } = useInventory();
  const { isAdmin, currentShop } = useAuth();

  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedDate, setSelectedDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 50;

  const searchInputRef = useRef(null);

  useEffect(() => {
    const onFocusSearch = () => {
      if (searchInputRef.current) searchInputRef.current.focus();
    };
    window.addEventListener('pharmalink:focus-search', onFocusSearch);
    return () => window.removeEventListener('pharmalink:focus-search', onFocusSearch);
  }, []);

  const filteredLogs = useMemo(
    () => filterAuditLogs(auditLogs, { query, type: selectedType, date: selectedDate }),
    [auditLogs, query, selectedType, selectedDate]
  );

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / ITEMS_PER_PAGE));
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredLogs.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredLogs, currentPage]);

  const { activeIndex } = useTableKeyboardNav(paginatedLogs.length, {
    onPrevGroup: () => setCurrentPage((p) => Math.max(1, p - 1)),
    onNextGroup: () => setCurrentPage((p) => Math.min(totalPages, p + 1)),
  });

  const kpiStats = useMemo(() => {
    const todayPrefix = new Date().toISOString().split('T')[0];
    let warningDeleteCount = 0;
    let editCount = 0;
    let todayCount = 0;
    for (const log of auditLogs) {
      const t = String(log.type || 'INFO').toUpperCase();
      if (t === 'WARN' || t === 'DELETE' || t === 'SECURITY') warningDeleteCount++;
      if (t === 'EDIT') editCount++;
      if (String(log.timestamp || '').startsWith(todayPrefix)) todayCount++;
    }
    return {
      total: auditLogs.length,
      warningDeleteCount,
      editCount,
      todayCount,
    };
  }, [auditLogs]);

  const getSeverityBadge = (type) => {
    const t = String(type || 'INFO').toUpperCase();
    if (t === 'DELETE') {
      return {
        label: 'DELETE',
        Icon: Trash2,
        cls: 'bg-red-100 text-red-800 border-red-200',
      };
    }
    if (t === 'WARN') {
      return {
        label: 'WARN',
        Icon: AlertTriangle,
        cls: 'bg-amber-100 text-amber-800 border-amber-200',
      };
    }
    if (t === 'SECURITY') {
      return {
        label: 'SECURITY',
        Icon: ShieldAlert,
        cls: 'bg-purple-100 text-purple-800 border-purple-200',
      };
    }
    if (t === 'EDIT') {
      return {
        label: 'EDIT',
        Icon: Edit3,
        cls: 'bg-sky-100 text-sky-800 border-sky-200',
      };
    }
    if (t === 'ADD') {
      return {
        label: 'ADD',
        Icon: PlusCircle,
        cls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
    }
    return {
      label: t || 'INFO',
      Icon: Info,
      cls: 'bg-slate-100 text-slate-700 border-slate-200',
    };
  };

  const handleExportCsv = () => {
    const csv = exportAuditLogsToCsv(filteredLogs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pharmalink_audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center font-sans">
        <ShieldAlert size={40} className="mb-3 text-red-500" />
        <h3 className="m-0 text-base font-extrabold text-slate-900">Admin Access Only</h3>
        <p className="mt-1 text-xs text-slate-500">
          Activity &amp; Security Audit Logs can only be viewed by Store Administrators.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* HEADER BANNER */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sky-600 px-5 py-3.5 text-white shadow-xs">
        <div className="flex items-center gap-2.5">
          <ShieldCheck size={22} className="shrink-0 text-white" />
          <div>
            <h3 className="m-0 text-base font-extrabold">
              Activity &amp; Security Audit Log Viewer
            </h3>
            <p className="m-0 text-[11px] text-white/90">
              Tamper-visible operational trail of stock edits, deletions, sales returns, shift closings, and staff/security changes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-sky-600">
            {auditLogs.length} Events Logged
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-white px-3 py-1.5 text-[11px] font-bold text-sky-600 shadow-xs transition-colors hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={13} /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/45 bg-white/20 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/30"
          >
            <Printer size={13} /> Print Report
          </button>
        </div>
      </div>

      {/* PRINT HEADER (VISIBLE IN PRINT ONLY) */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-2 text-center">
        <h2 className="m-0 text-lg font-black text-slate-900">
          {currentShop?.shopName || 'Retail Medical Store'} — Security &amp; Activity Audit Trail
        </h2>
        <div className="text-xs text-slate-600">
          Generated on {new Date().toLocaleString()} • {filteredLogs.length} Record(s)
        </div>
      </div>

      {/* KPI SUMMARY CARDS */}
      <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="kpi-card rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Logged Events</div>
          <div className="mt-1 text-2xl font-black text-slate-900">{kpiStats.total}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">Complete store timeline</div>
        </div>

        <div className="kpi-card rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Alerts / Deletions / Returns</div>
          <div className="mt-1 text-2xl font-black text-amber-700">{kpiStats.warningDeleteCount}</div>
          <div className="mt-0.5 text-[11px] text-amber-700">High-attention security events</div>
        </div>

        <div className="kpi-card rounded-2xl border border-sky-200 bg-sky-50/50 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800">Price &amp; Stock Edits</div>
          <div className="mt-1 text-2xl font-black text-sky-700">{kpiStats.editCount}</div>
          <div className="mt-0.5 text-[11px] text-sky-700">Catalog adjustments recorded</div>
        </div>

        <div className="kpi-card rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Today&apos;s Events</div>
          <div className="mt-1 text-2xl font-black text-emerald-700">{kpiStats.todayCount}</div>
          <div className="mt-0.5 text-[11px] text-emerald-700">Activity recorded today</div>
        </div>
      </div>

      {/* SEARCH & SEVERITY FILTER BAR */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="relative w-full max-w-full sm:w-[340px]">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sky-600" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search action, medicine, user, or details... (Alt+S)"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full rounded-[10px] border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1">
            {SEVERITY_FILTERS.map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => {
                  setSelectedType(sev);
                  setCurrentPage(1);
                }}
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-colors ${
                  selectedType === sev
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setCurrentPage(1);
            }}
            title="Filter logs by specific date"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-600"
          />
          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear Date
            </button>
          )}
        </div>
      </div>

      {/* AUDIT TRAIL TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-bold text-slate-800">
            Showing {filteredLogs.length} Audit Event(s)
          </span>
          <span className="no-print text-[11px]">
            Keyboard: <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">↑</kbd>{' '}
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">↓</kbd> highlight •{' '}
            <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Shift+←/→</kbd> page
          </span>
        </div>

        <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Timestamp</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Severity</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Action</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Target Record</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Change / Security Details</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Performed By</th>
              </tr>
            </thead>
            <tbody className="[&>tr:last-child>td]:border-b-0">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    <Clock size={30} className="mx-auto mb-2 block text-slate-400" />
                    <div className="text-[13px] font-bold text-slate-900">No Audit Events Recorded Yet</div>
                    <div className="mt-1 text-xs">
                      Actions such as stock edits, deletions, sales returns, Khata recoveries, shift closings, and staff updates appear here automatically.
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log, idx) => {
                  const sev = getSeverityBadge(log.type);
                  const SevIcon = sev.Icon;
                  const isHighlighted = idx === activeIndex;

                  return (
                    <tr
                      key={log.id || idx}
                      className={`transition-colors ${
                        isHighlighted ? 'bg-sky-50/80 ring-1 ring-inset ring-sky-400' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-mono text-[10.5px] text-slate-600">
                        <div>{log.timestamp || '-'}</div>
                        <div className="text-[9.5px] text-slate-400">{log.id}</div>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-3">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${sev.cls}`}>
                          <SevIcon size={11} /> {sev.label}
                        </span>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-3 font-bold text-slate-900">
                        {log.actionTitle || 'System Action'}
                      </td>
                      <td className="border-b border-slate-200 px-4 py-3 font-semibold text-sky-700">
                        {log.itemBrandName || '-'}
                      </td>
                      <td className="max-w-[380px] border-b border-slate-200 px-4 py-3 text-slate-700 leading-relaxed">
                        {log.details || '-'}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold text-slate-800">
                        {log.performedBy || 'System'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        {filteredLogs.length > ITEMS_PER_PAGE && (
          <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-2 pt-3">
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
    </div>
  );
};

export default AuditLogPage;
