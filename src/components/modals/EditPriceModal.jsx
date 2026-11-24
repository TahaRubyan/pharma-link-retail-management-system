import React, { useState, useEffect } from 'react';
import { X, Edit, CheckCircle } from 'lucide-react';

export const EditPriceModal = ({ isOpen, medicine, batch = null, onClose, onSave }) => {
  const [itemCode, setItemCode] = useState('');
  const [name, setName] = useState('');
  const [formula, setFormula] = useState('');
  const [category, setCategory] = useState('Tablets');
  const [drugType, setDrugType] = useState('OTC'); // 'OTC' | 'RX' | 'NARCOTIC'
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [boxStock, setBoxStock] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [boxSellingPrice, setBoxSellingPrice] = useState('');
  const [rackLocation, setRackLocation] = useState('');

  useEffect(() => {
    if (medicine) {
      const b = batch || {};
      setItemCode(medicine.itemCode || '');
      setName(medicine.name || medicine.brandName || '');
      setFormula(medicine.formula || medicine.genericFormula || '');
      setCategory(medicine.category || 'Tablets');
      if (medicine.controlledType === 'Narcotic') {
        setDrugType('NARCOTIC');
      } else if (medicine.requiresPrescription) {
        setDrugType('RX');
      } else {
        setDrugType('OTC');
      }
      setBatchNo(b.batchNo || b.batchNumber || medicine.batchNo || medicine.batchNumber || '');
      setExpiryDate(b.expiryDate || medicine.expiryDate || '');
      setBoxStock(String(medicine.boxStock !== undefined ? medicine.boxStock : (b.boxStock !== undefined ? b.boxStock : 0)));
      setPurchaseCost(String(medicine.purchaseCost !== undefined ? medicine.purchaseCost : (medicine.purchasePriceBox !== undefined ? medicine.purchasePriceBox : (b.purchasePriceBox || 0))));
      setBoxSellingPrice(String(medicine.boxSellingPrice !== undefined ? medicine.boxSellingPrice : (medicine.boxPrice !== undefined ? medicine.boxPrice : (medicine.price || 0))));
      setRackLocation(medicine.rackLocation || b.rackLocation || '');
    }
  }, [medicine, batch, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!medicine) return;
    const selling = Math.max(0, Number(boxSellingPrice) || 0);
    const cost = Math.max(0, Number(purchaseCost) || 0);
    const stock = Math.max(0, Number(boxStock) || 0);
    const tabsPerBox = Number(medicine.tabletsPerBox || 100);
    const stripsPerBox = Number(medicine.stripsPerBox || 10);

    onSave(medicine.id, {
      batchId: batch?.id || null,
      medicineId: medicine.id,
      itemCode: itemCode.trim() || medicine.itemCode,
      name: name.trim() || medicine.name,
      brandName: name.trim() || medicine.brandName || medicine.name,
      formula: formula.trim(),
      genericFormula: formula.trim(),
      category: category || 'Tablets',
      controlledType: drugType === 'NARCOTIC' ? 'Narcotic' : 'None',
      requiresPrescription: drugType === 'RX' || drugType === 'NARCOTIC',
      batchNo: batchNo.trim(),
      batchNumber: batchNo.trim(),
      expiryDate: expiryDate.trim() || medicine.expiryDate || '2028-12-31',
      boxStock: stock,
      totalTabletsAvailable: stock * tabsPerBox,
      tabletsPerBox: tabsPerBox,
      purchaseCost: cost,
      purchasePriceBox: cost,
      boxSellingPrice: selling,
      boxPrice: selling,
      price: selling,
      stripPrice: stripsPerBox > 0 ? Number((selling / stripsPerBox).toFixed(2)) : selling,
      pricePerTablet: tabsPerBox > 0 ? Number((selling / tabsPerBox).toFixed(2)) : selling,
      rackLocation: rackLocation.trim(),
    });
    onClose();
  };

  if (!isOpen || !medicine) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, fontFamily: 'var(--font-sans)', padding: '1rem' }}>
      <div className="card" style={{ width: '100%', maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', backgroundColor: '#ffffff', borderRadius: '18px', position: 'relative', boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.25)', border: '1px solid #e2e8f0' }}>
        <button onClick={onClose} style={{ position: 'absolute', right: '1.25rem', top: '1.25rem', background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem', borderRadius: '50%', backgroundColor: '#f8fafc' }} title="Close Modal">
          <X size={18} color="#64748B" />
        </button>

        <div style={{ marginBottom: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
          <h3 className="section-title" style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#0284c7', margin: 0 }}>
            <Edit size={17} color="#0284c7" /> Edit Stock Item &amp; Batch Details
          </h3>
          <p className="subtext" style={{ marginTop: '0.15rem', fontSize: '11.5px' }}>
            {medicine.name || medicine.brandName} • Item Code: <strong>{medicine.itemCode || medicine.id}</strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.65rem' }}>
            <div>
              <label className="subtext" style={{ fontWeight: 700, display: 'block', marginBottom: '0.2rem', color: '#0f172a', fontSize: '11px' }}>
                Item Code *:
              </label>
              <input
                type="text"
                value={itemCode}
                onChange={(e) => setItemCode(e.target.value)}
                placeholder="e.g. 1001"
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #0284c7', fontSize: '12.5px', fontWeight: 800, fontFamily: 'var(--font-mono)', outline: 'none', backgroundColor: '#f0f9ff' }}
                required
              />
            </div>

            <div>
              <label className="subtext" style={{ fontWeight: 700, display: 'block', marginBottom: '0.2rem', color: '#0f172a', fontSize: '11px' }}>
                Medicine Name *:
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Panadol 500mg"
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: 700, outline: 'none' }}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: '0.65rem' }}>
            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Generic Formula:
              </label>
              <input
                type="text"
                value={formula}
                onChange={(e) => setFormula(e.target.value)}
                placeholder="e.g. Paracetamol 500mg"
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }}
              />
            </div>

            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Drug Type:
              </label>
              <select
                value={drugType}
                onChange={(e) => setDrugType(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.6rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
              >
                <option value="OTC">OTC</option>
                <option value="RX">Schedule H Rx</option>
                <option value="NARCOTIC">Narcotic</option>
              </select>
            </div>

            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Category:
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.6rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
              >
                <option value="Tablets">Tablets</option>
                <option value="Capsules">Capsules</option>
                <option value="Syrups">Syrups</option>
                <option value="Injections">Injections</option>
                <option value="Effervescent">Effervescent</option>
                <option value="Soluble Tablets">Soluble Tablets</option>
                <option value="Drops / Ointment">Drops / Ointment</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Batch Number:
              </label>
              <input
                type="text"
                value={batchNo}
                onChange={(e) => setBatchNo(e.target.value)}
                placeholder="e.g. B26-PAN-01"
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12px', fontFamily: 'var(--font-mono)', fontWeight: 700, outline: 'none' }}
              />
            </div>

            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Expiry Date:
              </label>
              <input
                type="text"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                placeholder="YYYY-MM-DD or MM-YYYY"
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12px', fontFamily: 'var(--font-mono)', outline: 'none' }}
              />
            </div>

            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Physical Shelf:
              </label>
              <input
                type="text"
                placeholder="e.g. Shelf A-1"
                value={rackLocation}
                onChange={(e) => setRackLocation(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Box Stock *:
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={boxStock}
                onChange={(e) => setBoxStock(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: 700, outline: 'none' }}
                required
              />
            </div>

            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Cost Price / Box (Rs.) *:
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: 700, outline: 'none' }}
                required
              />
            </div>

            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem', color: '#334155', fontSize: '11px' }}>
                Retail MRP / Box (Rs.) *:
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={boxSellingPrice}
                onChange={(e) => setBoxSellingPrice(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: 700, outline: 'none' }}
                required
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.4rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
            <button type="button" onClick={onClose} className="btn btn-outline" style={{ flex: 1, borderRadius: '10px' }}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ flex: 2, borderRadius: '10px', backgroundColor: '#0284c7' }}>
              <CheckCircle size={15} /> Save Stock Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditPriceModal;
