import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X,
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RefreshCw,
  Truck,
  Calculator,
  ShieldAlert,
  FileCheck2,
} from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { useSupplier } from '../../context/SupplierContext';
import { useAuth } from '../../context/AuthContext';
import {
  STOCK_IMPORT_FIELDS,
  autoMapColumns,
  buildImportRows,
  revalidateImportRow,
  checkDuplicateSupplierInvoice,
  computeImportTally,
  parseSpreadsheetFile,
  downloadStockImportTemplate,
} from '../../utils/excelStockParser';
import { roundMoney, safeSub } from '../../utils/arithmetic';

const STATUS_FILTERS = [
  { id: 'ALL', label: 'All Rows' },
  { id: 'EXISTING', label: 'Restock' },
  { id: 'NEW', label: 'New Items' },
  { id: 'WARNING', label: 'Warnings' },
  { id: 'ERROR', label: 'Errors' },
];

export const ExcelStockImportModal = ({
  isOpen,
  onClose,
  initialSupplier = '',
  initialInvoiceNo = '',
  initialDate = '',
}) => {
  const { isAdmin, currentShop } = useAuth();
  const { medicines = [], inwardPOStock } = useInventory();
  const { suppliers = [], purchaseOrders = [], createPurchaseOrder } = useSupplier();

  const fileInputRef = useRef(null);
  const [step, setStep] = useState('UPLOAD'); // 'UPLOAD' | 'TALLY'
  const [isParsing, setIsParsing] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [parseError, setParseError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  // Parsed workbook & column mapping state
  const [fileMeta, setFileMeta] = useState({ fileName: '', sheetName: '' });
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [columnMapping, setColumnMapping] = useState({});
  const [showColumnMapper, setShowColumnMapper] = useState(false);

  // Interactive tally rows & filter state
  const [rows, setRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchRowQuery, setSearchRowQuery] = useState('');

  // Optional PO & Safeguard state
  const [linkToPO, setLinkToPO] = useState(true);
  const [supplierName, setSupplierName] = useState(
    initialSupplier || suppliers[0]?.name || suppliers[0]?.companyName || ''
  );
  const [invoiceNo, setInvoiceNo] = useState(initialInvoiceNo || '');
  const [inwardDate, setInwardDate] = useState(
    initialDate || new Date().toISOString().split('T')[0]
  );
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);

  // Tax preset & Paper Invoice Total check
  const [taxPreset, setTaxPreset] = useState('EXEMPT'); // 'EXEMPT' | 'STANDARD_18_4' | 'CUSTOM'
  const [salesTaxRate, setSalesTaxRate] = useState(0);
  const [advTaxRate, setAdvTaxRate] = useState(0);
  const [customTaxRate, setCustomTaxRate] = useState(0);
  const [paperInvoiceTotal, setPaperInvoiceTotal] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (initialSupplier) setSupplierName(initialSupplier);
      else if (!supplierName && suppliers.length > 0) {
        setSupplierName(suppliers[0]?.name || suppliers[0]?.companyName || '');
      }
      if (initialInvoiceNo) setInvoiceNo(initialInvoiceNo);
      if (initialDate) setInwardDate(initialDate);
    }
  }, [isOpen, initialSupplier, initialInvoiceNo, initialDate, suppliers, supplierName]);

  const mappedFieldCount = useMemo(
    () => STOCK_IMPORT_FIELDS.filter((f) => Boolean(columnMapping[f.key])).length,
    [columnMapping]
  );

  const duplicateCheck = useMemo(() => {
    if (!linkToPO || !invoiceNo.trim()) {
      return { isDuplicate: false, existingPO: null };
    }
    return checkDuplicateSupplierInvoice(invoiceNo, purchaseOrders);
  }, [linkToPO, invoiceNo, purchaseOrders]);

  const tally = useMemo(
    () =>
      computeImportTally(
        rows,
        { salesTaxRate, advTaxRate, customTaxRate },
        paperInvoiceTotal
      ),
    [rows, salesTaxRate, advTaxRate, customTaxRate, paperInvoiceTotal]
  );

  const filterCounts = useMemo(() => {
    let existing = 0;
    let fresh = 0;
    let warnings = 0;
    let errors = 0;
    for (const r of rows) {
      if (r.match?.matchType === 'EXISTING') existing++;
      else fresh++;
      if (r.validation?.status === 'WARNING') warnings++;
      if (r.validation?.status === 'ERROR') errors++;
    }
    return {
      ALL: rows.length,
      EXISTING: existing,
      NEW: fresh,
      WARNING: warnings,
      ERROR: errors,
    };
  }, [rows]);

  const visibleRows = useMemo(() => {
    const q = searchRowQuery.toLowerCase().trim();
    return rows.filter((r) => {
      if (statusFilter === 'EXISTING' && r.match?.matchType !== 'EXISTING') return false;
      if (statusFilter === 'NEW' && r.match?.matchType === 'EXISTING') return false;
      if (statusFilter === 'WARNING' && r.validation?.status !== 'WARNING') return false;
      if (statusFilter === 'ERROR' && r.validation?.status !== 'ERROR') return false;
      if (q) {
        return (
          (r.medicineName && r.medicineName.toLowerCase().includes(q)) ||
          (r.itemCode && r.itemCode.toLowerCase().includes(q)) ||
          (r.batchNo && r.batchNo.toLowerCase().includes(q)) ||
          (r.formula && r.formula.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [rows, statusFilter, searchRowQuery]);

  if (!isOpen) return null;

  const handleFileSelected = async (file) => {
    if (!file) return;
    setParseError('');
    setIsParsing(true);
    try {
      const parsed = await parseSpreadsheetFile(file);
      const autoMap = autoMapColumns(parsed.headers);
      const built = buildImportRows(parsed.rawRows, autoMap, medicines);

      setFileMeta({ fileName: parsed.fileName, sheetName: parsed.sheetName });
      setHeaders(parsed.headers);
      setRawRows(parsed.rawRows);
      setColumnMapping(autoMap);
      setRows(built);
      setStatusFilter('ALL');
      setDuplicateAcknowledged(false);
      // Automatically open column mapper if medicineName wasn't matched automatically
      setShowColumnMapper(!autoMap.medicineName);
      setStep('TALLY');
    } catch (err) {
      setParseError(err?.message || 'Unable to read spreadsheet file.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setIsDownloadingTemplate(true);
    try {
      await downloadStockImportTemplate();
    } catch (err) {
      alert(`Failed to generate template: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleRemapColumn = (fieldKey, headerName) => {
    const nextMap = { ...columnMapping, [fieldKey]: headerName };
    setColumnMapping(nextMap);
    const rebuilt = buildImportRows(rawRows, nextMap, medicines);
    setRows(rebuilt);
  };

  const handleRowFieldChange = (rowId, field, value) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        const updated = { ...row, [field]: value };
        const revalidated = revalidateImportRow(updated, medicines);
        // Auto-uncheck if it became invalid; keep user's selection otherwise
        if (revalidated.validation.status === 'ERROR' && updated.selected) {
          revalidated.selected = false;
        }
        return revalidated;
      })
    );
  };

  const handleToggleRowSelected = (rowId) => {
    setRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, selected: !row.selected } : row))
    );
  };

  const handleToggleForceNew = (rowId) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        const updated = { ...row, forceNew: !row.forceNew };
        return revalidateImportRow(updated, medicines);
      })
    );
  };

  const handleSelectAllValid = () => {
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        selected: row.validation.status !== 'ERROR',
      }))
    );
  };

  const handleDeselectAll = () => {
    setRows((prev) => prev.map((row) => ({ ...row, selected: false })));
  };

  const handleAutoFillMissingMrp = () => {
    setRows((prev) =>
      prev.map((row) => {
        if (Number(row.boxMrp) > 0 || Number(row.boxCost) <= 0) return row;
        const suggestedMrp = roundMoney(Number(row.boxCost) * 1.15);
        return revalidateImportRow({ ...row, boxMrp: suggestedMrp }, medicines);
      })
    );
  };

  const applyTaxPreset = (preset) => {
    setTaxPreset(preset);
    if (preset === 'EXEMPT') {
      setSalesTaxRate(0);
      setAdvTaxRate(0);
      setCustomTaxRate(0);
    } else if (preset === 'STANDARD_18_4') {
      setSalesTaxRate(18);
      setAdvTaxRate(4);
      setCustomTaxRate(0);
    }
  };

  const canConfirm =
    isAdmin &&
    tally.selectedCount > 0 &&
    tally.selectedErrorCount === 0 &&
    (!duplicateCheck.isDuplicate || duplicateAcknowledged);

  const handleConfirmImport = () => {
    if (!isAdmin) {
      alert('Only Store Admins can confirm bulk Excel stock imports.');
      return;
    }
    if (!canConfirm) return;

    const selectedRows = rows.filter((r) => r.selected);
    const poNumber = `PO-XLS-${Date.now().toString().slice(-6)}`;

    const finalizedItems = selectedRows.map((r) => {
      const boxes = Math.max(1, Number(r.inwardBoxes) || 1);
      const cost = roundMoney(r.boxCost);
      const mrp = Number(r.boxMrp) > 0 ? roundMoney(r.boxMrp) : cost;
      const grossCost = roundMoney(boxes * cost);

      return {
        itemCode: r.itemCode,
        tradeName: r.medicineName,
        medicineName: r.medicineName,
        genericFormula: r.formula,
        formula: r.formula,
        batchNo: r.batchNo,
        expiryDate: r.validation?.dateInfo?.isoDate || r.expiryDate,
        drugType: r.drugType,
        category: r.category,
        shelfLocation: r.rackLocation,
        rackLocation: r.rackLocation,
        inwardBoxes: boxes,
        quantity: boxes,
        stripsPerBox: r.stripsPerBox,
        tabletsPerStrip: r.tabletsPerStrip,
        manufacturer: r.manufacturer,
        boxCost: cost,
        purchaseCost: cost,
        boxMrp: mrp,
        boxSellingPrice: mrp,
        forceNew: r.forceNew,
        medicineId: !r.forceNew ? r.match?.matchedMedicine?.id || null : null,
        totalCost: grossCost,
        netTotal: grossCost,
      };
    });

    const poRecord = {
      poNumber,
      poReference: poNumber,
      supplierName: linkToPO ? supplierName || 'Direct Excel Stock Import' : 'Direct Excel Stock Import',
      distributorName: linkToPO ? supplierName || 'Direct Excel Stock Import' : 'Direct Excel Stock Import',
      distributor: linkToPO ? supplierName || 'Direct Excel Stock Import' : 'Direct Excel Stock Import',
      invoiceNo: invoiceNo.trim() || poNumber,
      date: inwardDate,
      inwardDate,
      itemLines: finalizedItems
        .slice(0, 8)
        .map((i) => `${i.tradeName} (${i.inwardBoxes} Boxes)`)
        .join(', ') + (finalizedItems.length > 8 ? ` +${finalizedItems.length - 8} more` : ''),
      items: finalizedItems,
      grossCost: tally.grossCost,
      salesTaxRate: tally.salesTaxRate,
      salesTaxAmount: tally.salesTaxAmount,
      totalSalesTax: tally.salesTaxAmount,
      advTaxRate: tally.advTaxRate,
      advTaxAmount: tally.advTaxAmount,
      totalAdvTax: tally.advTaxAmount,
      awhTaxRate: 0,
      totalAwhTax: 0,
      customTaxName: tally.customTaxRate > 0 ? 'Custom Import Tax' : '',
      customTaxRate: tally.customTaxRate,
      totalCustomTax: tally.customTaxAmount,
      totalAmount: tally.grandTotal,
      totalRetailValue: tally.totalRetailValue,
      paymentStatus: 'PAID IN FULL',
      stockStatus: 'Bulk Excel Imported & Shelved',
    };

    const summary = inwardPOStock(poRecord);
    if (linkToPO && typeof createPurchaseOrder === 'function') {
      createPurchaseOrder(poRecord);
    }

    alert(
      `Excel Stock Import Confirmed!\n\n` +
        `• Items Imported: ${summary?.totalItems ?? finalizedItems.length}\n` +
        `• New Products Created: ${summary?.createdCount ?? tally.newItemsCount}\n` +
        `• Existing Products Restocked: ${summary?.restockedCount ?? tally.restockCount}\n` +
        `• Total Boxes Added: ${summary?.totalBoxes ?? tally.totalBoxes}\n` +
        `• Net Invoice Total: Rs. ${tally.grandTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}` +
        (linkToPO ? `\n• PO Logged: ${poNumber}` : '')
    );
    onClose();
  };

  const resetToUpload = () => {
    setStep('UPLOAD');
    setRows([]);
    setRawRows([]);
    setHeaders([]);
    setParseError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 font-sans"
    >
      <div className="relative flex max-h-[95vh] w-[97vw] max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* TOP HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-sky-600 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet size={22} className="shrink-0 text-white" />
            <div>
              <h3 className="m-0 text-base font-extrabold">
                Bulk Excel Stock &amp; Invoice Import
              </h3>
              <p className="m-0 text-[11px] text-white/90">
                Upload distributor invoices (.xlsx, .xls, .csv), tally quantities, prices &amp; expiry dates, and update inventory in one shot
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {step === 'TALLY' && (
              <button
                type="button"
                onClick={resetToUpload}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/40 bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/25"
              >
                <RefreshCw size={12} /> Change File
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadTemplate}
              disabled={isDownloadingTemplate}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-white px-3 py-1.5 text-[11px] font-extrabold text-sky-600 shadow-xs transition-colors hover:bg-sky-50 disabled:opacity-60"
            >
              <Download size={13} /> {isDownloadingTemplate ? 'Generating...' : 'Download Excel Template (.xlsx)'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Excel import modal"
              title="Close modal"
              className="cursor-pointer rounded-full border-0 bg-white/15 p-1.5 text-white transition-colors hover:bg-white/30"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* BODY CONTENT */}
        {!isAdmin ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <ShieldAlert size={40} className="text-red-500" />
            <h4 className="m-0 text-base font-extrabold text-slate-900">Admin Permission Required</h4>
            <p className="m-0 max-w-md text-xs text-slate-500">
              Bulk Excel stock import is restricted to Store Administrators. Please sign in as Admin to import stock spreadsheets.
            </p>
          </div>
        ) : step === 'UPLOAD' ? (
          <div className="overflow-y-auto p-6">
            <div className="mx-auto flex max-w-3xl flex-col gap-5">
              {/* DRAG & DROP FILE PICKER */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const droppedFile = e.dataTransfer?.files?.[0];
                  if (droppedFile) handleFileSelected(droppedFile);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition-all ${
                  isDragging
                    ? 'border-sky-600 bg-sky-50'
                    : 'border-slate-300 bg-slate-50/70 hover:border-sky-500 hover:bg-sky-50/40'
                }`}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
                  <Upload size={28} />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {isParsing ? 'Parsing spreadsheet...' : 'Drop distributor Excel / CSV invoice here or click to browse'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Supports <strong className="text-slate-700">.xlsx</strong>, <strong className="text-slate-700">.xls</strong>, and <strong className="text-slate-700">.csv</strong> files up to 1,000+ rows
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  className="hidden"
                />
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-xs">
                  <FileSpreadsheet size={14} /> Select Spreadsheet File
                </span>
              </div>

              {parseError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* TEMPLATE COLUMN GUIDE */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="m-0 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                    Supported Spreadsheet Columns (Auto-Mapped)
                  </h4>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    Smart Column Detection Enabled
                  </span>
                </div>
                <p className="mb-3 text-[11.5px] text-slate-500">
                  You can use our ready-made <strong>.xlsx template</strong> or upload your distributor&apos;s sheet directly — common headers like <code className="rounded bg-slate-100 px-1 text-slate-700">Product</code>, <code className="rounded bg-slate-100 px-1 text-slate-700">T.P.</code>, <code className="rounded bg-slate-100 px-1 text-slate-700">Qty</code>, <code className="rounded bg-slate-100 px-1 text-slate-700">Exp</code>, and <code className="rounded bg-slate-100 px-1 text-slate-700">MRP</code> are mapped automatically.
                </p>
                <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  {STOCK_IMPORT_FIELDS.slice(0, 12).map((field) => (
                    <div
                      key={field.key}
                      className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                        field.required
                          ? 'border-sky-200 bg-sky-50 text-sky-800'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      {field.label} {field.required && <span className="text-red-500">*</span>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* STEP 2: INTERACTIVE TALLY & VERIFICATION WORKSPACE */
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* INVOICE LINKAGE, TAX PRESETS & PAPER TALLY CHECK */}
            <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="grid grid-cols-1 items-end gap-2.5 md:grid-cols-5">
                <div className="flex flex-col gap-1">
                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-extrabold text-slate-800">
                    <input
                      type="checkbox"
                      checked={linkToPO}
                      onChange={(e) => setLinkToPO(e.target.checked)}
                      className="h-3.5 w-3.5 accent-sky-600"
                    />
                    <Truck size={13} className="text-sky-600" /> Link to Supplier PO
                  </label>
                  <select
                    disabled={!linkToPO}
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-600 disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    {suppliers.length === 0 ? (
                      <option value="">Direct Stock (No Suppliers)</option>
                    ) : (
                      suppliers.map((s, idx) => (
                        <option key={s.id || idx} value={s.name || s.companyName}>
                          {s.name || s.companyName}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Vendor Invoice # (Duplicate Check)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. INV-99402"
                    value={invoiceNo}
                    onChange={(e) => {
                      setInvoiceNo(e.target.value);
                      setDuplicateAcknowledged(false);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-600"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Inward Date
                  </label>
                  <input
                    type="date"
                    value={inwardDate}
                    onChange={(e) => setInwardDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-600"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-slate-600">
                    <Calculator size={12} className="text-sky-600" /> Invoice Tax Preset
                  </label>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => applyTaxPreset('EXEMPT')}
                      className={`flex-1 cursor-pointer rounded-lg border px-2 py-1.5 text-[10.5px] font-bold transition-colors ${
                        taxPreset === 'EXEMPT'
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      0% Exempt
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTaxPreset('STANDARD_18_4')}
                      className={`flex-1 cursor-pointer rounded-lg border px-2 py-1.5 text-[10.5px] font-bold transition-colors ${
                        taxPreset === 'STANDARD_18_4'
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      18% ST + 4% Adv
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaxPreset('CUSTOM')}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[10.5px] font-bold transition-colors ${
                        taxPreset === 'CUSTOM'
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      <FileCheck2 size={12} className="text-sky-600" /> Paper Invoice Total (Rs.)
                    </span>
                    {tally.hasPaperTotal && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                          tally.isTallyBalanced
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {tally.isTallyBalanced
                          ? 'Matched ✓'
                          : `Diff: ${tally.tallyVariance > 0 ? '+' : ''}Rs. ${tally.tallyVariance.toFixed(2)}`}
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder={`Computed: ${tally.grandTotal.toFixed(2)}`}
                    value={paperInvoiceTotal}
                    onChange={(e) => setPaperInvoiceTotal(e.target.value)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none ${
                      tally.hasPaperTotal && tally.isTallyBalanced
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                        : tally.hasPaperTotal && !tally.isTallyBalanced
                        ? 'border-red-400 bg-red-50 text-red-900'
                        : 'border-slate-300 bg-white text-slate-900 focus:border-sky-600'
                    }`}
                  />
                </div>
              </div>

              {/* CUSTOM TAX INPUTS WHEN SELECTED */}
              {taxPreset === 'CUSTOM' && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px]">
                  <span className="font-bold text-sky-800">Custom Tax Rates (%):</span>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    Sales Tax %
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={salesTaxRate}
                      onChange={(e) => setSalesTaxRate(Number(e.target.value) || 0)}
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-bold"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    Advance Tax %
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={advTaxRate}
                      onChange={(e) => setAdvTaxRate(Number(e.target.value) || 0)}
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-bold"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    Other Tax %
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={customTaxRate}
                      onChange={(e) => setCustomTaxRate(Number(e.target.value) || 0)}
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-bold"
                    />
                  </label>
                </div>
              )}

              {/* DUPLICATE INVOICE GUARD BANNER */}
              {duplicateCheck.isDuplicate && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs text-red-800">
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldAlert size={16} className="shrink-0 text-red-600" />
                    <span>
                      Duplicate Warning: Invoice #&quot;{invoiceNo}&quot; already exists under PO{' '}
                      <strong>{duplicateCheck.existingPO?.poNumber}</strong> ({duplicateCheck.existingPO?.inwardDate || duplicateCheck.existingPO?.date}).
                    </span>
                  </div>
                  <label className="flex cursor-pointer items-center gap-1.5 font-extrabold text-red-900">
                    <input
                      type="checkbox"
                      checked={duplicateAcknowledged}
                      onChange={(e) => setDuplicateAcknowledged(e.target.checked)}
                      className="h-3.5 w-3.5 accent-red-600"
                    />
                    I verify this is not a duplicate — allow import
                  </label>
                </div>
              )}

              {/* COLLAPSIBLE COLUMN MAPPER TOGGLE & QUICK FILTER BAR */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-lg bg-slate-200/70 px-2 py-1 text-[10.5px] font-bold text-slate-700">
                    {fileMeta.fileName} ({fileMeta.sheetName})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowColumnMapper((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <SlidersHorizontal size={12} className="text-sky-600" />
                    Column Mapping ({mappedFieldCount}/{STOCK_IMPORT_FIELDS.length})
                    {showColumnMapper ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  </button>

                  {STATUS_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold transition-colors ${
                        statusFilter === f.id
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {f.label} ({filterCounts[f.id]})
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="Filter imported items..."
                    value={searchRowQuery}
                    onChange={(e) => setSearchRowQuery(e.target.value)}
                    className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] outline-none focus:border-sky-600"
                  />
                  <button
                    type="button"
                    onClick={handleAutoFillMissingMrp}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10.5px] font-bold text-amber-800 hover:bg-amber-100"
                    title="Auto-calculate +15% Retail MRP for rows missing MRP"
                  >
                    <Sparkles size={11} /> Auto-Fill MRP (+15%)
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAllValid}
                    className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Select All Valid
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[10.5px] font-bold text-slate-600 hover:bg-slate-100"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {/* COLLAPSIBLE COLUMN MAPPING OVERRIDES */}
              {showColumnMapper && (
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-sky-200 bg-white p-3 sm:grid-cols-4 lg:grid-cols-7">
                  {STOCK_IMPORT_FIELDS.map((field) => (
                    <div key={field.key}>
                      <label className="mb-0.5 block text-[10px] font-bold text-slate-600">
                        {field.label} {field.required && <span className="text-red-500">*</span>}
                      </label>
                      <select
                        value={columnMapping[field.key] || ''}
                        onChange={(e) => handleRemapColumn(field.key, e.target.value)}
                        className={`w-full rounded border px-1.5 py-1 text-[11px] outline-none ${
                          field.required && !columnMapping[field.key]
                            ? 'border-red-400 bg-red-50 font-bold text-red-700'
                            : 'border-slate-300 bg-white text-slate-800'
                        }`}
                      >
                        <option value="">-- Ignore --</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SCROLLABLE INLINE-EDITABLE TALLY TABLE */}
            <div className="min-h-0 flex-1 overflow-auto bg-white px-5 py-3">
              <div className="w-full overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="sticky top-0 z-10 bg-slate-100">
                    <tr>
                      <th className="border-b border-slate-200 px-2.5 py-2.5 text-center font-bold uppercase text-slate-600">Use</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 font-bold uppercase text-slate-600">#</th>
                      <th className="border-b border-slate-200 px-2.5 py-2.5 font-bold uppercase text-slate-600">Action</th>
                      <th className="border-b border-slate-200 px-2.5 py-2.5 font-bold uppercase text-slate-600">Tally Status</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 font-bold uppercase text-slate-600">Code</th>
                      <th className="border-b border-slate-200 px-2.5 py-2.5 font-bold uppercase text-slate-600">Medicine Name &amp; Formula *</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 font-bold uppercase text-slate-600">Batch #</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 font-bold uppercase text-slate-600">Expiry *</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 font-bold uppercase text-slate-600">Drug Type</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 font-bold uppercase text-slate-600">Shelf</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 text-right font-bold uppercase text-slate-600">Qty *</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 text-right font-bold uppercase text-slate-600">Cost (Rs.) *</th>
                      <th className="border-b border-slate-200 px-2 py-2.5 text-right font-bold uppercase text-slate-600">Retail MRP</th>
                      <th className="border-b border-slate-200 px-2.5 py-2.5 text-right font-bold uppercase text-slate-600">Line Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.length === 0 ? (
                      <tr>
                        <td colSpan={14} className="px-4 py-10 text-center text-xs text-slate-500">
                          No rows match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      visibleRows.map((r) => {
                        const isErr = r.validation.status === 'ERROR';
                        const isWarn = r.validation.status === 'WARNING';
                        const isExisting = r.match?.matchType === 'EXISTING';
                        const lineCost = roundMoney((Number(r.inwardBoxes) || 0) * (Number(r.boxCost) || 0));

                        return (
                          <tr
                            key={r.rowId}
                            className={`border-b border-slate-200 align-top transition-colors ${
                              !r.selected
                                ? 'bg-slate-50/70 opacity-60'
                                : isErr
                                ? 'bg-red-50/60'
                                : isWarn
                                ? 'bg-amber-50/40'
                                : 'bg-white hover:bg-sky-50/30'
                            }`}
                          >
                            <td className="px-2.5 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(r.selected)}
                                onChange={() => handleToggleRowSelected(r.rowId)}
                                title={r.selected ? 'Included in import' : 'Skipped from import'}
                                className="mt-1 h-3.5 w-3.5 cursor-pointer accent-sky-600"
                              />
                            </td>
                            <td className="px-2 py-2.5 font-mono text-[10.5px] font-bold text-slate-500">
                              {r.rowIndex}
                            </td>
                            <td className="px-2.5 py-2">
                              <div className="flex flex-col items-start gap-1">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase ${
                                    isExisting
                                      ? 'bg-sky-100 text-sky-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {isExisting ? 'Restock' : 'New Item'}
                                </span>
                                {(isExisting || r.forceNew) && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleForceNew(r.rowId)}
                                    className="cursor-pointer border-0 bg-transparent p-0 text-[9.5px] font-semibold text-slate-500 underline hover:text-sky-600"
                                    title="Switch between updating existing catalog product or creating separate item"
                                  >
                                    {r.forceNew ? 'Allow Match' : 'Force New'}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="max-w-[175px] px-2.5 py-2">
                              {isErr ? (
                                <div className="flex flex-col gap-0.5 text-[10px] font-bold text-red-700">
                                  <span className="inline-flex items-center gap-1">
                                    <AlertCircle size={11} className="shrink-0" /> Error
                                  </span>
                                  <span className="font-normal leading-tight">
                                    {r.validation.errors.join('; ')}
                                  </span>
                                </div>
                              ) : isWarn ? (
                                <div className="flex flex-col gap-0.5 text-[10px] font-bold text-amber-700">
                                  <span className="inline-flex items-center gap-1">
                                    <AlertTriangle size={11} className="shrink-0" /> Warning
                                  </span>
                                  <span className="font-normal leading-tight">
                                    {r.validation.warnings.join('; ')}
                                  </span>
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  <CheckCircle2 size={11} /> Valid
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                value={r.itemCode}
                                placeholder="Auto"
                                onChange={(e) => handleRowFieldChange(r.rowId, 'itemCode', e.target.value)}
                                className="w-16 rounded border border-slate-300 bg-white px-1.5 py-1 font-mono text-[11px] font-bold text-slate-900 outline-none focus:border-sky-600"
                              />
                            </td>
                            <td className="min-w-[180px] px-2.5 py-2">
                              <input
                                type="text"
                                value={r.medicineName}
                                placeholder="Medicine name *"
                                onChange={(e) => handleRowFieldChange(r.rowId, 'medicineName', e.target.value)}
                                className={`w-full rounded border px-1.5 py-1 text-[11px] font-bold text-slate-900 outline-none focus:border-sky-600 ${
                                  !r.medicineName ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                                }`}
                              />
                              <input
                                type="text"
                                value={r.formula}
                                placeholder="Formula / Generic"
                                onChange={(e) => handleRowFieldChange(r.rowId, 'formula', e.target.value)}
                                className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600 outline-none focus:border-sky-600 focus:bg-white"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                value={r.batchNo}
                                placeholder="Auto Lot"
                                onChange={(e) => handleRowFieldChange(r.rowId, 'batchNo', e.target.value)}
                                className="w-24 rounded border border-slate-300 bg-white px-1.5 py-1 font-mono text-[10.5px] font-semibold text-slate-900 outline-none focus:border-sky-600"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                value={r.expiryDate}
                                placeholder="YYYY-MM-DD"
                                onChange={(e) => handleRowFieldChange(r.rowId, 'expiryDate', e.target.value)}
                                className={`w-24 rounded border px-1.5 py-1 font-mono text-[10.5px] outline-none focus:border-sky-600 ${
                                  !r.validation.dateInfo.isValid || r.validation.dateInfo.isExpired
                                    ? 'border-red-400 bg-red-50 font-bold text-red-700'
                                    : r.validation.dateInfo.isNearExpiry
                                    ? 'border-amber-400 bg-amber-50 font-bold text-amber-800'
                                    : 'border-slate-300 bg-white text-slate-900'
                                }`}
                              />
                            </td>
                            <td className="px-2 py-2">
                              <select
                                value={r.drugType}
                                onChange={(e) => handleRowFieldChange(r.rowId, 'drugType', e.target.value)}
                                className="rounded border border-slate-300 bg-white px-1.5 py-1 text-[10.5px] font-semibold text-slate-800 outline-none focus:border-sky-600"
                              >
                                <option value="OTC">OTC</option>
                                <option value="Schedule H Rx">Schedule H Rx</option>
                                <option value="Narcotic">Narcotic</option>
                              </select>
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                value={r.rackLocation}
                                placeholder="e.g. A-1"
                                onChange={(e) => handleRowFieldChange(r.rowId, 'rackLocation', e.target.value)}
                                className="w-20 rounded border border-slate-300 bg-white px-1.5 py-1 text-[10.5px] text-slate-800 outline-none focus:border-sky-600"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={r.inwardBoxes}
                                onChange={(e) =>
                                  handleRowFieldChange(r.rowId, 'inwardBoxes', Number(e.target.value) || 0)
                                }
                                className={`w-16 rounded border px-1.5 py-1 text-right text-[11px] font-bold outline-none focus:border-sky-600 ${
                                  Number(r.inwardBoxes) <= 0 ? 'border-red-400 bg-red-50 text-red-700' : 'border-slate-300 bg-white text-slate-900'
                                }`}
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={r.boxCost}
                                onChange={(e) =>
                                  handleRowFieldChange(r.rowId, 'boxCost', Number(e.target.value) || 0)
                                }
                                className={`w-20 rounded border px-1.5 py-1 text-right text-[11px] font-bold outline-none focus:border-sky-600 ${
                                  Number(r.boxCost) <= 0 ? 'border-red-400 bg-red-50 text-red-700' : 'border-slate-300 bg-white text-slate-900'
                                }`}
                              />
                              {isExisting && Math.abs(r.match?.costDiff || 0) >= 0.01 && (
                                <div
                                  className={`mt-0.5 text-[9.5px] font-bold ${
                                    r.match.costDiff > 0 ? 'text-red-600' : 'text-emerald-700'
                                  }`}
                                >
                                  {r.match.oldCost.toFixed(0)} → {Number(r.boxCost).toFixed(0)}
                                </div>
                              )}
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={r.boxMrp}
                                onChange={(e) =>
                                  handleRowFieldChange(r.rowId, 'boxMrp', Number(e.target.value) || 0)
                                }
                                className="w-20 rounded border border-slate-300 bg-white px-1.5 py-1 text-right text-[11px] font-bold text-slate-900 outline-none focus:border-sky-600"
                              />
                              {isExisting && Number(r.boxMrp) > 0 && Math.abs(r.match?.mrpDiff || 0) >= 0.01 && (
                                <div className="mt-0.5 text-[9.5px] font-bold text-sky-700">
                                  {r.match.oldMrp.toFixed(0)} → {Number(r.boxMrp).toFixed(0)}
                                </div>
                              )}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono text-[11px] font-extrabold text-slate-900">
                              Rs. {lineCost.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* STICKY FOOTER TALLY BAR */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-500">Selected</span>
                  <div className="font-extrabold text-slate-900">
                    {tally.selectedCount} / {tally.totalRows} Items
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-500">Breakdown</span>
                  <div className="font-bold text-slate-800">
                    <span className="text-sky-600">{tally.restockCount} Restock</span> •{' '}
                    <span className="text-emerald-700">{tally.newItemsCount} New</span> •{' '}
                    {tally.totalBoxes} Boxes
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-500">Gross Cost</span>
                  <div className="font-extrabold text-slate-900">
                    Rs. {tally.grossCost.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                {(tally.salesTaxAmount > 0 || tally.advTaxAmount > 0 || tally.customTaxAmount > 0) && (
                  <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500">Taxes</span>
                    <div className="font-bold text-slate-800">
                      Rs. {safeSub(tally.grandTotal, tally.grossCost).toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                )}
                <div className="rounded-xl bg-sky-600 px-3.5 py-1.5 text-white">
                  <span className="text-[9.5px] font-bold uppercase opacity-90">Grand Total</span>
                  <div className="text-sm font-black">
                    Rs. {tally.grandTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-emerald-800">
                  <span className="text-[10px] font-bold uppercase">Est. Margin</span>
                  <div className="font-extrabold">{tally.estMarginPercent.toFixed(1)}%</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {tally.selectedErrorCount > 0 && (
                  <span className="text-[11px] font-bold text-red-600">
                    Fix or uncheck {tally.selectedErrorCount} error row(s) to proceed
                  </span>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canConfirm}
                  onClick={handleConfirmImport}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-0 bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <CheckCircle2 size={15} /> Confirm &amp; Update Stock ({tally.selectedCount} Items)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExcelStockImportModal;
