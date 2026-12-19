import React, { useState, useMemo } from 'react';
import { X, Users, Search, Plus, CheckCircle, CreditCard } from 'lucide-react';
import { useCustomerDebt } from '../../context/CustomerDebtContext';

export const POSDebtCustomerModal = ({ isOpen, onClose, onConfirmCreditSale, totalAmount = 0 }) => {
  const { debtCustomers = [], addDebtCustomer } = useCustomerDebt();
  const [searchQuery, setSearchQuery] = useState('');
  const [isQuickAdd, setIsQuickAdd] = useState(false);

  // Quick Add State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [creditLimit, setCreditLimit] = useState('');

  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) return debtCustomers;
    const q = searchQuery.toLowerCase().trim();
    return debtCustomers.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q))
    );
  }, [debtCustomers, searchQuery]);

  if (!isOpen) return null;

  const handleSelectCustomer = (customer) => {
    onConfirmCreditSale(customer);
  };

  const handleQuickAdd = (e) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      alert('Please provide Customer Name and WhatsApp Phone number.');
      return;
    }
    const created = addDebtCustomer({ name, phone, address, creditLimit });
    onConfirmCreditSale(created);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4 font-sans"
    >
      <div className="card relative w-full max-w-[540px] rounded-[18px] border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 cursor-pointer rounded-full p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>

        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pr-7 pb-2.5">
          <div className="flex items-center gap-2">
            <CreditCard size={20} className="text-sky-600" />
            <div>
              <h3 className="m-0 text-[15px] font-extrabold text-slate-900">
                Select Customer for Debt / Khata Sale
              </h3>
              <div className="text-[11px] text-slate-500">
                Bill Amount: <strong className="text-sky-600">Rs. {Number(totalAmount).toFixed(2)}</strong>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsQuickAdd(!isQuickAdd)}
            className="btn btn-outline rounded-lg border-sky-200 px-2.5 py-1 text-[11px] text-sky-600 hover:bg-sky-50"
          >
            {isQuickAdd ? '← Select Existing' : '+ Quick Register'}
          </button>
        </div>

        {!isQuickAdd ? (
          <div>
            {/* Search Bar */}
            <div className="relative mb-3">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sky-600" />
              <input
                type="text"
                placeholder="Search registered customer by Name or Phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-300 py-2 pr-2.5 pl-9 text-xs text-slate-900 outline-none focus:border-sky-600"
                autoFocus
              />
            </div>

            {/* Customer List */}
            <div className="flex max-h-[250px] flex-col gap-2 overflow-y-auto">
              {filteredCustomers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No customer found. Click "+ Quick Register" above to add this customer.
                </div>
              ) : (
                filteredCustomers.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => handleSelectCustomer(c)}
                    className="flex cursor-pointer items-center justify-between rounded-[10px] border border-slate-200 bg-white px-3.5 py-2.5 transition-colors hover:bg-sky-50"
                  >
                    <div>
                      <div className="text-[12.5px] font-bold text-slate-900">
                        👤 {c.name} ({c.phone})
                      </div>
                      <div className="text-[10.5px] text-slate-500">
                        {c.address || 'Local Area'} • Registered Khata Account
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] text-slate-500">Current Debt:</div>
                      <div
                        className={`text-[13px] font-extrabold ${
                          c.currentBalance > 0 ? 'text-red-600' : 'text-green-600'
                        }`}
                      >
                        Rs. {c.currentBalance.toFixed(2)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* Quick Register Form */
          <form onSubmit={handleQuickAdd} className="flex flex-col gap-2.5">
            <div>
              <label className="mb-0.5 block text-[11px] font-bold text-slate-700">Customer Full Name *:</label>
              <input
                type="text"
                placeholder="e.g. Tariq Mahmood"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 outline-none focus:border-sky-600"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[11px] font-bold text-slate-700">WhatsApp Phone *:</label>
              <input
                type="text"
                placeholder="e.g. 0300-1234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[11px] font-bold text-slate-700">Address (Optional):</label>
              <input
                type="text"
                placeholder="e.g. Sector F-7/1, Islamabad"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 outline-none focus:border-sky-600"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary mt-1.5 rounded-[10px] bg-sky-600 py-2.5 text-xs font-extrabold hover:bg-sky-700"
            >
              <CheckCircle size={14} /> Register &amp; Add Bill to Debt
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default POSDebtCustomerModal;
