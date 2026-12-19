import React, { useState } from 'react';
import { usePatient } from '../../context/PatientContext';
import { UserPlus, CheckCircle, X } from 'lucide-react';

export const NewPatientModal = ({ isOpen, onClose }) => {
  const { addPatient } = usePatient();

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [prescribingDoctor, setPrescribingDoctor] = useState('');
  const [address, setAddress] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!name || !age || !phone || !prescribingDoctor) {
      alert('Please fill all mandatory fields: Name, Age, Phone, and Prescribing Doctor Name.');
      return;
    }

    addPatient({
      name,
      age: Number(age),
      phone,
      prescribingDoctor,
      address,
    });

    alert(`Patient ${name} registered successfully!`);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 font-sans"
    >
      <div className="card relative w-[90%] max-w-[500px] p-6 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 cursor-pointer rounded-full p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={20} />
        </button>

        <div className="mb-4 flex items-center gap-2.5">
          <UserPlus size={24} className="text-emerald-500" />
          <h2 className="text-xl font-extrabold text-slate-900">New Patient Registration</h2>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Patient Name *:</label>
            <input
              type="text"
              placeholder="e.g. Muhammad Ali"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Age (Years) *:</label>
              <input
                type="number"
                placeholder="e.g. 45"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Phone Number *:</label>
              <input
                type="text"
                placeholder="e.g. 0300-1234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Prescribing Doctor Name *:</label>
            <input
              type="text"
              placeholder="e.g. Dr. Aamir Khan (PMC-45812)"
              value={prescribingDoctor}
              onChange={(e) => setPrescribingDoctor(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Address (Optional):</label>
            <input
              type="text"
              placeholder="e.g. House 45, Street 8, F-7/2, Islamabad"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary mt-2 w-full bg-emerald-500 py-3.5 text-sm font-extrabold text-white hover:bg-emerald-600"
          >
            <CheckCircle size={18} /> [Save &amp; Confirm Patient]
          </button>
        </form>
      </div>
    </div>
  );
};

export default NewPatientModal;
