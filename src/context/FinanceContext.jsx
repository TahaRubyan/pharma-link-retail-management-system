import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthContext } from './AuthContext';
import { storageManager } from '../services/storageManager';
import { roundMoney, safeSub } from '../utils/arithmetic';

const FinanceContext = createContext();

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

  const openShift = ({ openingFloat = 0, shiftLabel = 'Morning Shift', notes = '', openedBy = '' }) => {
    const now = new Date();
    const newShift = {
      id: `SHF-${Date.now().toString().slice(-6)}`,
      shiftLabel: shiftLabel || 'Day Shift',
      date: now.toISOString().split('T')[0],
      openedAt: now.toISOString(),
      openedTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      openedBy: openedBy || auth?.user?.name || 'Store Admin',
      openingFloat: Math.max(0, roundMoney(openingFloat)),
      openingNotes: String(notes || '').trim(),
      status: 'OPEN',
    };
    setActiveShift(newShift);
    return newShift;
  };

  const closeShift = (closingPayload) => {
    if (!activeShift) return null;
    const now = new Date();
    const expectedCash = roundMoney(closingPayload.expectedCash || 0);
    const actualCashCounted = roundMoney(closingPayload.actualCashCounted || 0);
    const variance = safeSub(actualCashCounted, expectedCash);

    const closedRecord = {
      ...activeShift,
      status: 'CLOSED',
      closedAt: now.toISOString(),
      closedDate: now.toISOString().split('T')[0],
      closedTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      closedBy: closingPayload.closedBy || auth?.user?.name || 'Store Admin',
      cashSalesTotal: roundMoney(closingPayload.cashSalesTotal || 0),
      creditSalesTotal: roundMoney(closingPayload.creditSalesTotal || 0),
      khataCashTotal: roundMoney(closingPayload.khataCashTotal || 0),
      cashReturnsTotal: roundMoney(closingPayload.cashReturnsTotal || 0),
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
        activeShift,
        shiftHistory,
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
