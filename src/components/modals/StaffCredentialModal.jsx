import React, { useState, useEffect } from 'react';
import { 
  X, 
  KeyRound, 
  ShieldCheck, 
  User, 
  Lock, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';
import { hashPassword } from '../../utils/cryptoUtils';

export const StaffCredentialModal = ({ isOpen, staff, onSave, onClose }) => {
  // Unconditional hook declarations at top level
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Cashier');
  const [status, setStatus] = useState('Active');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Sync state whenever staff prop updates
  useEffect(() => {
    if (staff) {
      setName(staff.name || '');
      setUsername(staff.username || staff.email || '');
      setPassword(staff.password || staff.pin || staff.passcode || 'cashier123');
      setRole(staff.role || 'Cashier');
      setStatus(staff.status || 'Active');
      setErrorMsg('');
      setSuccessMsg('');
      setShowPassword(false);
    }
  }, [staff]);

  // STRICT HOOK RULE: Early return placed right before JSX return
  if (!isOpen || !staff) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');
    const cleanPassword = password.trim();

    if (!cleanUsername) {
      setErrorMsg('Username cannot be empty.');
      return;
    }
    if (cleanPassword.length < 4) {
      setErrorMsg('Password must be at least 4 characters long.');
      return;
    }

    try {
      const encryptedPassword = cleanPassword.startsWith('sha256$') 
        ? cleanPassword 
        : await hashPassword(cleanPassword);

      const updatedStaff = {
        ...staff,
        name: name.trim(),
        username: cleanUsername,
        password: encryptedPassword,
        pin: encryptedPassword,
        role,
        status
      };

      if (typeof onSave === 'function') {
        onSave(updatedStaff);
      }

      setSuccessMsg('Staff credentials encrypted & updated successfully!');
      setTimeout(() => {
        if (typeof onClose === 'function') onClose();
      }, 600);
    } catch (err) {
      setErrorMsg('Failed to encrypt credentials. Please try again.');
    }
  };

  return (
    <div className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-4 font-sans backdrop-blur-xs">
      <div className="w-full max-w-[520px] rounded-2xl border border-slate-200 bg-white p-7 shadow-2xl">
        {/* Header */}
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-sky-100 text-sky-600">
              <KeyRound size={18} />
            </div>
            <div>
              <h3 className="m-0 text-base font-bold text-slate-900">
                Manage Staff Credentials & Access
              </h3>
              <p className="m-0 text-[11px] text-slate-500">
                Employee ID: <strong className="font-mono text-slate-700">{staff.id}</strong>
              </p>
            </div>
          </div>

          <button 
            type="button" 
            onClick={onClose} 
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        {/* Error / Success Notifications */}
        {errorMsg && (
          <div className="mb-4 flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] text-red-600">
            <AlertCircle size={14} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-[11.5px] text-green-600">
            <CheckCircle2 size={14} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Edit Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Full Name */}
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Staff Full Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Hassan Raza"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[12.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          {/* Username */}
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              System Login Username *
            </label>
            <div className="relative">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. wholesale.cashier"
                required
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 font-mono text-[12.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
              />
              <User size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            </div>
            <div className="mt-1 text-[10px] text-slate-500">
              This username is used at login. Characters will be converted to lowercase.
            </div>
          </div>

          {/* Reset Password / PIN */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                Password / Security PIN *
              </label>
              <span className="text-[10.5px] font-semibold text-sky-600">
                Min 4 characters
              </span>
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password or 4-digit PIN"
                required
                className={`w-full rounded-lg border border-slate-300 bg-white py-2 pr-10 pl-9 text-[12.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20 ${showPassword ? 'font-mono' : 'font-sans'}`}
              />
              <Lock size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-3 flex -translate-y-1/2 items-center text-slate-500 transition-colors hover:text-slate-700"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Role & Account Status in 2 Columns */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Assigned Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
              >
                <option value="Cashier">Cashier (POS & Billing)</option>
                <option value="Admin">Admin (Full Access)</option>
                <option value="Pharmacist">Pharmacist</option>
                <option value="Delivery Staff">Delivery Staff</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Account Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20"
              >
                <option value="Active">Active (Allowed to Log in)</option>
                <option value="Suspended">Suspended (Locked Out)</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-2 flex justify-end gap-2 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-700"
            >
              <CheckCircle2 size={14} /> Save Credentials
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StaffCredentialModal;
