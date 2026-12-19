import React from 'react';
import { Printer, X, ShieldCheck, FileCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const GovtSectorClaimModal = ({ invoice, onClose }) => {
  const { currentShop } = useAuth();

  const handlePrint = () => {
    window.print();
  };

  if (!invoice) return null;

  const shopName = currentShop?.shopName || 'Testing Shop';
  const shopAddress = currentShop?.address || 'F-7 Markaz, Islamabad';
  const shopPhone = currentShop?.phone || '051-2345678';
  const shopDL = currentShop?.dlNumber || 'PK-DL-20-45812 & Form 21';
  const shopGSTIN = currentShop?.gstin || 'PK-1234567-8';

  const sigName = localStorage.getItem('pharmalink_sig_name') || currentShop?.signatoryName || 'Testing Administrator';
  const sigRole = localStorage.getItem('pharmalink_sig_role') || currentShop?.signatoryRole || 'Chief Pharmacist (Reg # PMC-45812)';
  const sigImage = localStorage.getItem('pharmalink_sig_image') || currentShop?.signatureImage || '';

  return (
    <div className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-[90%] max-w-[750px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="no-print absolute top-4 right-4 rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={20} />
        </button>

        <div className="no-print mb-4 flex items-center justify-between gap-4 pr-8">
          <div className="flex items-center gap-2">
            <FileCheck size={24} className="text-sky-600" />
            <h2 className="text-lg font-extrabold text-slate-900">Govt Employee Official Sector Claim Invoice</h2>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-sky-700"
          >
            <Printer size={16} /> Print Claim Invoice
          </button>
        </div>

        {/* Official Printable Invoice Document Body */}
        <div id="printable-govt-invoice" className="rounded-lg border-2 border-sky-600 bg-white p-6 font-sans text-slate-900">
          {/* Shop Header */}
          <div className="mb-4 flex justify-between gap-4 border-b-2 border-sky-600 pb-4">
            <div>
              <h1 className="m-0 text-[22px] font-black uppercase text-sky-600">{shopName}</h1>
              <div className="mt-1 text-[13px] text-slate-600">{shopAddress} | Ph: {shopPhone}</div>
              <div className="mt-1 text-xs font-bold text-sky-700">
                Form 20 & 21 Drug Licenses: {shopDL} | GSTIN: {shopGSTIN}
              </div>
            </div>

            <div className="text-right">
              <div className="mb-1 inline-block rounded bg-sky-100 px-2.5 py-1 text-xs font-extrabold text-sky-700">
                GOVT REIMBURSEMENT CLAIM
              </div>
              <div className="text-[13.5px]">Ref #: <strong>{invoice.invoiceNo}</strong></div>
              <div className="text-[13px] text-slate-500">Date: {invoice.date} {invoice.time}</div>
            </div>
          </div>

          {/* Government Employee & Family Details */}
          <div className="mb-4 grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-[13px]">
            <div>
              <div className="font-bold text-slate-500">GOVT EMPLOYEE DETAILS:</div>
              <div className="text-sm font-extrabold text-gray-800">{invoice.customerName || 'Subedar Riaz Ahmed'}</div>
              <div>Sector / Dept Claim ID: <strong>GOVT-SECT-9912</strong></div>
              <div>Department / Ministry: <strong>Defense & Secretariat Services</strong></div>
            </div>

            <div>
              <div className="font-bold text-slate-500">PATIENT & DOCTOR INFO:</div>
              <div>Patient / Dependant Name: <strong>{invoice.customerName}</strong></div>
              <div>Prescribing Doctor: <strong>{invoice.doctorName || 'Dr. Aamir Khan (PMC-45812)'}</strong></div>
              <div>
                Payment Settlement:{' '}
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Official Stipend Claim
                </span>
              </div>
            </div>
          </div>

          {/* Itemized Table */}
          <table className="mb-5 w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-sky-600 text-left text-white">
                <th className="p-2">#</th>
                <th className="p-2">Medicine Brand Name</th>
                <th className="p-2">Generic Active Formula</th>
                <th className="p-2">Batch #</th>
                <th className="p-2">Qty</th>
                <th className="p-2 text-right">Rate (Rs.)</th>
                <th className="p-2 text-right">Total (Rs.)</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item, idx) => (
                <tr key={idx} className="border-b border-slate-200">
                  <td className="p-2">{idx + 1}</td>
                  <td className="p-2 font-extrabold">{item.brandName || item.name}</td>
                  <td className="p-2 text-slate-500">{item.genericFormula || item.formula || 'Paracetamol / Formula'}</td>
                  <td className="p-2 font-mono">{item.batchNumber || item.batchNo}</td>
                  <td className="p-2 font-bold">{item.quantity || item.qty} {item.unitSelection || 'Box'}s</td>
                  <td className="p-2 text-right">Rs. {Number(item.unitPrice || item.price || 480).toFixed(2)}</td>
                  <td className="p-2 text-right font-extrabold text-emerald-600">Rs. {Number(item.total || 960).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Financial Totals */}
          <div className="mb-6 flex justify-end">
            <div className="w-[260px] text-[13.5px]">
              <div className="flex justify-between py-0.5">
                <span>Subtotal:</span>
                <span>Rs. {invoice.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span>GST / FBR Tax (1%):</span>
                <span>Rs. {(invoice.fbrTax || (invoice.subtotal * 0.01)).toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t-2 border-sky-600 py-1.5 text-base font-black text-sky-600">
                <span>CLAIM TOTAL:</span>
                <span>Rs. {(invoice.netTotal || invoice.subtotal).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* DIGITAL SIGNATURE & STAMP VERIFICATION BLOCK */}
          <div className="mt-4 flex items-end justify-between border-t border-dashed border-slate-300 pt-4">
            <div className="rounded-md border-2 border-dashed border-sky-600 bg-sky-50 px-4 py-2.5 text-center">
              <ShieldCheck size={24} className="mx-auto mb-1 text-sky-600" />
              <div className="text-xs font-extrabold text-sky-600">{shopName.toUpperCase()} STAMP</div>
              <div className="text-[10.5px] text-sky-700">Licence # {shopDL}</div>
            </div>

            <div className="text-center">
              {sigImage ? (
                <img src={sigImage} alt="Digital Signature" className="mx-auto h-10 object-contain" />
              ) : (
                <div className="font-[cursive] text-[22px] font-bold text-sky-600">{sigName}</div>
              )}
              <div className="mt-1 w-[200px] border-t border-black pt-1 text-xs font-bold">
                DIGITAL SIGNATURE & STAMP
              </div>
              <div className="text-[10.5px] text-slate-500">{sigName} ({sigRole})</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GovtSectorClaimModal;
