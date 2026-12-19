import React from 'react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { ThermalPrintModal } from './ThermalPrintModal';

export const ThermalReceiptModal = () => {
  const { activeModal, closeModal, lastCompletedSale, cart, calculations, rxPatient } = useCart();
  const { user, currentShop } = useAuth();

  if (activeModal !== 'thermal') return null;

  const sale = lastCompletedSale || {
    invoiceNo: 'PREVIEW-0001',
    date: new Date().toISOString().split('T')[0],
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    cashierName: user?.name || 'Store Admin',
    shopName: currentShop?.shopName || 'Retail Medical Store',
    customerName: rxPatient ? rxPatient.name : 'Walk-in Customer',
    items: cart && cart.length > 0 ? cart : [],
    subtotal: cart && cart.length > 0 ? (calculations.subtotal || 0) : 0,
    discountAmount: cart && cart.length > 0 ? (calculations.discountAmount || 0) : 0,
    grossTotal: cart && cart.length > 0 ? (calculations.subtotal || 0) : 0,
    netTotal: cart && cart.length > 0 ? (calculations.netTotal ?? calculations.grandTotal ?? 0) : 0,
    cashTendered: cart && cart.length > 0 ? (calculations.tendered ?? calculations.netTotal ?? 0) : 0,
    changeDue: cart && cart.length > 0 ? (calculations.change ?? 0) : 0,
  };

  return <ThermalPrintModal invoice={sale} onClose={closeModal} />;
};

export default ThermalReceiptModal;
