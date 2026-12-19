import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  FileText,
  Printer,
  CheckCircle,
  DollarSign,
  Phone,
  MapPin,
  CreditCard,
  History,
  ShieldAlert,
  ArrowUpRight,
  X,
  Send,
  Trash2,
} from 'lucide-react';
import { useCustomerDebt } from '../context/CustomerDebtContext';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import CustomerDebtStatementModal from '../components/modals/CustomerDebtStatementModal';

export const CustomerDebtPage = () => {
  const { debtCustomers = [], addDebtCustomer, settleCustomerDebt, generateWhatsAppCreditSlip, deleteDebtCustomer } = useCustomerDebt();
  const { addAuditLog } = useInventory();
  const { currentShop, user } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const selectedCustomer = useMemo(
    () => debtCustomers.find((c) => c.id === selectedCustomerId) || null,
    [debtCustomers, selectedCustomerId]
  );
  const [activeTab, setActiveTab] = useState('ACTIVE_DEBT'); // 'ACTIVE_DEBT' | 'SETTLED_CYCLES'

  // Modals state
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);
  const [selectedCycleForView, setSelectedCycleForView] = useState(null);

  // Settlement Form State
  const [settlementAmount, setSettlementAmount] = useState('');
  const [settlementMode, setSettlementMode] = useState('Cash');
  const [settlementNotes, setSettlementNotes] = useState('');

  // New Customer Form State
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustCnic, setNewCustCnic] = useState('');
  const [newCustLimit, setNewCustLimit] = useState('');

  // Filtered Customers
  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) return debtCustomers;
    const q = searchQuery.toLowerCase().trim();
    return debtCustomers.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.cnic && c.cnic.includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q))
    );
  }, [debtCustomers, searchQuery]);

  // Total Metrics
  const totalOutstanding = debtCustomers.reduce((sum, c) => sum + (Number(c.currentBalance) || 0), 0);
  const activeDebtorsCount = debtCustomers.filter((c) => c.currentBalance > 0).length;
  const totalSettledHistory = debtCustomers.reduce(
    (sum, c) => sum + (c.settledCyclesHistory || []).reduce((cSum, cy) => cSum + Number(cy.settledAmount || 0), 0),
    0
  );

  // Handle Select Customer
  const handleSelectCustomer = (customer) => {
    setSelectedCustomerId(customer ? customer.id : null);
    setSettlementAmount(customer && customer.currentBalance > 0 ? customer.currentBalance.toString() : '');
    setActiveTab('ACTIVE_DEBT');
  };

  // 1-Click WhatsApp Reminder for Active Khata Balance
  const handleSendWhatsAppReminder = (cust) => {
    if (!cust) return;
    if (!cust.phone) {
      alert('No phone number saved for this customer.');
      return;
    }
    const phoneClean = String(cust.phone).replace(/[^0-9]/g, '');
    const internationalPhone = phoneClean.startsWith('0')
      ? '92' + phoneClean.slice(1)
      : phoneClean.startsWith('92')
      ? phoneClean
      : '92' + phoneClean;

    const shopName = currentShop?.shopName || 'Retail Medical Store';
    const unpaidLines = (cust.activeTransactions || [])
      .map((tx, idx) => `${idx + 1}. Bill #${tx.invoiceNo} (${tx.date}) — Rs. ${Number(tx.netTotal || 0).toFixed(2)}`)
      .join('\n');

    const msg =
      `*${shopName.toUpperCase()} — KHATA PAYMENT REMINDER*\n` +
      `-----------------------------------------\n` +
      `Assalam-o-Alaikum *${cust.name}*,\n\n` +
      `This is a polite reminder regarding your current medical store Khata balance:\n\n` +
      (unpaidLines ? `*Unpaid Bills:*\n${unpaidLines}\n\n` : '') +
      `*Total Outstanding Balance:* Rs. ${Number(cust.currentBalance || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}\n` +
      `-----------------------------------------\n` +
      `Please settle at your convenience. Thank you!\n` +
      `${shopName}${currentShop?.phone ? ` • ${currentShop.phone}` : ''}`;

    const url = `https://api.whatsapp.com/send?phone=${internationalPhone}&text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Handle Submit Settlement ("amount get in hand")
  const handleProcessSettlement = (e) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    const amt = Number(settlementAmount);
    if (!amt || amt <= 0) {
      alert('Please enter a valid received payment amount.');
      return;
    }
    if (amt > selectedCustomer.currentBalance) {
      if (!window.confirm(`Received amount (Rs. ${amt}) is higher than outstanding debt (Rs. ${selectedCustomer.currentBalance}). Proceed with advance credit?`)) {
        return;
      }
    }

    const res = settleCustomerDebt(selectedCustomer.id, amt, settlementMode, settlementNotes);
    if (res) {
      if (typeof addAuditLog === 'function') {
        addAuditLog(
          'Khata Debt Cash Recovery',
          selectedCustomer.name,
          `Collected Rs. ${amt.toFixed(2)} via ${settlementMode} (Cycle #${res.cycleId}). Remaining Balance: Rs. ${Number(res.remainingBalance || 0).toFixed(2)}.`,
          'ADD',
          user?.name || user?.username || 'Store Admin'
        );
      }
      alert(`Payment of Rs. ${amt.toFixed(2)} received successfully from ${selectedCustomer.name}! Debt cycle #${res.cycleId} has been archived.`);
      setSettlementAmount(res.remainingBalance > 0 ? res.remainingBalance.toString() : '');
      setSettlementNotes('');
    }
  };

  // Handle Add New Customer
  const handleCreateCustomer = (e) => {
    e.preventDefault();
    if (!newCustName.trim() || !newCustPhone.trim()) {
      alert('Customer Name and Phone Number are required.');
      return;
    }
    const created = addDebtCustomer({
      name: newCustName,
      phone: newCustPhone,
      address: newCustAddress,
      cnic: newCustCnic,
      creditLimit: newCustLimit,
    });
    alert(`Customer ${created.name} registered for Khata / Credit!`);
    setNewCustName('');
    setNewCustPhone('');
    setNewCustAddress('');
    setNewCustCnic('');
    setIsAddCustomerOpen(false);
    setSelectedCustomerId(created.id);
  };

  // Handle Delete Customer Debt (Enforce settlement rule)
  const handleDeleteCustomer = (cust) => {
    if (!cust) return;
    if (cust.currentBalance > 0) {
      alert(`⚠️ Cannot Delete Khata Account!\n\nCustomer "${cust.name}" has an active outstanding debt balance of Rs. ${cust.currentBalance.toFixed(2)}.\n\nThe customer debt account can only be deleted once cash is fully settled.`);
      return;
    }

    if (window.confirm(`Are you sure you want to permanently delete settled khata account for "${cust.name}"? All past invoices and settled cycles for this customer will be removed.`)) {
      const res = deleteDebtCustomer(cust.id);
      if (res.success) {
        alert(res.message);
        if (selectedCustomer?.id === cust.id) {
          setSelectedCustomerId(null);
        }
      } else {
        alert(res.message);
      }
    }
  };

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* HEADER BANNER */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand px-5 py-3.5 text-white shadow-xs">
        <div className="flex items-center gap-2.5">
          <CreditCard size={22} className="shrink-0 text-white" />
          <div>
            <h3 className="m-0 text-base font-extrabold">
              Customer Debt &amp; Udhar (Khata Ledger) Management
            </h3>
            <p className="m-0 text-[11px] opacity-90">
              Track customer credit purchases, dispatch WhatsApp receipts, settle monthly balances &amp; archive past debt cycles
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsAddCustomerOpen(true)}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 bg-white px-4 py-2 text-xs font-bold text-brand shadow-xs transition-colors hover:bg-sky-50"
        >
          <Plus size={14} /> + Register New Debt Customer
        </button>
      </div>

      {/* 3 KPI SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <div className="rounded-[14px] border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-500">Total Outstanding Debt</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-red-50">
              <DollarSign size={16} className="text-red-600" />
            </div>
          </div>
          <div className="mt-1.5 text-[22px] font-black text-red-600">
            Rs. {totalOutstanding.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Across {activeDebtorsCount} Active Credit Accounts
          </div>
        </div>

        <div className="rounded-[14px] border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-500">Total Debt Recovered</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50">
              <CheckCircle size={16} className="text-green-600" />
            </div>
          </div>
          <div className="mt-1.5 text-[22px] font-black text-green-600">
            Rs. {totalSettledHistory.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-green-600">
            Archived in Settled Cycles History
          </div>
        </div>

        <div className="rounded-[14px] border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-500">Registered Customers</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-50">
              <Users size={16} className="text-brand" />
            </div>
          </div>
          <div className="mt-1.5 text-[22px] font-black text-slate-900">
            {debtCustomers.length} Customers
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Store: {currentShop?.shopName || 'Testing Shop'}
          </div>
        </div>
      </div>

      {/* 2-COLUMN LAYOUT: CUSTOMER LIST (LEFT) & DETAIL LEDGER DRAWER (RIGHT) */}
      <div className={`grid gap-5 ${selectedCustomer ? 'grid-cols-1 lg:grid-cols-[1fr_1.25fr]' : 'grid-cols-1'}`}>
        {/* LEFT COLUMN: CUSTOMERS TABLE */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] font-extrabold text-slate-900">
              Customer Khata Directory ({filteredCustomers.length})
            </div>
            <span className="text-[11px] italic text-brand">
              Click any customer row to view details, settle debt, or print statement
            </span>
          </div>

          <div className="relative mb-3.5">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand" />
            <input
              type="text"
              placeholder="Search Customer Name, Phone, CNIC, or Address..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-[10px] border border-slate-300 py-2 pl-9 pr-3 text-xs outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>

          <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-[11.5px]">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Customer Name</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Phone / Contact</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Khata Activity</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Khata Balance</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Status</th>
                  <th className="w-[35px] border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600"></th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child>td]:border-b-0">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-10 text-center text-slate-400">
                      No customers match your search query.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((cust) => {
                    const isSelected = selectedCustomer?.id === cust.id;
                    const hasDebt = cust.currentBalance > 0;
                    const totalTxs = (cust.activeTransactions || []).length + (cust.settledCyclesHistory || []).length;

                    return (
                      <tr
                        key={cust.id}
                        onClick={() => handleSelectCustomer(cust)}
                        className={`cursor-pointer transition-colors ${isSelected ? 'bg-sky-50 font-bold' : 'bg-white font-normal hover:bg-slate-50/80'}`}
                      >
                        <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">
                          <div className="font-bold text-slate-900">{cust.name}</div>
                          <div className="text-[10px] text-slate-500">{cust.address || 'Local'}</div>
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5 font-mono text-slate-900">{cust.phone}</td>
                        <td className="border-b border-slate-200 px-4 py-3.5 font-semibold text-brand">{totalTxs} Purchases</td>
                        <td className={`border-b border-slate-200 px-4 py-3.5 text-right font-extrabold ${hasDebt ? 'text-red-600' : 'text-green-600'}`}>
                          Rs. {cust.currentBalance.toFixed(2)}
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider ${
                              hasDebt ? 'bg-red-50 text-red-500' : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {hasDebt ? 'Due Debt' : 'Clear ✓'}
                          </span>
                        </td>
                        <td className="border-b border-slate-200 px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomer(cust)}
                            title={hasDebt ? 'Debt Unsettled (Settle cash to delete)' : 'Delete Settled Khata Account'}
                            className={`mx-auto flex cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-1 transition-colors ${
                              hasDebt ? 'text-slate-300 hover:text-slate-400' : 'text-red-500 hover:bg-red-50 hover:text-red-600'
                            }`}
                          >
                            <Trash2 size={14} />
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

        {/* RIGHT COLUMN: DETAILED CUSTOMER LEDGER & SETTLEMENT BOX */}
        {selectedCustomer && (
          <div className="flex flex-col gap-4 rounded-2xl border-2 border-brand bg-white p-5 shadow-xs">
            {/* Customer Drawer Header */}
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-[10px] font-extrabold uppercase text-brand">Selected Khata Account</div>
                <h3 className="mt-0.5 mb-0 text-base font-black text-slate-900">
                  {selectedCustomer.name}
                </h3>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Phone: <strong>{selectedCustomer.phone}</strong> • Address: {selectedCustomer.address}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] font-bold text-slate-500">CURRENT OUTSTANDING:</div>
                <div className={`text-xl font-black ${selectedCustomer.currentBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  Rs. {selectedCustomer.currentBalance.toFixed(2)}
                </div>
                <div className="mt-1 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomer(selectedCustomer)}
                    className={`flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold transition-colors ${
                      selectedCustomer.currentBalance > 0
                        ? 'border-slate-200 bg-slate-50 text-slate-400'
                        : 'border-red-200 bg-red-50 text-red-500 hover:bg-red-100'
                    }`}
                    title={selectedCustomer.currentBalance > 0 ? 'Debt must be fully settled before deletion' : 'Delete settled khata account'}
                  >
                    <Trash2 size={12} /> {selectedCustomer.currentBalance > 0 ? 'Debt Unsettled' : 'Delete Khata'}
                  </button>
                  <button
                    onClick={() => setSelectedCustomerId(null)}
                    className="cursor-pointer border-0 bg-transparent text-[11px] text-slate-500 transition-colors hover:text-slate-800"
                  >
                    ✕ Close
                  </button>
                </div>
              </div>
            </div>

            {/* TAB SELECTOR: ACTIVE UNPAID BILLS vs SETTLED CYCLES HISTORY */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-1.5">
              <button
                onClick={() => setActiveTab('ACTIVE_DEBT')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  activeTab === 'ACTIVE_DEBT'
                    ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                    : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                <FileText size={13} /> Active Purchases List ({(selectedCustomer.activeTransactions || []).length})
              </button>

              <button
                onClick={() => setActiveTab('SETTLED_CYCLES')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  activeTab === 'SETTLED_CYCLES'
                    ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                    : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                <History size={13} /> Past Settled Cycles ({(selectedCustomer.settledCyclesHistory || []).length})
              </button>

              <div className="ml-auto flex flex-wrap gap-1.5">
                {selectedCustomer.currentBalance > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSendWhatsAppReminder(selectedCustomer)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-green-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-green-700 transition-colors hover:bg-emerald-100"
                    title="Send itemized Khata balance reminder via WhatsApp"
                  >
                    <Send size={13} /> WhatsApp Reminder
                  </button>
                )}

                <button
                  onClick={() => {
                    setSelectedCycleForView(null);
                    setIsStatementModalOpen(true);
                  }}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-[11px] font-bold text-brand transition-colors hover:bg-sky-50"
                >
                  <Printer size={13} /> Print Statement PDF
                </button>
              </div>
            </div>

            {/* TAB 1: ACTIVE UNPAID PURCHASES & SETTLEMENT FORM */}
            {activeTab === 'ACTIVE_DEBT' && (
              <div className="flex flex-col gap-4">
                {/* Active Transactions List */}
                <div className="max-h-[240px] overflow-y-auto rounded-[10px] border border-slate-100 p-2">
                  {(selectedCustomer.activeTransactions || []).length === 0 ? (
                    <div className="p-8 text-center font-bold text-green-600">
                      🎉 Khata is completely clear! No unpaid purchases.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {selectedCustomer.activeTransactions.map((tx, idx) => (
                        <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                          <div className="mb-1.5 flex items-center justify-between border-b border-slate-200 pb-1">
                            <span className="text-[11.5px] font-bold text-slate-900">
                              Bill #{tx.invoiceNo} • {tx.date} {tx.time}
                            </span>
                            <span className="text-xs font-extrabold text-brand">
                              Rs. {Number(tx.netTotal).toFixed(2)}
                            </span>
                          </div>

                          <div className="flex flex-col gap-0.5 text-[10.5px] text-slate-600">
                            {(tx.items || []).map((i, iIdx) => (
                              <div key={iIdx} className="flex justify-between">
                                <span>• {i.name || i.brandName} ({i.qty} {i.unitSelection || 'Tab'})</span>
                                <span>Rs. {Number(i.total || i.qty * 10).toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* SETTLEMENT ACTION FORM ("Amount get in hand") */}
                {selectedCustomer.currentBalance > 0 && (
                  <form onSubmit={handleProcessSettlement} className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                    <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                      <CheckCircle size={16} className="text-emerald-700" /> Settle Customer Debt (Cash in Hand Settlement)
                    </div>

                    <div className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-0.5 block text-[10.5px] font-bold text-emerald-800">
                          Payment Amount Received (Rs.) *:
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="e.g. 5000"
                          value={settlementAmount}
                          onChange={(e) => setSettlementAmount(e.target.value)}
                          className="w-full rounded-lg border border-emerald-200 bg-white p-2 text-[13px] font-extrabold outline-none focus:border-emerald-500"
                          required
                        />
                      </div>

                      <div>
                        <label className="mb-0.5 block text-[10.5px] font-bold text-emerald-800">
                          Payment Mode:
                        </label>
                        <select
                          value={settlementMode}
                          onChange={(e) => setSettlementMode(e.target.value)}
                          className="w-full rounded-lg border border-emerald-200 bg-white p-2 text-xs outline-none focus:border-emerald-500"
                        >
                          <option value="Cash">Cash in Hand</option>
                          <option value="Bank Transfer">Bank Transfer / Raast</option>
                          <option value="JazzCash">JazzCash / EasyPaisa</option>
                        </select>
                      </div>
                    </div>

                    <div className="mb-2.5">
                      <input
                        type="text"
                        placeholder="Settlement notes (e.g. Monthly July clearance / partial token)..."
                        value={settlementNotes}
                        onChange={(e) => setSettlementNotes(e.target.value)}
                        className="w-full rounded-lg border border-emerald-200 bg-white p-1.5 text-[11px] outline-none focus:border-emerald-500"
                      />
                    </div>

                    <button
                      type="submit"
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 bg-emerald-600 p-2.5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-emerald-700"
                    >
                      <CheckCircle size={15} /> Confirm Payment &amp; Clear Debt Cycle
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* TAB 2: PAST SETTLED CYCLES ARCHIVE */}
            {activeTab === 'SETTLED_CYCLES' && (
              <div className="flex max-h-[350px] flex-col gap-3 overflow-y-auto">
                {(selectedCustomer.settledCyclesHistory || []).length === 0 ? (
                  <div className="p-10 text-center text-slate-400">
                    No past settled cycles recorded for this customer yet.
                  </div>
                ) : (
                  selectedCustomer.settledCyclesHistory.map((cycle, idx) => (
                    <div key={idx} className="flex items-center justify-between rounded-[10px] border border-slate-200 bg-slate-50 p-3.5">
                      <div>
                        <div className="text-xs font-extrabold text-slate-900">
                          Cycle #{cycle.cycleId} • Date: {cycle.settledDate}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Settled via {cycle.paymentMode} • {cycle.invoicesCount} Invoices Cleared
                        </div>
                        {cycle.notes && <div className="mt-0.5 text-[10.5px] italic text-emerald-600">&quot;{cycle.notes}&quot;</div>}
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-black text-green-600">
                          Rs. {Number(cycle.settledAmount).toFixed(2)}
                        </div>
                        <button
                          onClick={() => {
                            setSelectedCycleForView(cycle);
                            setIsStatementModalOpen(true);
                          }}
                          className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-900 transition-colors hover:bg-slate-50"
                        >
                          <Printer size={11} /> View / Print PDF
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* NEW CUSTOMER MODAL */}
      {isAddCustomerOpen && (
        <div className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[3px]">
          <div className="relative w-full max-w-[480px] rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <button
              onClick={() => setIsAddCustomerOpen(false)}
              className="absolute right-4 top-4 cursor-pointer border-0 bg-transparent text-slate-500 transition-colors hover:text-slate-800"
            >
              <X size={18} />
            </button>

            <div className="mb-4 flex items-center gap-2">
              <Users size={20} className="text-brand" />
              <h3 className="m-0 text-[15px] font-extrabold text-slate-900">Register New Debt (Khata) Customer</h3>
            </div>

            <form onSubmit={handleCreateCustomer} className="flex flex-col gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">Customer Full Name *:</label>
                <input
                  type="text"
                  placeholder="e.g. Chaudhry Tariq Mahmood"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-500">Phone / WhatsApp *:</label>
                  <input
                    type="text"
                    placeholder="e.g. 0300-1234567"
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 p-2 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-500">CNIC (Optional):</label>
                  <input
                    type="text"
                    placeholder="e.g. 37405-1234567-1"
                    value={newCustCnic}
                    onChange={(e) => setNewCustCnic(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 p-2 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">Address / Location:</label>
                <input
                  type="text"
                  placeholder="e.g. House 14, Street 2, F-7/2, Islamabad"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>

              <button
                type="submit"
                className="mt-2 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 bg-brand p-2.5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-brand-hover"
              >
                <CheckCircle size={15} /> Save &amp; Register Customer
              </button>
            </form>
          </div>
        </div>
      )}

      {/* A4 CUSTOMER DEBT STATEMENT PRINT MODAL */}
      {isStatementModalOpen && selectedCustomer && (
        <CustomerDebtStatementModal
          isOpen={isStatementModalOpen}
          onClose={() => setIsStatementModalOpen(false)}
          customer={selectedCustomer}
          activeCycle={selectedCycleForView}
        />
      )}
    </div>
  );
};

export default CustomerDebtPage;
