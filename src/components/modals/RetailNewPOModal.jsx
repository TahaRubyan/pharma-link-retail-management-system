import React, { useState, useMemo } from 'react';
import { X, Package, Plus, Trash2, CheckCircle, Truck, Calculator, Layers, Thermometer, UserPlus, FileText, FileSpreadsheet } from 'lucide-react';
import { useSupplier } from '../../context/SupplierContext';
import { useInventory } from '../../context/InventoryContext';
import { useAuth } from '../../context/AuthContext';

export const RetailNewPOModal = ({ isOpen, onClose, onOpenExcelImport }) => {
  const { currentShop, isAdmin } = useAuth();
  const { suppliers = [], createPurchaseOrder, addSupplier } = useSupplier();
  const { medicines = [], inwardPOStock } = useInventory();

  const [distributor, setDistributor] = useState(suppliers[0]?.name || suppliers[0]?.companyName || '');
  const [poNumber, setPoNumber] = useState(`PO-RET-${Date.now().toString().slice(-5)}`);
  const [inwardDate, setInwardDate] = useState(new Date().toISOString().split('T')[0]);
  const [invoiceNo, setInvoiceNo] = useState('');

  // Quick Add Distributor Modal/State
  const [isAddDistributorOpen, setIsAddDistributorOpen] = useState(false);
  const [newDistName, setNewDistName] = useState('');
  const [newDistCity, setNewDistCity] = useState('');
  const [newDistPhone, setNewDistPhone] = useState('');
  const [newDistNtn, setNewDistNtn] = useState('');

  // Default Tax Settings & Dynamic Tax Engine
  const activeTenantId = currentShop?.tenantId || currentShop?.shopId || 'TEN-TESTING-SHOP';
  const isSalesTaxEnabled = useMemo(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${activeTenantId}_tax_settings`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.enableSalesTax18 !== undefined) return Boolean(parsed.enableSalesTax18);
      }
    } catch (e) {}
    return currentShop?.taxSettings?.enableSalesTax18 !== false;
  }, [activeTenantId, currentShop?.taxSettings]);

  const initialSt = isSalesTaxEnabled ? 18 : 0;
  const [defaultStRate, setDefaultStRate] = useState(initialSt);
  const [defaultAdvRate, setDefaultAdvRate] = useState(4);
  const [defaultAwhRate, setDefaultAwhRate] = useState(0);
  const [customTaxName, setCustomTaxName] = useState('');
  const [customTaxRate, setCustomTaxRate] = useState(0);

  // Retail Items State (Clean Slate)
  const [items, setItems] = useState([
    {
      itemCode: '',
      tradeName: '',
      genericFormula: '',
      batchNo: '',
      expiryDate: '',
      inwardBoxes: '',
      stripsPerBox: '',
      tabletsPerStrip: 10,
      boxCost: '',
      boxMrp: '',
      salesTaxRate: initialSt,
      advTaxRate: 4,
      awhTaxRate: 0,
      customTaxRate: 0,
      shelfLocation: '',
    },
  ]);

  if (!isOpen) return null;

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        itemCode: '',
        tradeName: '',
        genericFormula: '',
        batchNo: '',
        expiryDate: '',
        inwardBoxes: '',
        stripsPerBox: '',
        tabletsPerStrip: 10,
        boxCost: '',
        boxMrp: '',
        salesTaxRate: defaultStRate,
        advTaxRate: defaultAdvRate,
        awhTaxRate: defaultAwhRate,
        customTaxRate: customTaxRate,
        shelfLocation: '',
      },
    ]);
  };

  const applyTaxPreset = (st, adv, awh, cName = '', cRate = 0) => {
    setDefaultStRate(st);
    setDefaultAdvRate(adv);
    setDefaultAwhRate(awh);
    setCustomTaxName(cName);
    setCustomTaxRate(cRate);

    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        salesTaxRate: st,
        advTaxRate: adv,
        awhTaxRate: awh,
        customTaxRate: cRate,
      }))
    );
  };

  const handleItemChange = (idx, field, val) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i === idx) {
          return { ...item, [field]: val };
        }
        return item;
      })
    );
  };

  const handleRemoveItem = (idx) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  // Quick Add New Distributor
  const handleSaveNewDistributor = (e) => {
    e.preventDefault();
    if (!newDistName.trim()) {
      alert('Distributor Name is required.');
      return;
    }
    const created = addSupplier({
      companyName: newDistName.trim(),
      name: newDistName.trim(),
      city: newDistCity.trim(),
      phone: newDistPhone.trim(),
      gstin: newDistNtn.trim() || 'PK-998877-1',
    });
    setDistributor(created.companyName || created.name);
    setNewDistName('');
    setNewDistPhone('');
    setNewDistNtn('');
    setIsAddDistributorOpen(false);
    alert(`Distributor "${created.companyName || created.name}" added successfully!`);
  };

  // Line & Dynamic Total Calculations
  const calculatedItems = items.map((item) => {
    const boxes = Number(item.inwardBoxes) || 0;
    const cost = Number(item.boxCost) || 0;
    const mrp = Number(item.boxMrp) || 0;
    const grossCost = boxes * cost;

    const stRate = item.salesTaxRate !== undefined ? Number(item.salesTaxRate) : defaultStRate;
    const stAmount = grossCost * (stRate / 100);

    const advRate = item.advTaxRate !== undefined ? Number(item.advTaxRate) : defaultAdvRate;
    const advAmount = grossCost * (advRate / 100);

    const awhRate = item.awhTaxRate !== undefined ? Number(item.awhTaxRate) : defaultAwhRate;
    const awhAmount = grossCost * (awhRate / 100);

    const cRate = item.customTaxRate !== undefined ? Number(item.customTaxRate) : customTaxRate;
    const customAmount = grossCost * (cRate / 100);

    const lineNetTotal = grossCost + stAmount + advAmount + awhAmount + customAmount;
    const totalRetailValue = boxes * mrp;

    return {
      ...item,
      grossCost,
      stRate,
      stAmount,
      advRate,
      advAmount,
      awhRate,
      awhAmount,
      customRate: cRate,
      customAmount,
      lineNetTotal,
      totalRetailValue,
    };
  });

  const totalGrossPurchase = calculatedItems.reduce((sum, i) => sum + i.grossCost, 0);
  const totalSalesTax = calculatedItems.reduce((sum, i) => sum + i.stAmount, 0);
  const totalAdvTax = calculatedItems.reduce((sum, i) => sum + i.advAmount, 0);
  const totalAwhTax = calculatedItems.reduce((sum, i) => sum + i.awhAmount, 0);
  const totalCustomTax = calculatedItems.reduce((sum, i) => sum + i.customAmount, 0);
  const grandTotalPO = calculatedItems.reduce((sum, i) => sum + i.lineNetTotal, 0);
  const totalRetailValue = calculatedItems.reduce((sum, i) => sum + i.totalRetailValue, 0);
  const estMargin = totalRetailValue > 0 ? (((totalRetailValue - totalGrossPurchase) / totalRetailValue) * 100).toFixed(1) : 0;

  const handleSubmit = (e) => {
    e.preventDefault();

    // Format items with auto-batch if blank and clean MM-YYYY expiry
    const finalizedItems = calculatedItems.map((item, idx) => {
      let formattedExp = item.expiryDate || '12-2028';
      if (formattedExp.includes('-')) {
        const parts = formattedExp.split('-');
        if (parts[0].length === 4) {
          formattedExp = `${parts[1]}/${parts[0]}`; // YYYY-MM -> MM/YYYY
        } else {
          formattedExp = `${parts[0]}/${parts[1]}`;
        }
      }

      const cleanBatch = item.batchNo && item.batchNo.trim()
        ? item.batchNo.trim()
        : `B26-LOT-${Math.floor(100 + Math.random() * 900)}`;

      return {
        ...item,
        itemCode: item.itemCode?.trim() || '',
        batchNo: cleanBatch,
        expiryDate: formattedExp,
        totalCost: item.grossCost,
        netTotal: item.lineNetTotal,
      };
    });

    const poRecord = {
      poNumber,
      poReference: poNumber,
      supplierName: distributor,
      distributor,
      invoiceNo,
      date: inwardDate,
      itemLines: finalizedItems.map((i) => `${i.tradeName || 'Medicine'} (${i.inwardBoxes} Boxes)`).join(', '),
      items: finalizedItems,
      grossCost: totalGrossPurchase,
      salesTaxRate: defaultStRate,
      totalSalesTax,
      advTaxRate: defaultAdvRate,
      totalAdvTax,
      awhTaxRate: defaultAwhRate,
      totalAwhTax,
      customTaxName: customTaxName.trim(),
      customTaxRate,
      totalCustomTax,
      totalAmount: grandTotalPO,
      totalRetailValue,
      paymentStatus: 'PAID IN FULL',
      stockStatus: 'Stock Received & Shelved',
    };

    createPurchaseOrder(poRecord);
    if (typeof inwardPOStock === 'function') {
      inwardPOStock(poRecord);
    }

    alert(`Retail Purchase Order ${poNumber} inwarded successfully! Inventory restocked, shelf stock prices synchronized, and custom taxes logged.`);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4 font-sans"
    >
      <div className="card relative max-h-[94vh] w-[96vw] max-w-[1360px] overflow-y-auto rounded-[20px] border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 cursor-pointer rounded-full bg-slate-50 p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={20} />
        </button>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2.5 pr-9">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-sky-600">
              <Truck size={20} className="text-sky-600" /> Retail Pharmacy Purchase Order &amp; Shelf Stock Inward
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Inward stock from pharmaceutical distributors with flexible Sales Tax, Adv Tax, AWH Tax, Custom Taxes, client item codes, and optional shelf rack
            </p>
          </div>
          {isAdmin && typeof onOpenExcelImport === 'function' && (
            <button
              type="button"
              onClick={() =>
                onOpenExcelImport({
                  supplier: distributor,
                  invoiceNo,
                  date: inwardDate,
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-700 shadow-2xs transition-colors hover:bg-emerald-100"
            >
              <FileSpreadsheet size={14} /> Import 50+ Items via Excel
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* HEADER ROW WITH DISTRIBUTOR SELECTION & QUICK-ADD */}
          <div className="grid grid-cols-1 items-end gap-3 rounded-[14px] border border-slate-200 bg-slate-50 px-4 py-3.5 md:grid-cols-[2fr_1.2fr_1fr_1fr]">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-600">Pharma Distributor / Vendor *:</label>
                <button
                  type="button"
                  onClick={() => setIsAddDistributorOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-extrabold text-sky-600 hover:text-sky-700"
                >
                  <UserPlus size={12} /> + Add New Distributor
                </button>
              </div>
              <select
                value={distributor}
                onChange={(e) => setDistributor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
              >
                {suppliers.length === 0 ? (
                  <option value="">-- No Suppliers Yet (Click "+ Add New" above) --</option>
                ) : (
                  suppliers.map((s, idx) => (
                    <option key={idx} value={s.name || s.companyName}>
                      {s.name || s.companyName} {s.city ? `(${s.city})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">PO Tracking #:</label>
              <input
                type="text"
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Vendor Invoice #:</label>
              <input
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                placeholder="e.g. INV-9901"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[12.5px] text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Inward Date:</label>
              <input
                type="date"
                value={inwardDate}
                onChange={(e) => setInwardDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[12.5px] text-slate-900 outline-none focus:border-sky-600"
                required
              />
            </div>
          </div>

          {/* DYNAMIC TAX CONFIGURATOR PANEL */}
          <div className="flex flex-col gap-2 rounded-[14px] border border-sky-200 bg-sky-50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-700">
                <Calculator size={15} className="text-sky-600" /> Dynamic PO Tax Regime Configurator
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => applyTaxPreset(18, 4, 0, '', 0)}
                  className={`cursor-pointer rounded-md border border-sky-600 px-2.5 py-1 text-[10.5px] font-bold transition-colors ${
                    defaultStRate === 18 && defaultAdvRate === 4
                      ? 'bg-sky-600 text-white'
                      : 'bg-white text-sky-600 hover:bg-sky-50'
                  }`}
                >
                  Standard 18% ST + 4% Adv
                </button>
                <button
                  type="button"
                  onClick={() => applyTaxPreset(0, 0, 2, '', 0)}
                  className={`cursor-pointer rounded-md border border-sky-600 px-2.5 py-1 text-[10.5px] font-bold transition-colors ${
                    defaultStRate === 0 && defaultAwhRate === 2
                      ? 'bg-sky-600 text-white'
                      : 'bg-white text-sky-600 hover:bg-sky-50'
                  }`}
                >
                  AWH Only (2% AWH, 0% ST)
                </button>
                <button
                  type="button"
                  onClick={() => applyTaxPreset(0, 0, 0, '', 0)}
                  className={`cursor-pointer rounded-md border border-slate-500 px-2.5 py-1 text-[10.5px] font-bold transition-colors ${
                    defaultStRate === 0 && defaultAdvRate === 0 && defaultAwhRate === 0
                      ? 'bg-slate-500 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Tax Exempt (0% All)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
              <div>
                <label className="mb-0.5 block text-[10.5px] font-bold text-sky-700">Sales Tax Rate (%):</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={defaultStRate}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setDefaultStRate(val);
                    setItems((prev) => prev.map((it) => ({ ...it, salesTaxRate: val })));
                  }}
                  className="w-full rounded-md border border-blue-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                />
              </div>

              <div>
                <label className="mb-0.5 block text-[10.5px] font-bold text-sky-700">Advance / WHT Rate (%):</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={defaultAdvRate}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setDefaultAdvRate(val);
                    setItems((prev) => prev.map((it) => ({ ...it, advTaxRate: val })));
                  }}
                  className="w-full rounded-md border border-blue-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                />
              </div>

              <div>
                <label className="mb-0.5 block text-[10.5px] font-bold text-sky-700">AWH Tax Rate (%):</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={defaultAwhRate}
                  placeholder="e.g. 0.5, 2"
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setDefaultAwhRate(val);
                    setItems((prev) => prev.map((it) => ({ ...it, awhTaxRate: val })));
                  }}
                  className="w-full rounded-md border border-blue-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
                />
              </div>

              <div>
                <label className="mb-0.5 block text-[10.5px] font-bold text-sky-700">Custom / Other Tax (Name &amp; %):</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="e.g. PRA / SRB"
                    value={customTaxName}
                    onChange={(e) => setCustomTaxName(e.target.value)}
                    className="flex-[2] rounded-md border border-blue-300 bg-white px-2 py-1.5 text-[11px] text-slate-900 outline-none focus:border-sky-600"
                  />
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    placeholder="%"
                    value={customTaxRate}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setCustomTaxRate(val);
                      setItems((prev) => prev.map((it) => ({ ...it, customTaxRate: val })));
                    }}
                    className="flex-1 rounded-md border border-blue-300 bg-white px-1.5 py-1.5 text-center text-[11px] font-bold text-slate-900 outline-none focus:border-sky-600"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* LINE ITEMS TABLE (EXPANDED HIGH-VISIBILITY INPUT BOXES) */}
          <div className="overflow-hidden rounded-[14px] border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-300 bg-slate-100 px-4 py-3">
              <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-900">
                <Package size={17} className="text-sky-600" /> Inward Medicine Line Items ({items.length})
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="btn btn-primary inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-bold hover:bg-sky-700"
              >
                <Plus size={14} /> + Add Medicine Item
              </button>
            </div>

            <div className="table-container max-h-[420px] overflow-y-auto rounded-none border-0">
              <table className="table w-full text-xs">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="w-7">#</th>
                    <th className="min-w-[95px]">Item Code (Opt)</th>
                    <th className="min-w-[175px]">Medicine Name *</th>
                    <th className="min-w-[135px]">Formula (Opt)</th>
                    <th className="min-w-[105px]">Batch # (Opt)</th>
                    <th className="min-w-[110px]">Expiry (MM-YYYY) *</th>
                    <th className="w-[65px] text-center">Boxes</th>
                    <th className="w-[65px] text-center">Strips/Box</th>
                    <th className="w-[85px] text-right">Cost/Box</th>
                    <th className="w-[90px] text-right">Retail MRP</th>
                    <th className="min-w-[130px] text-right">Taxes Applied</th>
                    <th className="w-[95px] text-right">Net Total</th>
                    <th className="min-w-[105px]">Shelf Rack (Opt)</th>
                    <th className="w-[35px] text-center">Del</th>
                  </tr>
                </thead>
                <tbody>
                  {calculatedItems.map((item, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-neutral-50'}>
                      <td className="font-mono text-xs font-bold">{idx + 1}</td>
                      <td>
                        <input
                          type="text"
                          placeholder="e.g. 1001"
                          value={item.itemCode || ''}
                          onChange={(e) => handleItemChange(idx, 'itemCode', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-2 font-mono text-xs font-bold text-sky-700 outline-none focus:border-sky-600"
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          placeholder="Trade Name e.g. Panadol"
                          value={item.tradeName}
                          onChange={(e) => handleItemChange(idx, 'tradeName', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
                          required
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          placeholder="Optional Formula"
                          value={item.genericFormula}
                          onChange={(e) => handleItemChange(idx, 'genericFormula', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 outline-none focus:border-sky-600"
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          placeholder="Auto Batch"
                          value={item.batchNo}
                          onChange={(e) => handleItemChange(idx, 'batchNo', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 font-mono text-xs text-slate-900 outline-none focus:border-sky-600"
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          placeholder="MM-YYYY e.g. 10-2028"
                          value={item.expiryDate}
                          onChange={(e) => handleItemChange(idx, 'expiryDate', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-[12.5px] font-bold text-green-600 outline-none focus:border-sky-600"
                          required
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          placeholder="e.g. 5"
                          value={item.inwardBoxes}
                          onChange={(e) => handleItemChange(idx, 'inwardBoxes', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-1.5 py-2 text-center text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
                          required
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          placeholder="e.g. 20"
                          value={item.stripsPerBox}
                          onChange={(e) => handleItemChange(idx, 'stripsPerBox', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-1.5 py-2 text-center text-[12.5px] text-slate-900 outline-none focus:border-sky-600"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 480"
                          value={item.boxCost}
                          onChange={(e) => handleItemChange(idx, 'boxCost', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-right text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-600"
                          required
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 600"
                          value={item.boxMrp}
                          onChange={(e) => handleItemChange(idx, 'boxMrp', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-right text-[12.5px] font-extrabold text-sky-600 outline-none focus:border-sky-600"
                          required
                        />
                      </td>
                      <td className="text-right">
                        <div className="flex flex-col items-end gap-0.5 text-[11px]">
                          {item.stAmount > 0 && (
                            <span className="font-bold text-sky-600">ST ({item.stRate}%): Rs. {item.stAmount.toFixed(1)}</span>
                          )}
                          {item.advAmount > 0 && (
                            <span className="font-bold text-green-600">Adv ({item.advRate}%): Rs. {item.advAmount.toFixed(1)}</span>
                          )}
                          {item.awhAmount > 0 && (
                            <span className="font-bold text-amber-600">AWH ({item.awhRate}%): Rs. {item.awhAmount.toFixed(1)}</span>
                          )}
                          {item.customAmount > 0 && (
                            <span className="font-bold text-purple-600">{customTaxName || 'Tax'} ({item.customRate}%): Rs. {item.customAmount.toFixed(1)}</span>
                          )}
                          {item.stAmount === 0 && item.advAmount === 0 && item.awhAmount === 0 && item.customAmount === 0 && (
                            <span className="italic text-slate-400">0% (Exempt)</span>
                          )}
                        </div>
                      </td>
                      <td className="text-right text-[13px] font-black text-slate-900">
                        Rs. {item.lineNetTotal.toFixed(2)}
                      </td>
                      <td>
                        <input
                          type="text"
                          placeholder="Optional"
                          value={item.shelfLocation}
                          onChange={(e) => handleItemChange(idx, 'shelfLocation', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-[11.5px] text-slate-900 outline-none focus:border-sky-600"
                        />
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          aria-label="Remove item"
                          className="cursor-pointer p-1 text-red-500 transition-colors hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                          disabled={items.length <= 1}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* DYNAMIC SUMMARY BOTTOM BAR */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3 rounded-[14px] border border-slate-300 bg-slate-50 p-4 text-center">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">Gross Purchase Cost</div>
              <div className="mt-0.5 text-base font-black text-slate-900">
                Rs. {totalGrossPurchase.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </div>
            </div>

            {totalSalesTax > 0 && (
              <div>
                <div className="text-[10px] font-extrabold uppercase text-sky-600">+ Sales Tax ({defaultStRate}%)</div>
                <div className="mt-0.5 text-base font-black text-sky-600">
                  Rs. {totalSalesTax.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </div>
              </div>
            )}

            {totalAdvTax > 0 && (
              <div>
                <div className="text-[10px] font-extrabold uppercase text-green-600">+ Adv Tax ({defaultAdvRate}%)</div>
                <div className="mt-0.5 text-base font-black text-green-600">
                  Rs. {totalAdvTax.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </div>
              </div>
            )}

            {totalAwhTax > 0 && (
              <div>
                <div className="text-[10px] font-extrabold uppercase text-amber-600">+ AWH Tax ({defaultAwhRate}%)</div>
                <div className="mt-0.5 text-base font-black text-amber-600">
                  Rs. {totalAwhTax.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </div>
              </div>
            )}

            {totalCustomTax > 0 && (
              <div>
                <div className="text-[10px] font-extrabold uppercase text-purple-600">+ {customTaxName || 'Custom'} ({customTaxRate}%)</div>
                <div className="mt-0.5 text-base font-black text-purple-600">
                  Rs. {totalCustomTax.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </div>
              </div>
            )}

            <div>
              <div className="text-[10px] font-extrabold uppercase text-emerald-800">Grand Net Invoice Total</div>
              <div className="mt-0.5 text-lg font-black text-emerald-600">
                Rs. {grandTotalPO.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">Est Retail Margin</div>
              <div className="mt-0.5 text-base font-black text-sky-600">
                {estMargin}% Profit
              </div>
            </div>
          </div>

          {/* ACTION BUTTONS */}
          <div className="mt-1 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-outline rounded-[10px] px-5 py-2.5 text-xs font-bold"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn btn-primary inline-flex items-center gap-1.5 rounded-[10px] bg-sky-600 px-7 py-2.5 text-[12.5px] font-extrabold hover:bg-sky-700"
            >
              <CheckCircle size={16} /> Confirm PO &amp; Inward Shelf Stock
            </button>
          </div>
        </form>

        {/* QUICK ADD NEW DISTRIBUTOR SUB-MODAL */}
        {isAddDistributorOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="modal-overlay fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4"
          >
            <div className="card w-full max-w-[440px] rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-1.5">
                  <Truck size={18} className="text-sky-600" />
                  <h4 className="m-0 text-sm font-extrabold text-slate-900">Register New Pharma Distributor</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddDistributorOpen(false)}
                  aria-label="Close distributor dialog"
                  className="cursor-pointer rounded-full p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveNewDistributor} className="flex flex-col gap-3">
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-700">Company / Distributor Name *:</label>
                  <input
                    type="text"
                    placeholder="e.g. Ferozsons Labs / Searle Pakistan"
                    value={newDistName}
                    onChange={(e) => setNewDistName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 outline-none focus:border-sky-600"
                    required
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[11px] font-bold text-slate-700">Operating City *:</label>
                    <input
                      type="text"
                      placeholder="e.g. Islamabad / Rawalpindi"
                      value={newDistCity}
                      onChange={(e) => setNewDistCity(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 outline-none focus:border-sky-600"
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] font-bold text-slate-700">Contact Phone:</label>
                    <input
                      type="text"
                      placeholder="e.g. 051-2345678"
                      value={newDistPhone}
                      onChange={(e) => setNewDistPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 outline-none focus:border-sky-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-700">Distributor NTN / GSTIN (Optional):</label>
                  <input
                    type="text"
                    placeholder="e.g. 0792320-1"
                    value={newDistNtn}
                    onChange={(e) => setNewDistNtn(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 outline-none focus:border-sky-600"
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary mt-1.5 rounded-[10px] bg-sky-600 py-2.5 text-xs font-extrabold hover:bg-sky-700"
                >
                  <CheckCircle size={14} /> Save &amp; Select Distributor
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RetailNewPOModal;
