import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthContext } from './AuthContext';
import { storageManager } from '../services/storageManager';

const FinanceContext = createContext();

export const EXPENSE_CATEGORIES = [
  'Shop Rent',
  'Utilities & Electricity',
  'Staff Salaries',
  'Maintenance & Repairs',
  'Packaging & Stationery',
  'Tea & Petty Cash',
  'Transport / Delivery',
  'Miscellaneous',
];

const getFinanceStorageKey = (tenantId, type) => {
  const tid = tenantId || 'TEN-TESTING-SHOP';
  if (tid === 'TEN-TESTING-SHOP') {
    return `pharmalink_retail_${type}`;
  }
  return `pharmalink_${tid}_retail_${type}`;
};

export const FinanceProvider = ({ children }) => {
  const auth = useContext(AuthContext);
  const activeTenantId = auth?.currentShop?.shopId || 'TEN-TESTING-SHOP';

  const [expenses, setExpenses] = useState(() => {
    const key = getFinanceStorageKey(activeTenantId, 'expenses');
    const saved = storageManager.safeGetItem(key, null);
    return Array.isArray(saved) ? saved : [];
  });

  const [activeShift, setActiveShift] = useState(() => {
    const key = getFinanceStorageKey(activeTenantId, 'active_shift');
    const saved = storageManager.safeGetItem(key, null);
    return saved && typeof saved === 'object' ? saved : null;
  });

  const [shiftHistory, setShiftHistory] = useState(() => {
    const key = getFinanceStorageKey(activeTenantId, 'shift_history');
    const saved = storageManager.safeGetItem(key, null);
    return Array.isArray(saved) ? saved : [];
  });

  useEffect(() => {
    const key = getFinanceStorageKey(activeTenantId, 'expenses');
    storageManager.safeSetItem(key, expenses);
  }, [expenses, activeTenantId]);

  useEffect(() => {
    const key = getFinanceStorageKey(activeTenantId, 'active_shift');
    if (activeShift) {
      storageManager.safeSetItem(key, activeShift);
    } else {
      storageManager.safeRemoveItem(key);
    }
  }, [activeShift, activeTenantId]);

  useEffect(() => {
    const key = getFinanceStorageKey(activeTenantId, 'shift_history');
    storageManager.safeSetItem(key, shiftHistory);
  }, [shiftHistory, activeTenantId]);

  const addExpense = (expenseData) => {
    const now = new Date();
    const newExpense = {
      id: `EXP-${Date.now().toString().slice(-6)}`,
      title: String(expenseData.title || '').trim(),
      category: expenseData.category || 'Miscellaneous',
      amount: Math.max(0, Number(expenseData.amount) || 0),
      paymentSource: expenseData.paymentSource || 'Cash Drawer',
      date: expenseData.date || now.toISOString().split('T')[0],
      time: expenseData.time || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      referenceNo: String(expenseData.referenceNo || '').trim(),
      notes: String(expenseData.notes || '').trim(),
      loggedBy: expenseData.loggedBy || auth?.user?.name || 'Store Admin',
      shiftId: activeShift?.id || null,
      createdAt: now.toISOString(),
    };
    setExpenses((prev) => [newExpense, ...prev]);
    return newExpense;
  };

  const deleteExpense = (expenseId) => {
    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
  };

  const openShift = ({ openingFloat = 0, shiftLabel = 'Morning Shift', notes = '', openedBy = '' }) => {
    const now = new Date();
    const newShift = {
      id: `SHF-${Date.now().toString().slice(-6)}`,
      shiftLabel: shiftLabel || 'Day Shift',
      date: now.toISOString().split('T')[0],
      openedAt: now.toISOString(),
      openedTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      openedBy: openedBy || auth?.user?.name || 'Store Admin',
      openingFloat: Math.max(0, Number(openingFloat) || 0),
      openingNotes: String(notes || '').trim(),
      status: 'OPEN',
    };
    setActiveShift(newShift);
    return newShift;
  };

  const closeShift = (closingPayload) => {
    if (!activeShift) return null;
    const now = new Date();
    const expectedCash = Number(closingPayload.expectedCash || 0);
    const actualCashCounted = Number(closingPayload.actualCashCounted || 0);
    const variance = Math.round((actualCashCounted - expectedCash) * 100) / 100;

    const closedRecord = {
      ...activeShift,
      status: 'CLOSED',
      closedAt: now.toISOString(),
      closedDate: now.toISOString().split('T')[0],
      closedTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      closedBy: closingPayload.closedBy || auth?.user?.name || 'Store Admin',
      cashSalesTotal: Number(closingPayload.cashSalesTotal || 0),
      creditSalesTotal: Number(closingPayload.creditSalesTotal || 0),
      khataCashTotal: Number(closingPayload.khataCashTotal || 0),
      cashReturnsTotal: Number(closingPayload.cashReturnsTotal || 0),
      cashExpensesTotal: Number(closingPayload.cashExpensesTotal || 0),
      billsCount: Number(closingPayload.billsCount || 0),
      expectedCash,
      actualCashCounted,
      variance,
      closingNotes: String(closingPayload.closingNotes || '').trim(),
    };

    setShiftHistory((prev) => [closedRecord, ...prev]);
    setActiveShift(null);
    return closedRecord;
  };

  return (
    <FinanceContext.Provider
      value={{
        expenses,
        activeShift,
        shiftHistory,
        addExpense,
        deleteExpense,
        openShift,
        closeShift,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
};

export default FinanceContext;
