import React, { useState, useMemo } from 'react';
import {
  ClipboardCheck,
  Play,
  Lock,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Clock,
  DollarSign,
  History,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useSales } from '../context/SalesContext';
import { useCustomerDebt } from '../context/CustomerDebtContext';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import { calcShiftReconciliation, fromPaisa, toPaisa } from '../utils/arithmetic';

export const ShiftClosingPage = () => {
  const { activeShift, shiftHistory = [], openShift, closeShift } = useFinance();
  const { invoices = [], returns = [] } = useSales();
  const { debtCustomers = [] } = useCustomerDebt();
  const { addAuditLog } = useInventory();
  const { user, currentShop } = useAuth();

  // Open Shift Form State
  const [shiftLabel, setShiftLabel] = useState('Morning Shift');
  const [openingFloatInput, setOpeningFloatInput] = useState('0');
  const [openingNotes, setOpeningNotes] = useState('');

  // Close Shift Form State
  const [countedCashInput, setCountedCashInput] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  // Z-Report Print Modal State
  const [selectedReportShift, setSelectedReportShift] = useState(null);

  const todayStr = new Date().toISOString().split('T')[0];

  // Live Reconciliation Totals for Active Shift (integer-paisa safe arithmetic)
  const shiftMetrics = useMemo(() => {
    const targetDate = activeShift?.date || todayStr;
    const dayInvoices = invoices.filter((inv) => inv.date === targetDate);

    const cashInvoices = dayInvoices.filter(
      (inv) =>
        inv.paymentMode !== 'CREDIT' &&
        inv.paymentMode !== 'Credit / Khata' &&
        inv.paymentStatus !== 'NOT_PAID'
    );
    const creditInvoices = dayInvoices.filter(
      (inv) =>
        inv.paymentMode === 'CREDIT' ||
        inv.paymentMode === 'Credit / Khata' ||
        inv.paymentStatus === 'NOT_PAID'
    );

    const cashSalesTotal = fromPaisa(
      cashInvoices.reduce((sum, inv) => sum + toPaisa(inv.netTotal || inv.subtotal || 0), 0)
    );
    const creditSalesTotal = fromPaisa(
      creditInvoices.reduce((sum, inv) => sum + toPaisa(inv.netTotal || inv.subtotal || 0), 0)
    );

    const khataCashTotal = fromPaisa(
      debtCustomers.reduce((sum, cust) => {
        const recoveredPaisa = (cust.settledCyclesHistory || [])
          .filter((cy) => cy.settledDate === targetDate && (cy.paymentMode || 'Cash') === 'Cash')
          .reduce((cSum, cy) => cSum + toPaisa(cy.settledAmount || 0), 0);
        return sum + recoveredPaisa;
      }, 0)
    );

    const cashReturnsTotal = fromPaisa(
      returns
        .filter((r) => (r.date || r.returnDate) === targetDate)
        .reduce((sum, r) => sum + toPaisa(r.refundAmount || r.totalRefund || r.amount || 0), 0)
    );

    const openingFloat = Number(activeShift?.openingFloat || 0);
    const { expectedCash } = calcShiftReconciliation({
      openingFloat,
      cashSalesTotal,
      khataCashTotal,
      cashReturnsTotal,
    });

    return {
      billsCount: dayInvoices.length,
      cashBillsCount: cashInvoices.length,
      creditBillsCount: creditInvoices.length,
      openingFloat,
      cashSalesTotal,
      creditSalesTotal,
      khataCashTotal,
      cashReturnsTotal,
      expectedCash,
    };
  }, [activeShift, invoices, returns, debtCustomers, todayStr]);

  const parsedCountedCash = countedCashInput === '' ? null : Number(countedCashInput);
  const liveVariance =
    parsedCountedCash !== null && !isNaN(parsedCountedCash)
      ? calcShiftReconciliation({
          openingFloat: shiftMetrics.openingFloat,
          cashSalesTotal: shiftMetrics.cashSalesTotal,
          khataCashTotal: shiftMetrics.khataCashTotal,
          cashReturnsTotal: shiftMetrics.cashReturnsTotal,
          actualCashCounted: parsedCountedCash,
        }).variance
      : null;

  const handleStartShift = (e) => {
    e.preventDefault();
    const floatVal = Number(openingFloatInput);
    if (isNaN(floatVal) || floatVal < 0) {
      alert('Opening cash float must be 0 or greater.');
      return;
    }
    const opened = openShift({
      openingFloat: floatVal,
      shiftLabel,
      notes: openingNotes,
      openedBy: user?.name || 'Counter Cashier',
    });
    if (opened && typeof addAuditLog === 'function') {
      addAuditLog(
        'Shift Opened',
        opened.shiftLabel,
        `Shift #${opened.id} opened with Rs. ${floatVal.toFixed(2)} cash drawer float.`,
        'INFO',
        user?.name || 'Counter Cashier'
      );
    }
    setOpeningNotes('');
    setCountedCashInput('');
  };

  const handleCloseShiftSubmit = (e) => {
    e.preventDefault();
    if (!activeShift) return;
    if (countedCashInput === '' || isNaN(Number(countedCashInput)) || Number(countedCashInput) < 0) {
      alert('Please enter the actual physical cash counted in the drawer.');
      return;
    }

    const closed = closeShift({
      actualCashCounted: Number(countedCashInput),
      expectedCash: shiftMetrics.expectedCash,
      cashSalesTotal: shiftMetrics.cashSalesTotal,
      creditSalesTotal: shiftMetrics.creditSalesTotal,
      khataCashTotal: shiftMetrics.khataCashTotal,
      cashReturnsTotal: shiftMetrics.cashReturnsTotal,
      billsCount: shiftMetrics.billsCount,
      closedBy: user?.name || 'Counter Cashier',
      closingNotes,
    });

    if (closed) {
      if (typeof addAuditLog === 'function') {
        const hasVariance = Math.abs(Number(closed.variance || 0)) >= 0.01;
        addAuditLog(
          'Daily Shift Closed (Z-Report)',
          `${closed.shiftLabel} (${closed.id})`,
          `Expected Rs. ${Number(closed.expectedCash).toFixed(2)}, Counted Rs. ${Number(closed.actualCashCounted).toFixed(2)}, Variance: Rs. ${Number(closed.variance).toFixed(2)}.`,
          hasVariance ? 'WARN' : 'SECURITY',
          user?.name || 'Counter Cashier'
        );
      }
      setCountedCashInput('');
      setClosingNotes('');
      setSelectedReportShift(closed);
    }
  };

  const getVarianceBadge = (variance) => {
    if (Math.abs(variance) < 0.01) {
      return {
        label: 'Balanced ✓',
        badgeClass: 'bg-green-100 text-green-800 border-green-300',
      };
    }
    if (variance < 0) {
      return {
        label: `Shortage: -Rs. ${Math.abs(variance).toFixed(2)}`,
        badgeClass: 'bg-red-100 text-red-800 border-red-300',
      };
    }
    return {
      label: `Surplus: +Rs. ${variance.toFixed(2)}`,
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    };
  };

  return (
    <div className="flex flex-col gap-[1.15rem] font-sans">
      {/* HEADER BANNER */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand px-5 py-3.5 text-white shadow-xs">
        <div className="flex items-center gap-2.5">
          <ClipboardCheck size={22} className="shrink-0 text-white" />
          <div>
            <h3 className="m-0 text-base font-extrabold">
              Daily Shift Closing &amp; Cash Register Reconciliation
            </h3>
            <p className="m-0 text-[11px] opacity-90">
              Open shift float, auto-reconcile cash sales, Khata cash recoveries &amp; returns, and generate Z-Reports
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold ${
            activeShift ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
          }`}
        >
          {activeShift ? `● SHIFT OPEN (${activeShift.shiftLabel})` : '○ NO ACTIVE SHIFT'}
        </span>
      </div>

      {/* ACTIVE SHIFT CONSOLE OR OPEN NEW SHIFT FORM */}
      {!activeShift ? (
        <div className="rounded-[14px] border border-slate-200 bg-white p-5.5 shadow-xs">
          <div className="mb-4 border-b border-slate-100 pb-2.5">
            <h4 className="m-0 flex items-center gap-1.5 text-[15px] font-extrabold text-slate-900">
              <Play size={16} className="text-brand" /> Start / Open Counter Shift
            </h4>
            <p className="mt-1 text-xs text-slate-500">
              Enter the opening cash float placed in the counter drawer to begin shift cash tracking.
            </p>
          </div>

          <form onSubmit={handleStartShift} className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] items-end gap-3.5">
            <div>
              <label className="mb-1 block text-[11.5px] font-bold text-slate-700">
                Shift Name *
              </label>
              <select
                value={shiftLabel}
                onChange={(e) => setShiftLabel(e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2 text-[12.5px] outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
              >
                <option value="Morning Shift">Morning Shift</option>
                <option value="Evening Shift">Evening Shift</option>
                <option value="Night Shift">Night Shift</option>
                <option value="Full Day Shift">Full Day Shift</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-bold text-slate-700">
                Opening Cash Float (Rs.) *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 5000"
                value={openingFloatInput}
                onChange={(e) => setOpeningFloatInput(e.target.value)}
                className="w-full rounded-[9px] border border-brand bg-sky-50 px-3 py-2 text-[13px] font-extrabold outline-none focus:ring-2 focus:ring-brand/20"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-bold text-slate-700">
                Opening Note (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Verified float with manager"
                value={openingNotes}
                onChange={(e) => setOpeningNotes(e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 px-3 py-2 text-xs outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>

            <button
              type="submit"
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 bg-green-600 px-4.5 py-2.5 text-[12.5px] font-extrabold text-white shadow-xs transition-colors hover:bg-green-700"
            >
              <Play size={14} /> Open Counter Shift
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-[1.15rem] lg:grid-cols-[1.15fr_1fr]">
          {/* LEFT: LIVE SYSTEM EXPECTED CASH BREAKDOWN */}
          <div className="rounded-[14px] border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3.5 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h4 className="m-0 flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  <DollarSign size={16} className="text-brand" /> Live Shift Cash Reconciliation
                </h4>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Shift #{activeShift.id} • Opened by <strong>{activeShift.openedBy}</strong> at {activeShift.openedTime} ({activeShift.date})
                </div>
              </div>
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-700">
                {shiftMetrics.billsCount} Bills Today
              </span>
            </div>

            <div className="flex flex-col gap-2 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">(+) Opening Cash Float</span>
                <strong className="text-slate-900">Rs. {shiftMetrics.openingFloat.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">(+) Cash POS Sales ({shiftMetrics.cashBillsCount} Bills)</span>
                <strong className="text-green-600">+ Rs. {shiftMetrics.cashSalesTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">(+) Khata Cash Recoveries</span>
                <strong className="text-green-600">+ Rs. {shiftMetrics.khataCashTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">(−) Cash Sales Returns</span>
                <strong className="text-red-600">− Rs. {shiftMetrics.cashReturnsTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>

              <div className="mt-2 flex items-center justify-between rounded-xl bg-brand px-4 py-3.5 text-white">
                <span className="text-[11.5px] font-extrabold uppercase">Expected Cash in Drawer</span>
                <span className="text-xl font-black">
                  Rs. {shiftMetrics.expectedCash.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="mt-1.5 flex items-center justify-between rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                <span>Unpaid Credit / Khata Sales Today ({shiftMetrics.creditBillsCount} Bills — excluded from cash):</span>
                <strong>Rs. {shiftMetrics.creditSalesTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
            </div>
          </div>

          {/* RIGHT: CLOSE SHIFT & HANDOVER FORM */}
          <div className="flex flex-col justify-between rounded-[14px] border-2 border-brand bg-white p-5 shadow-xs">
            <form onSubmit={handleCloseShiftSubmit} className="flex flex-col gap-3.5">
              <div className="border-b border-slate-100 pb-2.5">
                <h4 className="m-0 flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  <Lock size={15} className="text-brand" /> Close Shift &amp; Verify Cash
                </h4>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Enter the total physical cash counted from the counter drawer.
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11.5px] font-bold text-slate-900">
                  Actual Physical Cash Counted (Rs.) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder={`Expected: ${shiftMetrics.expectedCash.toFixed(2)}`}
                  value={countedCashInput}
                  onChange={(e) => setCountedCashInput(e.target.value)}
                  className="w-full rounded-[10px] border-2 border-brand px-3 py-2.5 text-[15px] font-black outline-none focus:ring-2 focus:ring-brand/20"
                  required
                />
              </div>

              {/* LIVE VARIANCE INDICATOR */}
              {liveVariance !== null && (() => {
                const badge = getVarianceBadge(liveVariance);
                return (
                  <div className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-xs font-extrabold ${badge.badgeClass}`}>
                    <span className="inline-flex items-center gap-1.5">
                      {Math.abs(liveVariance) < 0.01 ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                      Cash Variance:
                    </span>
                    <span>{badge.label}</span>
                  </div>
                );
              })()}

              <div>
                <label className="mb-1 block text-[11.5px] font-bold text-slate-700">
                  Handover / Closing Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Cash handed over to store owner; Rs. 5,000 left for evening shift."
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>

              <button
                type="submit"
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 bg-red-600 p-3 text-[12.5px] font-extrabold text-white shadow-xs transition-colors hover:bg-red-700"
              >
                <Lock size={14} /> Close Shift &amp; Generate Z-Report
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PAST SHIFT CLOSING ARCHIVE (Z-REPORTS) */}
      <div className="rounded-[14px] border border-slate-200 bg-white p-[1.15rem] shadow-xs">
        <div className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-900">
            <History size={15} className="text-brand" /> Shift Closing History &amp; Z-Reports ({shiftHistory.length})
          </div>
        </div>

        <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Shift ID</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Date &amp; Shift</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Cashier</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Opening Float</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Cash In (Sales + Khata)</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Cash Returns</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Expected Cash</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Counted Cash</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Variance</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Z-Report</th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child>td]:border-b-0">
              {shiftHistory.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                    <Clock size={28} className="mx-auto mb-2 block text-slate-400" />
                    <div className="text-[13px] font-bold text-slate-900">No Closed Shifts Yet</div>
                    <div className="mt-1 text-[11.5px]">
                      Closed shift records and printable Z-Reports will appear here automatically.
                    </div>
                  </td>
                </tr>
              ) : (
                shiftHistory.map((sh) => {
                  const badge = getVarianceBadge(Number(sh.variance || 0));
                  const totalCashIn = fromPaisa(toPaisa(sh.cashSalesTotal || 0) + toPaisa(sh.khataCashTotal || 0));
                  return (
                    <tr key={sh.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="border-b border-slate-200 px-4 py-3.5 font-mono font-bold text-brand">{sh.id}</td>
                      <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">
                        <div className="font-bold text-slate-900">{sh.shiftLabel}</div>
                        <div className="text-[10px] text-slate-500">{sh.date} • {sh.openedTime} → {sh.closedTime}</div>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-3.5 font-semibold text-slate-900">{sh.closedBy || sh.openedBy}</td>
                      <td className="border-b border-slate-200 px-4 py-3.5 text-right text-slate-900">Rs. {Number(sh.openingFloat || 0).toFixed(2)}</td>
                      <td className="border-b border-slate-200 px-4 py-3.5 text-right font-bold text-green-600">Rs. {totalCashIn.toFixed(2)}</td>
                      <td className="border-b border-slate-200 px-4 py-3.5 text-right font-bold text-red-600">Rs. {Number(sh.cashReturnsTotal || 0).toFixed(2)}</td>
                      <td className="border-b border-slate-200 px-4 py-3.5 text-right font-bold text-slate-900">Rs. {Number(sh.expectedCash || 0).toFixed(2)}</td>
                      <td className="border-b border-slate-200 px-4 py-3.5 text-right font-extrabold text-slate-900">Rs. {Number(sh.actualCashCounted || 0).toFixed(2)}</td>
                      <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                        <span className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${badge.badgeClass}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedReportShift(sh)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-sky-200 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-brand transition-colors hover:bg-sky-50"
                          title="View & Print Shift Z-Report"
                        >
                          <Printer size={11} /> Z-Report
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PRINTABLE SHIFT Z-REPORT MODAL */}
      {selectedReportShift && (
        <div className="modal-overlay fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[3px]">
          <div className="relative max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setSelectedReportShift(null)}
              title="Close Z-Report"
              className="no-print absolute right-4 top-4 cursor-pointer border-0 bg-transparent text-slate-500 transition-colors hover:text-slate-800"
            >
              <X size={18} />
            </button>

            <div className="mb-4 border-b-2 border-slate-900 pb-3 text-center">
              <h3 className="m-0 text-[17px] font-black text-slate-900">
                {currentShop?.shopName || 'Retail Medical Store'}
              </h3>
              <div className="text-[11px] text-slate-600">{currentShop?.address || ''} • {currentShop?.phone || ''}</div>
              <div className="mt-1.5 text-[13px] font-extrabold text-brand">
                DAILY SHIFT CLOSING Z-REPORT
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                {selectedReportShift.id} • {selectedReportShift.shiftLabel} • {selectedReportShift.date}
              </div>
            </div>

            <div className="mb-4 flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between"><span>Opened By / Time:</span><strong>{selectedReportShift.openedBy} ({selectedReportShift.openedTime})</strong></div>
              <div className="flex items-center justify-between"><span>Closed By / Time:</span><strong>{selectedReportShift.closedBy} ({selectedReportShift.closedTime})</strong></div>
              <div className="flex items-center justify-between"><span>Total Bills Processed:</span><strong>{selectedReportShift.billsCount}</strong></div>
              <hr className="my-1 border-0 border-t border-dashed border-slate-300" />
              <div className="flex items-center justify-between"><span>(+) Opening Cash Float:</span><strong>Rs. {Number(selectedReportShift.openingFloat || 0).toFixed(2)}</strong></div>
              <div className="flex items-center justify-between"><span>(+) Cash POS Sales:</span><strong className="text-green-600">+ Rs. {Number(selectedReportShift.cashSalesTotal || 0).toFixed(2)}</strong></div>
              <div className="flex items-center justify-between"><span>(+) Khata Cash Recoveries:</span><strong className="text-green-600">+ Rs. {Number(selectedReportShift.khataCashTotal || 0).toFixed(2)}</strong></div>
              <div className="flex items-center justify-between"><span>(−) Cash Sales Returns:</span><strong className="text-red-600">− Rs. {Number(selectedReportShift.cashReturnsTotal || 0).toFixed(2)}</strong></div>
              <hr className="my-1 border-0 border-t border-slate-900" />
              <div className="flex items-center justify-between text-[13px]"><span>System Expected Cash:</span><strong>Rs. {Number(selectedReportShift.expectedCash || 0).toFixed(2)}</strong></div>
              <div className="flex items-center justify-between text-[13px]"><span>Physical Cash Counted:</span><strong className="text-brand">Rs. {Number(selectedReportShift.actualCashCounted || 0).toFixed(2)}</strong></div>
              <div className="flex items-center justify-between text-[13px]">
                <span>Variance:</span>
                <strong>{getVarianceBadge(Number(selectedReportShift.variance || 0)).label}</strong>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                <span>Credit / Khata Sales (Not in Drawer):</span>
                <span>Rs. {Number(selectedReportShift.creditSalesTotal || 0).toFixed(2)}</span>
              </div>
              {selectedReportShift.closingNotes && (
                <div className="mt-1.5 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-700">
                  <strong>Notes:</strong> {selectedReportShift.closingNotes}
                </div>
              )}
            </div>

            <div className="mt-6 mb-4 grid grid-cols-2 gap-6 text-center text-[11px] text-slate-600">
              <div className="border-t border-slate-400 pt-1.5">Cashier Signature</div>
              <div className="border-t border-slate-400 pt-1.5">Store Manager / Owner</div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedReportShift(null)}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 bg-brand px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover"
              >
                <Printer size={14} /> Print Z-Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShiftClosingPage;
