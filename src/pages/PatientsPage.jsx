import React, { useState, useMemo } from 'react';
import { Users, Search, Plus, ShoppingCart, UserCheck, CheckCircle, HeartPulse, ShieldAlert, Phone, MapPin, FileText, FileCheck, Trash2 } from 'lucide-react';
import { usePatient } from '../context/PatientContext';
import { useCart } from '../context/CartContext';
import NewPatientModal from '../components/modals/NewPatientModal';
import PatientHistoryDrawer from '../components/modals/PatientHistoryDrawer';
import GovtSectorClaimModal from '../components/modals/GovtSectorClaimModal';

export const PatientsPage = ({ onNavigate }) => {
  const { patients = [], deletePatient } = usePatient();
  const { setRxPatient } = useCart();
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals state
  const [isNewPatientOpen, setIsNewPatientOpen] = useState(false);
  const [selectedPatientForRx, setSelectedPatientForRx] = useState(null);
  const [selectedPatientForGovtClaim, setSelectedPatientForGovtClaim] = useState(null);

  const filteredPatients = useMemo(() => {
    if (!searchQuery.trim()) return patients;
    const q = searchQuery.toLowerCase().trim();
    return patients.filter(
      (p) =>
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.cnic && p.cnic.toLowerCase().includes(q)) ||
        (p.phone && p.phone.toLowerCase().includes(q)) ||
        (p.doctorName && p.doctorName.toLowerCase().includes(q)) ||
        (p.address && p.address.toLowerCase().includes(q))
    );
  }, [patients, searchQuery]);

  const handleServeInPos = (patient) => {
    setRxPatient({
      name: patient.name,
      phone: patient.phone || '0300-1234567',
      gender: patient.gender || 'Male',
      age: patient.age || '35',
      doctorName: patient.doctorName || 'Dr. Aamir Khan (PMC-45812)',
      doctorRegNo: 'PMC-45812',
      rxDate: new Date().toISOString().split('T')[0]
    });
    alert(`Patient ${patient.name} (${patient.phone || 'Walk-in'}) selected! Routing to POS Counter...`);
    if (onNavigate) onNavigate('pos');
  };

  const handleOpenGovtClaim = (patient) => {
    const mockInvoice = {
      invoiceNo: `GOVT-CLM-${Date.now().toString().slice(-5)}`,
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      customerName: patient.name,
      doctorName: patient.doctorName || 'Dr. Aamir Khan (PMC-45812)',
      subtotal: 3850.00,
      fbrTax: 38.50,
      netTotal: 3888.50,
      items: [
        { brandName: 'Augmentin 625mg', genericFormula: 'Amoxicillin + Clavulanate', batchNumber: 'B26-Aug-03', quantity: 2, unitSelection: 'Box', unitPrice: 480.00, total: 960.00 },
        { brandName: 'Risek 20mg', genericFormula: 'Omeprazole 20mg', batchNumber: 'B26-Ris-09', quantity: 4, unitSelection: 'Box', unitPrice: 350.00, total: 1400.00 },
        { brandName: 'Deltacortril 5mg', genericFormula: 'Prednisolone 5mg', batchNumber: 'B26-Del-05', quantity: 30, unitSelection: 'Tablet', unitPrice: 3.20, total: 96.00 },
        { brandName: 'Panadol 500mg', genericFormula: 'Paracetamol 500mg', batchNumber: 'B26-Pan-01', quantity: 2, unitSelection: 'Box', unitPrice: 600.00, total: 1200.00 },
      ]
    };
    setSelectedPatientForGovtClaim(mockInvoice);
  };

  const handleDeletePatient = (patient) => {
    if (window.confirm(`Are you sure you want to permanently delete patient profile for "${patient.name}"?`)) {
      deletePatient(patient.id);
      alert(`Patient profile for "${patient.name}" has been deleted.`);
    }
  };

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* Page Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 m-0">
            Patient & Prescription Registry
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Patient master directory, chronic condition profiles, prescription history & Govt stipend claim invoices
          </p>
        </div>

        <button
          onClick={() => setIsNewPatientOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl text-xs bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 font-bold shadow-xs cursor-pointer transition-colors"
        >
          <Plus size={15} /> Add New Patient Record
        </button>
      </div>

      {/* Search Toolbar */}
      <div className="px-5 py-3.5 bg-white border border-slate-200 rounded-2xl shadow-xs flex justify-between items-center flex-wrap gap-3">
        <div className="relative w-full sm:w-[380px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-600 pointer-events-none" />
          <input
            type="text"
            placeholder="Search Patient Name, CNIC, Phone, Doctor, Address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full py-2 pr-3 pl-9 rounded-[10px] border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
          />
        </div>

        <div className="text-xs text-slate-500 font-semibold">
          Registered Patients: <strong className="text-slate-900">{filteredPatients.length}</strong>
        </div>
      </div>

      {/* Patient Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredPatients.map((p, idx) => (
          <div key={p.id || idx} className="rounded-[18px] p-5 bg-white border border-slate-200 shadow-xs hover:border-sky-300 hover:shadow-md transition-all flex flex-col justify-between gap-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-[38px] h-[38px] rounded-full bg-sky-50 text-sky-600 flex items-center justify-center font-extrabold text-[13px] border border-sky-200 shrink-0">
                    {p.name ? p.name.substring(0, 2).toUpperCase() : 'PT'}
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 m-0">{p.name}</h3>
                    <div className="text-[11px] text-slate-500 font-mono">{p.cnic || 'CNIC: 35201-1234567-1'}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {p.govtEmployee && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold leading-tight uppercase tracking-wider bg-emerald-50 text-emerald-700">
                      Govt Stipend
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeletePatient(p)}
                    title="Delete Patient Record"
                    className="bg-transparent border-none text-slate-400 hover:text-red-500 hover:bg-red-50 cursor-pointer p-1.5 rounded-md flex items-center justify-center transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-[10px] border border-slate-200 flex flex-col gap-1 mb-2">
                <div><strong>Phone:</strong> {p.phone || '0300-1234567'}</div>
                <div><strong>Doctor:</strong> {p.doctorName || 'Dr. Aamir Khan (PMC-45812)'}</div>
                <div><strong>Active Rx:</strong> {p.activeMedication || 'Panadol 500mg, Risek 20mg'}</div>
                {p.address && <div><strong>Address:</strong> {p.address}</div>}
              </div>
            </div>

            {/* 3 ACTIONS: PRESCRIPTION HISTORY, GOVT CLAIM INVOICE, SERVE IN POS */}
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setSelectedPatientForRx(p)}
                  className="text-[11px] px-2 py-1.5 rounded-lg bg-white hover:bg-sky-50 text-sky-600 border border-sky-200 font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <FileText size={12} /> Prescriptions
                </button>

                <button
                  onClick={() => handleOpenGovtClaim(p)}
                  className="text-[11px] px-2 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <FileCheck size={12} /> Govt Claim
                </button>
              </div>

              <button
                onClick={() => handleServeInPos(p)}
                className="w-full rounded-lg text-[11px] bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShoppingCart size={13} /> Serve Patient in POS
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* NEW PATIENT REGISTRATION MODAL */}
      {isNewPatientOpen && (
        <NewPatientModal
          isOpen={isNewPatientOpen}
          onClose={() => setIsNewPatientOpen(false)}
        />
      )}

      {/* PRESCRIPTION HISTORY DRAWER */}
      {selectedPatientForRx && (
        <PatientHistoryDrawer
          isOpen={Boolean(selectedPatientForRx)}
          patient={selectedPatientForRx}
          onClose={() => setSelectedPatientForRx(null)}
        />
      )}

      {/* GOVT REIMBURSEMENT CLAIM MODAL */}
      {selectedPatientForGovtClaim && (
        <GovtSectorClaimModal
          invoice={selectedPatientForGovtClaim}
          onClose={() => setSelectedPatientForGovtClaim(null)}
        />
      )}
    </div>
  );
};

export default PatientsPage;
