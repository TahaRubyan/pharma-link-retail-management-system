import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import { useCart } from '../../context/CartContext';
import { usePatient } from '../../context/PatientContext';
import { ShieldAlert, UserCheck, Search, CheckCircle, FileText } from 'lucide-react';

export const PatientRxDrawer = () => {
  const { activeModal, closeModal, rxPatient, setRxPatient, addToast } = useCart();
  const { patients, searchPatients } = usePatient();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    gender: 'Male',
    age: '',
    doctorName: '',
    doctorRegNo: '',
    rxDate: new Date().toISOString().split('T')[0]
  });

  const isOpen = activeModal === 'patientRx' || activeModal === 'rx_drawer';

  useEffect(() => {
    if (rxPatient) {
      setFormData({
        name: rxPatient.name || '',
        phone: rxPatient.phone || '',
        gender: rxPatient.gender || 'Male',
        age: rxPatient.age || '',
        doctorName: rxPatient.doctorName || '',
        doctorRegNo: rxPatient.doctorRegNo || '',
        rxDate: rxPatient.rxDate || new Date().toISOString().split('T')[0]
      });
    }
  }, [rxPatient, isOpen]);

  const handleSearch = (query) => {
    setSearchQuery(query);
    if (query.trim().length > 0) {
      setSearchResults(searchPatients(query));
    } else {
      setSearchResults([]);
    }
  };

  const handleSelectPatient = (patient) => {
    setFormData((prev) => ({
      ...prev,
      name: patient.name,
      phone: patient.phone,
      gender: patient.gender || 'Male',
      age: patient.age || '',
      doctorName: patient.doctorName || patient.prescribingDoctor || prev.doctorName || '',
      doctorRegNo: patient.doctorRegNo || prev.doctorRegNo || ''
    }));
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      addToast('Validation Error', 'Patient Name is required.', 'error');
      return;
    }
    if (!formData.phone.trim()) {
      addToast('Validation Error', 'Patient Phone number is required.', 'error');
      return;
    }
    if (!formData.doctorName.trim()) {
      addToast('Validation Error', 'Prescribing Doctor Name is required.', 'error');
      return;
    }

    setRxPatient({ ...formData });
    addToast('Rx Recorded', `Prescription details saved for ${formData.name}`, 'success');
    closeModal();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Schedule H Drug Control — Prescription Collector"
      subtitle="Mandatory regulatory compliance record for dispensing Schedule H medicines"
      icon={ShieldAlert}
      maxWidth="600px"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* Compliance Warning Banner */}
        <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-100 p-3.5">
          <ShieldAlert size={22} className="mt-0.5 shrink-0 text-red-800" />
          <div className="text-[13px] leading-snug text-red-900">
            <strong>Schedule H / H1 Drug Regulatory Notice:</strong> Under Drugs &amp; Cosmetics Rules, Schedule H drugs can only be sold against a valid prescription from a Registered Medical Practitioner.
          </div>
        </div>

        {/* Existing Patient Quick Search */}
        <div className="relative">
          <label className="mb-1.5 block text-[13.5px] font-bold text-slate-900">
            🔍 Search Existing Patient Directory
          </label>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sky-600" />
            <input
              type="text"
              placeholder="Type Patient Name or Mobile No to auto-fill..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-sky-600"
            />
          </div>

          {/* Autocomplete Search Dropdown */}
          {searchResults.length > 0 && (
            <div className="absolute top-full right-0 left-0 z-10 mt-1 max-h-[180px] overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-xl">
              {searchResults.map((patient) => (
                <div
                  key={patient.id}
                  onClick={() => handleSelectPatient(patient)}
                  className="flex cursor-pointer items-center justify-between border-b border-slate-100 px-3.5 py-2.5 transition-colors last:border-b-0 hover:bg-sky-50"
                >
                  <div>
                    <div className="text-[13.5px] font-bold text-slate-900">
                      👤 {patient.name} ({patient.phone || 'No Phone'})
                    </div>
                    <div className="text-xs text-slate-500">
                      Dr: {patient.doctorName || 'N/A'} {patient.cnic ? `• CNIC: ${patient.cnic}` : ''}
                    </div>
                  </div>
                  <UserCheck size={16} className="text-sky-600" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Selected Patient Banner */}
        {formData.name && (
          <div className="flex items-center justify-between rounded-[10px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
            <span className="text-xs font-bold text-emerald-800">
              Active Patient: <strong className="text-emerald-700">{formData.name}</strong> ({formData.phone})
            </span>
            <span className="text-[11px] font-semibold text-emerald-700">✓ Details Loaded</span>
          </div>
        )}

        {/* Patient Details Form Fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-slate-900">
              Patient Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Rajesh Kumar"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-semibold text-slate-900">
              Patient Phone Number *
            </label>
            <input
              type="tel"
              required
              placeholder="+91 98765 43210"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-semibold text-slate-900">
              Prescribing Doctor Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Dr. S. K. Gupta (MD)"
              value={formData.doctorName}
              onChange={(e) => setFormData({ ...formData, doctorName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-semibold text-slate-900">
              Doctor Reg No / Council
            </label>
            <input
              type="text"
              placeholder="e.g. MMC-48921"
              value={formData.doctorRegNo}
              onChange={(e) => setFormData({ ...formData, doctorRegNo: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-semibold text-slate-900">
              Prescription Date
            </label>
            <input
              type="date"
              value={formData.rxDate}
              onChange={(e) => setFormData({ ...formData, rxDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-semibold text-slate-900">
              Gender &amp; Age
            </label>
            <div className="flex gap-2">
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-[13.5px] text-slate-900 outline-none focus:border-sky-600"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
              <input
                type="number"
                placeholder="Age"
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                className="w-20 rounded-xl border border-slate-300 px-2.5 py-2 text-[13.5px] text-slate-900 outline-none focus:border-sky-600"
              />
            </div>
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="mt-2 flex justify-end gap-3">
          <button type="button" className="btn btn-outline" onClick={closeModal}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <CheckCircle size={16} /> Save Prescription Details
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default PatientRxDrawer;
