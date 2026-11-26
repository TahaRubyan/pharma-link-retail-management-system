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
import { useAuth } from '../context/AuthContext';

export const ShiftClosingPage = () => {
  const { expenses = [], activeShift, shiftHistory = [], openShift, closeShift } = useFinance();
  const { invoices = [], returns = [] } = useSales();
  const { debtCustomers = [] } = useCustomerDebt();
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

  // Live Reconciliation Totals for Active Shift (matches active shift date)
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

    const cashSalesTotal = cashInvoices.reduce((sum, inv) => sum + Number(inv.netTotal || inv.subtotal || 0), 0);
    const creditSalesTotal = creditInvoices.reduce((sum, inv) => sum + Number(inv.netTotal || inv.subtotal || 0), 0);

    const khataCashTotal = debtCustomers.reduce((sum, cust) => {
      const recovered = (cust.settledCyclesHistory || [])
        .filter((cy) => cy.settledDate === targetDate && (cy.paymentMode || 'Cash') === 'Cash')
        .reduce((cSum, cy) => cSum + Number(cy.settledAmount || 0), 0);
      return sum + recovered;
    }, 0);

    const cashReturnsTotal = returns
      .filter((r) => (r.date || r.returnDate) === targetDate)
      .reduce((sum, r) => sum + Number(r.refundAmount || r.totalRefund || r.amount || 0), 0);

    const cashExpensesTotal = expenses
      .filter((e) => e.date === targetDate && e.paymentSource === 'Cash Drawer')
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);

    const openingFloat = Number(activeShift?.openingFloat || 0);
    const expectedCash = Math.round(
      (openingFloat + cashSalesTotal + khataCashTotal - cashReturnsTotal - cashExpensesTotal) * 100
    ) / 100;

    return {
      billsCount: dayInvoices.length,
      cashBillsCount: cashInvoices.length,
      creditBillsCount: creditInvoices.length,
      openingFloat,
      cashSalesTotal,
      creditSalesTotal,
      khataCashTotal,
      cashReturnsTotal,
      cashExpensesTotal,
      expectedCash,
    };
  }, [activeShift, invoices, returns, debtCustomers, expenses, todayStr]);

  const parsedCountedCash = countedCashInput === '' ? null : Number(countedCashInput);
  const liveVariance =
    parsedCountedCash !== null && !isNaN(parsedCountedCash)
      ? Math.round((parsedCountedCash - shiftMetrics.expectedCash) * 100) / 100
      : null;

  const handleStartShift = (e) => {
    e.preventDefault();
    const floatVal = Number(openingFloatInput);
    if (isNaN(floatVal) || floatVal < 0) {
      alert('Opening cash float must be 0 or greater.');
      return;
    }
    openShift({
      openingFloat: floatVal,
      shiftLabel,
      notes: openingNotes,
      openedBy: user?.name || 'Counter Cashier',
    });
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
      cashExpensesTotal: shiftMetrics.cashExpensesTotal,
      billsCount: shiftMetrics.billsCount,
      closedBy: user?.name || 'Counter Cashier',
      closingNotes,
    });

    if (closed) {
      setCountedCashInput('');
      setClosingNotes('');
      setSelectedReportShift(closed);
    }
  };

  const getVarianceBadge = (variance) => {
    if (Math.abs(variance) < 0.01) {
      return { label: 'Balanced ✓', bg: '#dcfce7', color: '#166534', border: '#86efac' };
    }
    if (variance < 0) {
      return { label: `Shortage: -Rs. ${Math.abs(variance).toFixed(2)}`, bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' };
    }
    return { label: `Surplus: +Rs. ${variance.toFixed(2)}`, bg: '#fef3c7', color: '#92400e', border: '#fcd34d' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', fontFamily: 'var(--font-sans)' }}>
      {/* HEADER BANNER */}
      <div
        className="card"
        style={{
          padding: '0.85rem 1.25rem',
          backgroundColor: '#0284c7',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <ClipboardCheck size={22} color="#ffffff" />
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>
              Daily Shift Closing &amp; Cash Register Reconciliation
            </h3>
            <p style={{ fontSize: '11px', margin: 0, opacity: 0.9 }}>
              Open shift float, auto-reconcile cash sales, Khata cash recoveries &amp; drawer expenses, and generate Z-Reports
            </p>
          </div>
        </div>

        <span
          style={{
            padding: '0.35rem 0.75rem',
            borderRadius: '999px',
            fontSize: '11px',
            fontWeight: 800,
            backgroundColor: activeShift ? '#dcfce7' : '#fef3c7',
            color: activeShift ? '#166534' : '#92400e',
          }}
        >
          {activeShift ? `● SHIFT OPEN (${activeShift.shiftLabel})` : '○ NO ACTIVE SHIFT'}
        </span>
      </div>

      {/* ACTIVE SHIFT CONSOLE OR OPEN NEW SHIFT FORM */}
      {!activeShift ? (
        <div className="card" style={{ padding: '1.4rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px' }}>
          <div style={{ marginBottom: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Play size={16} color="#0284c7" /> Start / Open Counter Shift
            </h4>
            <p className="subtext" style={{ marginTop: '0.2rem' }}>
              Enter the opening cash float placed in the counter drawer to begin shift cash tracking.
            </p>
          </div>

          <form onSubmit={handleStartShift} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', alignItems: 'flex-end' }}>
            <div>
              <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.25rem' }}>
                Shift Name *
              </label>
              <select
                value={shiftLabel}
                onChange={(e) => setShiftLabel(e.target.value)}
                style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px', backgroundColor: '#ffffff' }}
              >
                <option value="Morning Shift">Morning Shift</option>
                <option value="Evening Shift">Evening Shift</option>
                <option value="Night Shift">Night Shift</option>
                <option value="Full Day Shift">Full Day Shift</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.25rem' }}>
                Opening Cash Float (Rs.) *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 5000"
                value={openingFloatInput}
                onChange={(e) => setOpeningFloatInput(e.target.value)}
                style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '9px', border: '1px solid #0284c7', fontSize: '13px', fontWeight: 800, backgroundColor: '#f0f9ff', outline: 'none' }}
                required
              />
            </div>

            <div>
              <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.25rem' }}>
                Opening Note (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Verified float with manager"
                value={openingNotes}
                onChange={(e) => setOpeningNotes(e.target.value)}
                style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ backgroundColor: '#16a34a', borderRadius: '10px', padding: '0.6rem 1.15rem', fontSize: '12.5px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
            >
              <Play size={14} /> Open Counter Shift
            </button>
          </form>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: '1.15rem' }}>
          {/* LEFT: LIVE SYSTEM EXPECTED CASH BREAKDOWN */}
          <div className="card" style={{ padding: '1.25rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px' }}>
            <div className="flex-between" style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem', marginBottom: '0.85rem' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <DollarSign size={16} color="#0284c7" /> Live Shift Cash Reconciliation
                </h4>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '0.15rem' }}>
                  Shift #{activeShift.id} • Opened by <strong>{activeShift.openedBy}</strong> at {activeShift.openedTime} ({activeShift.date})
                </div>
              </div>
              <span className="badge badge-otc">{shiftMetrics.billsCount} Bills Today</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '12.5px' }}>
              <div className="flex-between">
                <span style={{ color: '#475569' }}>(+) Opening Cash Float</span>
                <strong style={{ color: '#0f172a' }}>Rs. {shiftMetrics.openingFloat.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
              <div className="flex-between">
                <span style={{ color: '#475569' }}>(+) Cash POS Sales ({shiftMetrics.cashBillsCount} Bills)</span>
                <strong style={{ color: '#16a34a' }}>+ Rs. {shiftMetrics.cashSalesTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
              <div className="flex-between">
                <span style={{ color: '#475569' }}>(+) Khata Cash Recoveries</span>
                <strong style={{ color: '#16a34a' }}>+ Rs. {shiftMetrics.khataCashTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
              <div className="flex-between">
                <span style={{ color: '#475569' }}>(−) Cash Sales Returns</span>
                <strong style={{ color: '#dc2626' }}>− Rs. {shiftMetrics.cashReturnsTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
              <div className="flex-between">
                <span style={{ color: '#475569' }}>(−) Cash Drawer Expenses</span>
                <strong style={{ color: '#dc2626' }}>− Rs. {shiftMetrics.cashExpensesTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>

              <div
                style={{
                  marginTop: '0.5rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '12px',
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '11.5px', fontWeight: 800, textTransform: 'uppercase' }}>Expected Cash in Drawer</span>
                <span style={{ fontSize: '20px', fontWeight: 900 }}>
                  Rs. {shiftMetrics.expectedCash.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div style={{ marginTop: '0.35rem', padding: '0.55rem 0.75rem', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px dashed #cbd5e1', fontSize: '11px', color: '#475569', display: 'flex', justifyContent: 'space-between' }}>
                <span>Unpaid Credit / Khata Sales Today ({shiftMetrics.creditBillsCount} Bills — excluded from cash):</span>
                <strong>Rs. {shiftMetrics.creditSalesTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</strong>
              </div>
            </div>
          </div>

          {/* RIGHT: CLOSE SHIFT & HANDOVER FORM */}
          <div className="card" style={{ padding: '1.25rem', backgroundColor: '#ffffff', border: '2px solid #0284c7', borderRadius: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <form onSubmit={handleCloseShiftSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '0.6rem' }}>
                <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Lock size={15} color="#0284c7" /> Close Shift &amp; Verify Cash
                </h4>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '0.15rem' }}>
                  Enter the total physical cash counted from the counter drawer.
                </div>
              </div>

              <div>
                <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#0f172a', display: 'block', marginBottom: '0.25rem' }}>
                  Actual Physical Cash Counted (Rs.) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder={`Expected: ${shiftMetrics.expectedCash.toFixed(2)}`}
                  value={countedCashInput}
                  onChange={(e) => setCountedCashInput(e.target.value)}
                  style={{ width: '100%', padding: '0.65rem 0.8rem', borderRadius: '10px', border: '2px solid #0284c7', fontSize: '15px', fontWeight: 900, outline: 'none' }}
                  required
                />
              </div>

              {/* LIVE VARIANCE INDICATOR */}
              {liveVariance !== null && (() => {
                const badge = getVarianceBadge(liveVariance);
                return (
                  <div style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', backgroundColor: badge.bg, border: `1px solid ${badge.border}`, color: badge.color, fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      {Math.abs(liveVariance) < 0.01 ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                      Cash Variance:
                    </span>
                    <span>{badge.label}</span>
                  </div>
                );
              })()}

              <div>
                <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.25rem' }}>
                  Handover / Closing Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Cash handed over to store owner; Rs. 5,000 left for evening shift."
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', backgroundColor: '#dc2626', borderRadius: '10px', padding: '0.7rem', fontSize: '12.5px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
              >
                <Lock size={14} /> Close Shift &amp; Generate Z-Report
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PAST SHIFT CLOSING ARCHIVE (Z-REPORTS) */}
      <div className="card" style={{ padding: '1.15rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px' }}>
        <div className="flex-between" style={{ marginBottom: '0.85rem' }}>
          <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <History size={15} color="#0284c7" /> Shift Closing History &amp; Z-Reports ({shiftHistory.length})
          </div>
        </div>

        <div className="table-container">
          <table className="table" style={{ fontSize: '11px' }}>
            <thead>
              <tr>
                <th>Shift ID</th>
                <th>Date &amp; Shift</th>
                <th>Cashier</th>
                <th style={{ textAlign: 'right' }}>Opening Float</th>
                <th style={{ textAlign: 'right' }}>Cash In (Sales + Khata)</th>
                <th style={{ textAlign: 'right' }}>Cash Expenses</th>
                <th style={{ textAlign: 'right' }}>Expected Cash</th>
                <th style={{ textAlign: 'right' }}>Counted Cash</th>
                <th style={{ textAlign: 'center' }}>Variance</th>
                <th style={{ textAlign: 'center' }}>Z-Report</th>
              </tr>
            </thead>
            <tbody>
              {shiftHistory.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#64748b' }}>
                    <Clock size={28} color="#94a3b8" style={{ margin: '0 auto 0.45rem', display: 'block' }} />
                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13px' }}>No Closed Shifts Yet</div>
                    <div style={{ fontSize: '11.5px', marginTop: '0.2rem' }}>
                      Closed shift records and printable Z-Reports will appear here automatically.
                    </div>
                  </td>
                </tr>
              ) : (
                shiftHistory.map((sh) => {
                  const badge = getVarianceBadge(Number(sh.variance || 0));
                  const totalCashIn = Number(sh.cashSalesTotal || 0) + Number(sh.khataCashTotal || 0);
                  return (
                    <tr key={sh.id}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0284c7' }}>{sh.id}</td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{sh.shiftLabel}</div>
                        <div style={{ fontSize: '10px', color: '#64748b' }}>{sh.date} • {sh.openedTime} → {sh.closedTime}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{sh.closedBy || sh.openedBy}</td>
                      <td style={{ textAlign: 'right' }}>Rs. {Number(sh.openingFloat || 0).toFixed(2)}</td>
                      <td style={{ textAlign: 'right', color: '#16a34a', fontWeight: 700 }}>Rs. {totalCashIn.toFixed(2)}</td>
                      <td style={{ textAlign: 'right', color: '#dc2626', fontWeight: 700 }}>Rs. {Number(sh.cashExpensesTotal || 0).toFixed(2)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>Rs. {Number(sh.expectedCash || 0).toFixed(2)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>Rs. {Number(sh.actualCashCounted || 0).toFixed(2)}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span style={{ padding: '0.15rem 0.45rem', borderRadius: '6px', fontSize: '10px', fontWeight: 800, backgroundColor: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                          {badge.label}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setSelectedReportShift(sh)}
                          className="btn btn-outline"
                          style={{ fontSize: '10.5px', padding: '0.2rem 0.55rem', borderRadius: '6px', color: '#0284c7', borderColor: '#bae6fd', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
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
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '1rem' }}>
          <div className="card" style={{ width: '100%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto', backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', position: 'relative' }}>
            <button
              type="button"
              onClick={() => setSelectedReportShift(null)}
              title="Close Z-Report"
              style={{ position: 'absolute', right: '1rem', top: '1rem', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
            >
              <X size={18} />
            </button>

            <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '0.75rem', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900, color: '#0f172a' }}>
                {currentShop?.shopName || 'Retail Medical Store'}
              </h3>
              <div style={{ fontSize: '11px', color: '#475569' }}>{currentShop?.address || ''} • {currentShop?.phone || ''}</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0284c7', marginTop: '0.4rem' }}>
                DAILY SHIFT CLOSING Z-REPORT
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
                {selectedReportShift.id} • {selectedReportShift.shiftLabel} • {selectedReportShift.date}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '12px', marginBottom: '1rem' }}>
              <div className="flex-between"><span>Opened By / Time:</span><strong>{selectedReportShift.openedBy} ({selectedReportShift.openedTime})</strong></div>
              <div className="flex-between"><span>Closed By / Time:</span><strong>{selectedReportShift.closedBy} ({selectedReportShift.closedTime})</strong></div>
              <div className="flex-between"><span>Total Bills Processed:</span><strong>{selectedReportShift.billsCount}</strong></div>
              <hr style={{ border: 'none', borderTop: '1px dashed #cbd5e1', margin: '0.3rem 0' }} />
              <div className="flex-between"><span>(+) Opening Cash Float:</span><strong>Rs. {Number(selectedReportShift.openingFloat || 0).toFixed(2)}</strong></div>
              <div className="flex-between"><span>(+) Cash POS Sales:</span><strong style={{ color: '#16a34a' }}>+ Rs. {Number(selectedReportShift.cashSalesTotal || 0).toFixed(2)}</strong></div>
              <div className="flex-between"><span>(+) Khata Cash Recoveries:</span><strong style={{ color: '#16a34a' }}>+ Rs. {Number(selectedReportShift.khataCashTotal || 0).toFixed(2)}</strong></div>
              <div className="flex-between"><span>(−) Cash Sales Returns:</span><strong style={{ color: '#dc2626' }}>− Rs. {Number(selectedReportShift.cashReturnsTotal || 0).toFixed(2)}</strong></div>
              <div className="flex-between"><span>(−) Cash Drawer Expenses:</span><strong style={{ color: '#dc2626' }}>− Rs. {Number(selectedReportShift.cashExpensesTotal || 0).toFixed(2)}</strong></div>
              <hr style={{ border: 'none', borderTop: '1px solid #0f172a', margin: '0.3rem 0' }} />
              <div className="flex-between" style={{ fontSize: '13px' }}><span>System Expected Cash:</span><strong>Rs. {Number(selectedReportShift.expectedCash || 0).toFixed(2)}</strong></div>
              <div className="flex-between" style={{ fontSize: '13px' }}><span>Physical Cash Counted:</span><strong style={{ color: '#0284c7' }}>Rs. {Number(selectedReportShift.actualCashCounted || 0).toFixed(2)}</strong></div>
              <div className="flex-between" style={{ fontSize: '13px' }}>
                <span>Variance:</span>
                <strong>{getVarianceBadge(Number(selectedReportShift.variance || 0)).label}</strong>
              </div>
              <div className="flex-between" style={{ fontSize: '11px', color: '#64748b', marginTop: '0.25rem' }}>
                <span>Credit / Khata Sales (Not in Drawer):</span>
                <span>Rs. {Number(selectedReportShift.creditSalesTotal || 0).toFixed(2)}</span>
              </div>
              {selectedReportShift.closingNotes && (
                <div style={{ marginTop: '0.4rem', padding: '0.5rem', backgroundColor: '#f8fafc', borderRadius: '8px', fontSize: '11px', color: '#334155' }}>
                  <strong>Notes:</strong> {selectedReportShift.closingNotes}
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem', marginBottom: '1rem', fontSize: '11px', textAlign: 'center', color: '#475569' }}>
              <div style={{ borderTop: '1px solid #94a3b8', paddingTop: '0.35rem' }}>Cashier Signature</div>
              <div style={{ borderTop: '1px solid #94a3b8', paddingTop: '0.35rem' }}>Store Manager / Owner</div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" onClick={() => setSelectedReportShift(null)} className="btn btn-outline" style={{ fontSize: '12px', borderRadius: '8px' }}>
                Close
              </button>
              <button type="button" onClick={() => window.print()} className="btn btn-primary" style={{ backgroundColor: '#0284c7', fontSize: '12px', borderRadius: '8px' }}>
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
