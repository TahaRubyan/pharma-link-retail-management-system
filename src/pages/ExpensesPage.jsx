import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Search,
  Trash2,
  Printer,
  Calendar,
  DollarSign,
  TrendingDown,
  Filter,
  X,
} from 'lucide-react';
import { useFinance, EXPENSE_CATEGORIES } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';

export const ExpensesPage = () => {
  const { expenses = [], addExpense, deleteExpense } = useFinance();
  const { user, isAdmin, currentShop } = useAuth();

  const todayStr = new Date().toISOString().split('T')[0];
  const currentMonthPrefix = todayStr.slice(0, 7);

  // Add Expense Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [paymentSource, setPaymentSource] = useState('Cash Drawer');
  const [date, setDate] = useState(todayStr);
  const [referenceNo, setReferenceNo] = useState('');

  // Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterSource, setFilterSource] = useState('ALL');
  const [datePreset, setDatePreset] = useState('30_DAYS'); // 'TODAY' | '7_DAYS' | '30_DAYS' | 'ALL'
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const handleCreateExpense = (e) => {
    e.preventDefault();
    const numericAmt = Number(amount);
    if (!title.trim()) {
      alert('Please enter an expense description / title.');
      return;
    }
    if (!numericAmt || numericAmt <= 0) {
      alert('Please enter a valid expense amount greater than 0.');
      return;
    }

    addExpense({
      title: title.trim(),
      category,
      amount: numericAmt,
      paymentSource,
      date: date || todayStr,
      referenceNo: referenceNo.trim(),
      loggedBy: user?.name || 'Store Staff',
    });

    setTitle('');
    setAmount('');
    setReferenceNo('');
    setDate(todayStr);
  };

  const handleDelete = (exp) => {
    if (!isAdmin) {
      alert('Only Store Admin can delete recorded expenses.');
      return;
    }
    if (window.confirm(`Delete expense "${exp.title}" (Rs. ${Number(exp.amount).toFixed(2)})?`)) {
      deleteExpense(exp.id);
    }
  };

  // KPI Totals
  const todayExpensesList = useMemo(
    () => expenses.filter((e) => e.date === todayStr),
    [expenses, todayStr]
  );
  const todayTotal = todayExpensesList.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const todayCashDrawer = todayExpensesList
    .filter((e) => e.paymentSource === 'Cash Drawer')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const todayBankTotal = todayTotal - todayCashDrawer;

  const monthTotal = useMemo(
    () =>
      expenses
        .filter((e) => (e.date || '').startsWith(currentMonthPrefix))
        .reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [expenses, currentMonthPrefix]
  );

  // Filtered Ledger Rows
  const filteredExpenses = useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenStr = sevenDaysAgo.toISOString().split('T')[0];

    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const thirtyStr = thirtyDaysAgo.toISOString().split('T')[0];

    return expenses.filter((e) => {
      if (filterCategory !== 'ALL' && e.category !== filterCategory) return false;
      if (filterSource !== 'ALL' && e.paymentSource !== filterSource) return false;

      if (datePreset === 'TODAY' && e.date !== todayStr) return false;
      if (datePreset === '7_DAYS' && e.date < sevenStr) return false;
      if (datePreset === '30_DAYS' && e.date < thirtyStr) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          (e.title && e.title.toLowerCase().includes(q)) ||
          (e.category && e.category.toLowerCase().includes(q)) ||
          (e.referenceNo && e.referenceNo.toLowerCase().includes(q)) ||
          (e.loggedBy && e.loggedBy.toLowerCase().includes(q)) ||
          (e.id && e.id.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [expenses, filterCategory, filterSource, datePreset, searchQuery, todayStr]);

  const filteredTotal = filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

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
          <Wallet size={22} color="#ffffff" />
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>
              Retail Pharmacy Expense Tracking
            </h3>
            <p style={{ fontSize: '11px', margin: 0, opacity: 0.9 }}>
              Record daily counter outflows, utilities, salaries &amp; petty cash — Cash Drawer expenses automatically sync to Daily Shift Closing
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsPrintModalOpen(true)}
          className="btn btn-outline"
          style={{
            backgroundColor: '#ffffff',
            color: '#0284c7',
            border: 'none',
            borderRadius: '10px',
            fontSize: '12px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
          title="Preview & Print Expense Summary Report"
        >
          <Printer size={14} /> Print Expense Sheet
        </button>
      </div>

      {/* 3 KPI SUMMARY CARDS */}
      <div className="grid-3" style={{ gap: '0.85rem' }}>
        <div className="card" style={{ padding: '0.95rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px' }}>
          <div className="flex-between">
            <span className="subtext" style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '10px' }}>Today&apos;s Total Expenses</span>
            <div style={{ width: '26px', height: '26px', borderRadius: '6px', backgroundColor: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingDown size={15} color="#dc2626" />
            </div>
          </div>
          <div style={{ fontSize: '20px', fontWeight: 900, color: '#dc2626', marginTop: '0.3rem' }}>
            Rs. {todayTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '0.15rem' }}>
            {todayExpensesList.length} Entry(s) • Bank/Online: Rs. {todayBankTotal.toLocaleString('en-PK')}
          </div>
        </div>

        <div className="card" style={{ padding: '0.95rem', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '14px' }}>
          <div className="flex-between">
            <span className="subtext" style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '10px', color: '#92400e' }}>Cash Drawer Outflow Today</span>
            <div style={{ width: '26px', height: '26px', borderRadius: '6px', backgroundColor: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <DollarSign size={15} color="#b45309" />
            </div>
          </div>
          <div style={{ fontSize: '20px', fontWeight: 900, color: '#b45309', marginTop: '0.3rem' }}>
            Rs. {todayCashDrawer.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: '10.5px', color: '#92400e', marginTop: '0.15rem' }}>
            Auto-deducted in Daily Shift Closing
          </div>
        </div>

        <div className="card" style={{ padding: '0.95rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px' }}>
          <div className="flex-between">
            <span className="subtext" style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '10px' }}>This Month ({currentMonthPrefix})</span>
            <div style={{ width: '26px', height: '26px', borderRadius: '6px', backgroundColor: '#f0f9ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Calendar size={15} color="#0284c7" />
            </div>
          </div>
          <div style={{ fontSize: '20px', fontWeight: 900, color: '#0f172a', marginTop: '0.3rem' }}>
            Rs. {monthTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '0.15rem' }}>
            Total Recorded Store Operating Costs
          </div>
        </div>
      </div>

      {/* QUICK ADD EXPENSE FORM */}
      <div className="card" style={{ padding: '1.15rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px' }}>
        <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Plus size={15} color="#0284c7" /> Record New Store Expense
        </div>

        <form onSubmit={handleCreateExpense} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.65rem', alignItems: 'flex-end' }}>
          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
              Expense Description *
            </label>
            <input
              type="text"
              placeholder="e.g. Thermal Rolls / Electricity Bill"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }}
              required
            />
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
              Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
              Amount (Rs.) *
            </label>
            <input
              type="number"
              min="1"
              step="any"
              placeholder="e.g. 500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: 700, outline: 'none' }}
              required
            />
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
              Payment Source *
            </label>
            <select
              value={paymentSource}
              onChange={(e) => setPaymentSource(e.target.value)}
              style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
            >
              <option value="Cash Drawer">Cash Drawer (Counter)</option>
              <option value="Bank / Online">Bank / Online / Owner</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
              Date *
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={{ width: '100%', padding: '0.47rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }}
              required
            />
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
              Voucher / Ref # (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. VCH-104"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ backgroundColor: '#0284c7', borderRadius: '9px', padding: '0.55rem 0.9rem', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
          >
            <Plus size={14} /> Add Expense
          </button>
        </form>
      </div>

      {/* FILTER BAR & EXPENSE LEDGER TABLE */}
      <div className="card" style={{ padding: '1.15rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '0.9rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', flex: 1 }}>
            <div style={{ position: 'relative', width: '240px', maxWidth: '100%' }}>
              <Search size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="Search description, ref #, staff..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: '100%', padding: '0.4rem 0.65rem 0.4rem 2rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '11.5px', outline: 'none' }}
              />
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Filter size={13} color="#64748b" />
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                style={{ padding: '0.4rem 0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '11.5px', backgroundColor: '#ffffff' }}
              >
                <option value="ALL">All Categories</option>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value)}
              style={{ padding: '0.4rem 0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '11.5px', backgroundColor: '#ffffff' }}
            >
              <option value="ALL">All Sources</option>
              <option value="Cash Drawer">Cash Drawer Only</option>
              <option value="Bank / Online">Bank / Online Only</option>
            </select>

            <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', padding: '0.18rem', borderRadius: '8px', gap: '0.15rem' }}>
              {[
                { id: 'TODAY', label: 'Today' },
                { id: '7_DAYS', label: '7 Days' },
                { id: '30_DAYS', label: '30 Days' },
                { id: 'ALL', label: 'All' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDatePreset(p.id)}
                  style={{
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.25rem 0.55rem',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    backgroundColor: datePreset === p.id ? '#ffffff' : 'transparent',
                    color: datePreset === p.id ? '#0284c7' : '#64748b',
                    boxShadow: datePreset === p.id ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
            Filtered Total: <span style={{ color: '#dc2626' }}>Rs. {filteredTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        <div className="table-container">
          <table className="table" style={{ fontSize: '11.5px' }}>
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>Description / Voucher</th>
                <th>Category</th>
                <th>Payment Source</th>
                <th>Logged By</th>
                <th style={{ textAlign: 'right' }}>Amount (Rs.)</th>
                {isAdmin && <th style={{ textAlign: 'center', width: '60px' }}>Action</th>}
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} style={{ textAlign: 'center', padding: '2.75rem 1rem', color: '#64748b' }}>
                    <Wallet size={30} color="#94a3b8" style={{ margin: '0 auto 0.5rem', display: 'block' }} />
                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13px' }}>No Expenses Recorded</div>
                    <div style={{ fontSize: '11.5px', marginTop: '0.2rem' }}>
                      Use the form above to log store expenses (utilities, rent, salaries, or counter petty cash).
                    </div>
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp) => (
                  <tr key={exp.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: '#475569' }}>
                      <div><strong>{exp.date}</strong></div>
                      <div style={{ fontSize: '10px', color: '#94a3b8' }}>{exp.time}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{exp.title}</div>
                      {exp.referenceNo && (
                        <div style={{ fontSize: '10px', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
                          Ref: {exp.referenceNo}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-otc">{exp.category}</span>
                    </td>
                    <td>
                      <span className={`badge ${exp.paymentSource === 'Cash Drawer' ? 'badge-warning' : 'badge-success'}`}>
                        {exp.paymentSource}
                      </span>
                    </td>
                    <td style={{ color: '#475569', fontWeight: 600 }}>{exp.loggedBy}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#dc2626' }}>
                      Rs. {Number(exp.amount || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                    </td>
                    {isAdmin && (
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleDelete(exp)}
                          title="Delete Expense Record"
                          style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '0.2rem' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PRINTABLE EXPENSE REPORT MODAL */}
      {isPrintModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '1rem' }}>
          <div className="card" style={{ width: '100%', maxWidth: '720px', maxHeight: '88vh', overflowY: 'auto', backgroundColor: '#ffffff', borderRadius: '16px', padding: '1.5rem', position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsPrintModalOpen(false)}
              title="Close Print Preview"
              style={{ position: 'absolute', right: '1rem', top: '1rem', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
            >
              <X size={18} />
            </button>

            <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '0.75rem', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#0f172a' }}>
                {currentShop?.shopName || 'Retail Medical Store'}
              </h3>
              <div style={{ fontSize: '11px', color: '#475569', marginTop: '0.15rem' }}>
                {currentShop?.address || 'Main Commercial Market'} • {currentShop?.phone || ''}
              </div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0284c7', marginTop: '0.4rem', textTransform: 'uppercase' }}>
                Store Expense Summary Sheet ({datePreset.replace('_', ' ')})
              </div>
            </div>

            <table className="table" style={{ fontSize: '11px', marginBottom: '1rem' }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Source</th>
                  <th style={{ textAlign: 'right' }}>Amount (Rs.)</th>
                </tr>
              </thead>
              <tbody>
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>
                      No expenses in selected filter range.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((e) => (
                    <tr key={e.id}>
                      <td>{e.date}</td>
                      <td>{e.title}</td>
                      <td>{e.category}</td>
                      <td>{e.paymentSource}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>Rs. {Number(e.amount).toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '2px solid #e2e8f0', paddingTop: '0.75rem' }}>
              <div style={{ fontSize: '13px', fontWeight: 900, color: '#0f172a' }}>
                Grand Total: <span style={{ color: '#dc2626' }}>Rs. {filteredTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" onClick={() => setIsPrintModalOpen(false)} className="btn btn-outline" style={{ fontSize: '12px', borderRadius: '8px' }}>
                  Close
                </button>
                <button type="button" onClick={() => window.print()} className="btn btn-primary" style={{ backgroundColor: '#0284c7', fontSize: '12px', borderRadius: '8px' }}>
                  <Printer size={14} /> Print Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExpensesPage;
