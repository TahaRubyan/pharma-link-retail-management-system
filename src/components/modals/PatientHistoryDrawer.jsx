import React from 'react';
import { X, FileText, User, Phone, Stethoscope, Tag, Calendar, ExternalLink, Activity } from 'lucide-react';

export const PatientHistoryDrawer = ({
  isOpen = false,
  onClose,
  patient = null,
  onSelectTransaction
}) => {
  if (!isOpen || !patient) return null;

  const rxLogs = patient.rxLogs || [];
  const chronicConditions = patient.chronicConditions || patient.chronicMedicines || [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="modal-overlay fixed inset-0 z-[1000] flex justify-end bg-slate-900/65 backdrop-blur-xs font-sans"
    >
      <div
        className="card flex h-screen w-full max-w-[520px] flex-col overflow-y-auto rounded-none border-0 border-l border-slate-200 p-6 shadow-2xl transition-transform duration-200 ease-out"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center rounded-xl bg-sky-100 p-2 text-sky-600">
              <FileText size={22} />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Prescription History &amp; Dispensing Log
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Schedule H logs and Rx records for patient
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        {/* Patient Profile Card Header */}
        <div className="mb-5 rounded-xl border border-slate-200 bg-sky-50/60 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[17px] font-extrabold text-sky-600">
              {patient.name}
            </span>
            <span className="badge bg-sky-100 text-xs text-sky-700">
              ID: {patient.id}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[13px] text-slate-900">
            <div className="flex items-center gap-1.5">
              <Phone size={14} className="text-slate-500" />
              <span>{patient.phone || 'No phone'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <User size={14} className="text-slate-500" />
              <span>{patient.gender || 'Unspecified'}, {patient.age ? `${patient.age} yrs` : '-'}</span>
            </div>
            <div className="col-span-2 mt-0.5 flex items-center gap-1.5">
              <Stethoscope size={14} className="text-sky-600" />
              <strong>Doctor:</strong> {patient.doctorName || 'Not recorded'}
            </div>
          </div>

          {chronicConditions.length > 0 && (
            <div className="mt-3 border-t border-slate-200 pt-2">
              <div className="mb-1.5 flex items-center gap-1 text-[11.5px] font-bold text-slate-500">
                <Activity size={12} /> Chronic Conditions &amp; Long-Term Meds:
              </div>
              <div className="flex flex-wrap gap-1">
                {chronicConditions.map((cond, idx) => (
                  <span key={idx} className="badge border border-slate-300 bg-white text-[11px] text-slate-700">
                    {cond}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Prescription Logs List */}
        <div className="flex-1 overflow-y-auto">
          <h4 className="mb-3 flex items-center justify-between text-sm font-bold text-slate-900">
            <span>Dispensed Rx History ({rxLogs.length})</span>
            <span className="text-xs font-normal text-slate-500">
              Total Visits: {patient.totalVisits || 1}
            </span>
          </h4>

          {rxLogs.length > 0 ? (
            <div className="flex flex-col gap-3.5">
              {rxLogs.map((log) => (
                <div
                  key={log.id || log.invoiceNo}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  {/* Log Card Top Row */}
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
                      <Calendar size={14} className="text-sky-600" />
                      <span>{log.date}</span>
                    </div>
                    {log.invoiceNo && (
                      <span className="badge badge-success font-mono text-xs">
                        #{log.invoiceNo}
                      </span>
                    )}
                  </div>

                  {/* Doctor Info */}
                  <div className="mb-2 text-xs text-slate-900">
                    <strong>Prescribed by:</strong> {log.doctorName || patient.doctorName || 'Registered Medical Practitioner'}
                    {log.doctorRegNo && (
                      <span className="ml-2 text-[11px] text-slate-500">
                        (Reg: {log.doctorRegNo})
                      </span>
                    )}
                  </div>

                  {/* Medicines Dispensed */}
                  <div className="mb-2">
                    <div className="mb-1 text-[11.5px] font-bold text-slate-500">
                      Medicines Dispensed:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(log.medicines || []).map((med, i) => (
                        <span key={i} className="badge bg-sky-100 text-[11.5px] text-sky-700">
                          {med}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Notes if present */}
                  {log.notes && (
                    <div className="mb-2 rounded bg-slate-50 px-2.5 py-1.5 text-[11.5px] italic text-slate-600">
                      "{log.notes}"
                    </div>
                  )}

                  {/* View Invoice Button */}
                  {log.invoiceNo && onSelectTransaction && (
                    <div className="mt-2 text-right">
                      <button
                        type="button"
                        className="btn btn-outline inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                        onClick={() => onSelectTransaction(log.invoiceNo)}
                      >
                        <ExternalLink size={12} /> View Invoice #{log.invoiceNo}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-slate-500">
              <FileText size={36} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm font-semibold text-slate-700">No Prescription History Logs</p>
              <p className="mt-1 text-xs">
                This patient does not have any recorded Schedule H dispensing history yet.
              </p>
            </div>
          )}
        </div>

        {/* Footer Close */}
        <div className="mt-4 border-t border-slate-200 pt-4 text-right">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close History (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};

export default PatientHistoryDrawer;
