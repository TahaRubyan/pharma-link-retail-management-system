import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import { UserPlus, Edit3 } from 'lucide-react';
import { useCart } from '../../context/CartContext';

export const StaffModal = ({ isOpen, onClose, onSave, staffToEdit = null }) => {
  const cartContext = useCart();
  const addToast = cartContext?.addToast;

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('Cashier');
  const [pin, setPin] = useState('');
  const [status, setStatus] = useState('Active');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (staffToEdit) {
      setName(staffToEdit.name || '');
      setUsername(staffToEdit.username || staffToEdit.email || '');
      setRole(staffToEdit.role || 'Cashier');
      setPin(staffToEdit.pin || staffToEdit.passcode || '');
      setStatus(staffToEdit.status || 'Active');
      setTitle(staffToEdit.title || '');
      setPhone(staffToEdit.phone || '');
    } else {
      setName('');
      setUsername('');
      setRole('Cashier');
      setPin('');
      setStatus('Active');
      setTitle('');
      setPhone('');
    }
  }, [staffToEdit, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      if (addToast) addToast('Validation Error', 'Staff name is required.', 'warning');
      return;
    }
    if (!username.trim()) {
      if (addToast) addToast('Validation Error', 'Username / Email is required.', 'warning');
      return;
    }

    const staffData = {
      name: name.trim(),
      username: username.trim(),
      email: username.trim(),
      role,
      pin: pin.trim() || '1234',
      passcode: pin.trim() || '1234',
      status,
      title: title.trim() || (role === 'Admin' ? 'Managing Pharmacist & Admin' : 'Billing Cashier'),
      phone: phone.trim()
    };

    if (onSave) {
      onSave(staffData, staffToEdit ? staffToEdit.id : null);
    }

    onClose();
  };

  const isEditing = Boolean(staffToEdit);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Staff Account (${staffToEdit?.id})` : 'Add New Staff Account'}
      subtitle={isEditing ? 'Update employee credentials, RBAC role, and account status' : 'Create new staff or cashier credentials with assigned RBAC privileges'}
      icon={isEditing ? Edit3 : UserPlus}
      maxWidth="560px"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Rajesh Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">
              Username / Email <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. rsharma@pharmalink.com"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">
              Role <span className="text-red-500">*</span>
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] font-semibold text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="Admin">Admin</option>
              <option value="Cashier">Cashier</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">
              Passcode / PIN
            </label>
            <input
              type="password"
              placeholder="e.g. 1234"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[13.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">
              Account Status <span className="text-red-500">*</span>
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">
              Title / Position
            </label>
            <input
              type="text"
              placeholder="e.g. Junior Pharmacist & Billing"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">
              Contact Phone
            </label>
            <input
              type="tel"
              placeholder="e.g. +91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-gray-800"
          >
            {isEditing ? <Edit3 size={16} /> : <UserPlus size={16} />}
            {isEditing ? 'Save Staff Changes' : 'Create Staff Account'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default StaffModal;
