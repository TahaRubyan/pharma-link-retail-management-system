import React, { useState, useMemo } from 'react';
import {
  Truck,
  Plus,
  RotateCcw,
  DollarSign,
  FileText,
  Search,
  Phone,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { useSupplier } from '../context/SupplierContext';
import { useAuth } from '../context/AuthContext';
import RTVModal from '../components/modals/RTVModal';
import RetailNewPOModal from '../components/modals/RetailNewPOModal';
import SupplierPaymentModal from '../components/modals/SupplierPaymentModal';
import SupplierLedgerModal from '../components/modals/SupplierLedgerModal';
import POInvoiceModal from '../components/modals/POInvoiceModal';

export const SuppliersPage = () => {
  const { suppliers = [], purchaseOrders = [] } = useSupplier();
  const { currentShop } = useAuth();
  const isRetail = true;

  const [activeFilter, setActiveFilter] = useState('ALL'); // 'ALL' | 'DEBT_ONLY'
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [isRTVOpen, setIsRTVOpen] = useState(false);
  const [isNewPOOpen, setIsNewPOOpen] = useState(false);
  const [isRetailPOOpen, setIsRetailPOOpen] = useState(false);
  const [selectedSupplierForPay, setSelectedSupplierForPay] = useState(null);
  const [selectedSupplierForLedger, setSelectedSupplierForLedger] = useState(null);
  const [selectedPOForInvoice, setSelectedPOForInvoice] = useState(null);

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      const debt = Number(s.outstandingDebt || s.pendingBalance || 0);
      if (activeFilter === 'DEBT_ONLY' && debt <= 0) return false;
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase().trim();
        return (
          (s.name && s.name.toLowerCase().includes(q)) ||
          (s.companyName && s.companyName.toLowerCase().includes(q)) ||
          (s.city && s.city.toLowerCase().includes(q)) ||
          (s.gstin && s.gstin.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [suppliers, activeFilter, searchQuery]);

  const debtOwingCount = suppliers.filter((s) => Number(s.outstandingDebt || s.pendingBalance || 0) > 0).length;
  const netPayableDebt = suppliers.reduce((sum, s) => sum + Number(s.outstandingDebt || s.pendingBalance || 0), 0);

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* TOP HEADER & ACTION BUTTONS */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand px-5 py-3.5 text-white shadow-xs">
        <div className="flex items-center gap-2.5">
          <Truck size={22} className="shrink-0 text-white" />
          <div>
            <h3 className="m-0 text-base font-extrabold">
              {isRetail ? 'Retail Pharmacy Supplier Directory & Shelf Inward POs' : 'Pakistan Supplier Directory & Stock Inward Orders'}
            </h3>
            <p className="m-0 text-[11px] opacity-90">
              {isRetail
                ? 'Manage pharmaceutical distributors, packaging conversion (Strips/Tabs), shelf stocking & inward invoices'
                : 'Distributor company directory, license verification, ledger statements & inward PO shipments'}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {!isRetail && (
            <button
              onClick={() => setIsRTVOpen(true)}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-red-700"
            >
              <RotateCcw size={14} /> Return Stock (RTV Debit Note)
            </button>
          )}

          <button
            onClick={() => (isRetail ? setIsRetailPOOpen(true) : setIsNewPOOpen(true))}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 bg-white px-4 py-2 text-xs font-bold text-brand shadow-xs transition-colors hover:bg-sky-50"
          >
            <Plus size={14} /> {isRetail ? '+ Inward Shelf Stock (Retail PO)' : '+ New Purchase Order'}
          </button>
        </div>
      </div>

      {/* 3 KPI CARDS */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-[10px] font-bold text-slate-500">REGISTERED PHARMA DISTRIBUTORS</div>
          <div className="mt-1 text-lg font-extrabold text-slate-900">
            {suppliers.length} Companies
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 shadow-xs">
          <div className="text-[10px] font-bold text-rose-700">DISTRIBUTORS WITH OUTSTANDING DEBT</div>
          <div className="mt-1 text-lg font-extrabold text-rose-700">
            {debtOwingCount} Distributors Owing Debt
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-3.5 shadow-xs">
          <div className="text-[10px] font-bold text-blue-700">NET PAYABLE VENDOR BALANCE</div>
          <div className="mt-1 text-lg font-extrabold text-blue-700">
            Rs. {netPayableDebt.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* SUPPLIER DIRECTORY TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[13px] font-extrabold text-slate-900">
            Pharma Distributor Directory ({suppliers.length} Companies)
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-[220px]">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search supplier, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-2.5 text-[11px] outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>

            <button
              onClick={() => setActiveFilter('ALL')}
              className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                activeFilter === 'ALL'
                  ? 'border-transparent bg-gray-900 text-white shadow-xs hover:bg-gray-800'
                  : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
              }`}
            >
              All Companies ({suppliers.length})
            </button>
            <button
              onClick={() => setActiveFilter('DEBT_ONLY')}
              className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-300 px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                activeFilter === 'DEBT_ONLY'
                  ? 'bg-red-600 text-white shadow-xs hover:bg-red-700'
                  : 'bg-transparent text-red-600 hover:bg-red-50'
              }`}
            >
              Debt Owing Only ({debtOwingCount})
            </button>
          </div>
        </div>

        <div className="mb-6 w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Distributor / Company Name</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Contact Phone</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">GSTIN / License #</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">City</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Orders</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Outstanding Debt</th>
                <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Company Actions</th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child>td]:border-b-0">
              {filteredSuppliers.map((s, idx) => {
                const debt = Number(s.outstandingDebt || s.pendingBalance || 0);

                return (
                  <tr key={s.id || idx} className="transition-colors hover:bg-slate-50/70">
                    <td className="border-b border-slate-200 px-4 py-3.5 font-bold text-slate-900">{s.name || s.companyName}</td>
                    <td className="border-b border-slate-200 px-4 py-3.5 font-mono text-slate-900">{s.phone}</td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">{s.gstin || s.licenseNo || 'PK-1234567-8'}</td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">{s.city}</td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-700">
                        {s.totalOrders || 0} Orders
                      </span>
                    </td>
                    <td className={`border-b border-slate-200 px-4 py-3.5 text-right font-bold ${debt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      Rs. {debt.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                      <div className="flex justify-center gap-1.5">
                        <button
                          onClick={() => setSelectedSupplierForLedger(s)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-900 transition-colors hover:bg-slate-50"
                        >
                          <FileText size={11} /> View Ledger
                        </button>
                        <button
                          onClick={() => (isRetail ? setIsRetailPOOpen(true) : setIsNewPOOpen(true))}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-brand transition-colors hover:bg-sky-50"
                        >
                          + Inward PO
                        </button>
                        <button
                          onClick={() => setSelectedSupplierForPay(s)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border-0 bg-green-600 px-2 py-1 text-[10px] font-semibold text-white shadow-xs transition-colors hover:bg-green-700"
                        >
                          $ Pay
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* INWARD STOCK PURCHASE ORDERS TABLE */}
        <div>
          <div className="mb-2.5 text-[13px] font-extrabold text-slate-900">
            Inward Stock Purchase Orders ({purchaseOrders.length})
          </div>

          <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">PO Reference #</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Distributor / Supplier</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Date</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">Item Lines</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Cost</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Payment Status</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Stock Status</th>
                  <th className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">Invoice Voucher</th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child>td]:border-b-0">
                {purchaseOrders.map((po, idx) => (
                  <tr key={idx} className="transition-colors hover:bg-slate-50/70">
                    <td className="border-b border-slate-200 px-4 py-3.5 font-mono font-bold text-brand">{po.poNumber || po.poReference}</td>
                    <td className="border-b border-slate-200 px-4 py-3.5 font-semibold text-slate-900">{po.distributor || po.supplierName}</td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">{po.date}</td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-slate-900">{po.itemLines || `${po.itemName} (${po.boxesReceived} Boxes)`}</td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-right font-bold text-slate-900">
                      Rs. {Number(po.totalAmount || 96000).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-emerald-700">
                        {po.paymentStatus || 'PAID IN FULL'}
                      </span>
                    </td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-700">
                        {po.stockStatus || 'Stock Received'}
                      </span>
                    </td>
                    <td className="border-b border-slate-200 px-4 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedPOForInvoice(po)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-brand transition-colors hover:bg-sky-100"
                        title="View & Print Inward PO Invoice"
                      >
                        <FileText size={11} /> PO Invoice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODALS */}
      {selectedPOForInvoice && (
        <POInvoiceModal
          isOpen={Boolean(selectedPOForInvoice)}
          po={selectedPOForInvoice}
          onClose={() => setSelectedPOForInvoice(null)}
        />
      )}

      {isRTVOpen && (
        <RTVModal
          isOpen={isRTVOpen}
          onClose={() => setIsRTVOpen(false)}
        />
      )}

      {isRetailPOOpen && (
        <RetailNewPOModal
          isOpen={isRetailPOOpen}
          onClose={() => setIsRetailPOOpen(false)}
        />
      )}

      {selectedSupplierForPay && (
        <SupplierPaymentModal
          isOpen={Boolean(selectedSupplierForPay)}
          supplier={selectedSupplierForPay}
          onClose={() => setSelectedSupplierForPay(null)}
        />
      )}

      {selectedSupplierForLedger && (
        <SupplierLedgerModal
          isOpen={Boolean(selectedSupplierForLedger)}
          supplier={selectedSupplierForLedger}
          onClose={() => setSelectedSupplierForLedger(null)}
        />
      )}
    </div>
  );
};

export default SuppliersPage;
