/**
 * Unified Browser-Safe Keyboard Shortcut Registry & Resolver
 * Avoids all browser-reserved chords (Ctrl+W, Ctrl+T, Ctrl+N, Ctrl+R, Alt+Left/Right, Alt+F4)
 * and prevents double-firing with POS counter function keys (F1, F2, F9).
 */

export const SCREEN_SHORTCUTS = [
  { id: 'dashboard', label: 'Dashboard', shortcut: 'Alt+1', key: '1', requiresAdmin: false },
  { id: 'pos', label: 'Retail POS Billing', shortcut: 'Alt+2', key: '2', requiresAdmin: false },
  { id: 'inventory', label: 'Stock & Inventory', shortcut: 'Alt+3', key: '3', requiresAdmin: false },
  { id: 'sales-history', label: 'Invoices & Returns', shortcut: 'Alt+4', key: '4', requiresAdmin: false },
  { id: 'customer-debt', label: 'Customer Debt (Khata)', shortcut: 'Alt+5', key: '5', requiresAdmin: false },
  { id: 'patients', label: 'Patients & Rx Logs', shortcut: 'Alt+6', key: '6', requiresAdmin: false },
  { id: 'controlled', label: 'Narcotics Register', shortcut: 'Alt+7', key: '7', requiresAdmin: false },
  { id: 'analytics', label: 'Sales & Movement Analytics', shortcut: 'Alt+8', key: '8', requiresAdmin: true },
  { id: 'expiry', label: 'Expiry Radar', shortcut: 'Alt+9', key: '9', requiresAdmin: false },
  { id: 'shift-closing', label: 'Daily Shift Closing', shortcut: 'Alt+0', key: '0', requiresAdmin: false },
  { id: 'suppliers', label: 'Suppliers & Inward POs', shortcut: 'Alt+V', key: 'v', requiresAdmin: false },
  { id: 'audit-logs', label: 'Audit & Security Logs', shortcut: 'Alt+L', key: 'l', requiresAdmin: true },
  { id: 'settings', label: 'Settings & Printers', shortcut: 'Alt+G', key: 'g', requiresAdmin: true },
];

export const CASHIER_ALLOWED_SCREENS = [
  'dashboard',
  'pos',
  'inventory',
  'sales-history',
  'suppliers',
  'analytics',
  'expiry',
  'shift-closing',
];

export const ADMIN_ORDERED_SCREENS = [
  'dashboard',
  'pos',
  'inventory',
  'sales-history',
  'customer-debt',
  'patients',
  'controlled',
  'analytics',
  'expiry',
  'suppliers',
  'shift-closing',
  'audit-logs',
  'settings',
];

export const SHORTCUT_GROUPS = [
  {
    title: 'Global Navigation & Modals',
    items: [
      { keys: 'Ctrl + K', desc: 'Open Quick Command & Jump Palette' },
      { keys: 'Ctrl + /', desc: 'Open / Close Keyboard Shortcuts Guide' },
      { keys: 'Alt + ↑ / ↓', desc: 'Switch to Previous / Next Sidebar Module' },
      { keys: 'Alt + 1 … 0', desc: 'Jump directly to Dashboard, POS, Stock, Invoices, Khata…' },
      { keys: 'Alt + V / L / G', desc: 'Open Suppliers (V), Audit Logs (L), Settings (G)' },
      { keys: 'Alt + S', desc: 'Focus Search Bar on active page' },
      { keys: 'Esc', desc: 'Close active Modal or Search Dropdown' },
    ],
  },
  {
    title: 'POS Counter Zero-Mouse Billing',
    items: [
      { keys: 'F2 / Alt + S', desc: 'Focus Medicine Omni-Search Bar' },
      { keys: '↑ / ↓ + Enter', desc: 'Browse Search Matches & Add Item to Cart' },
      { keys: 'Ctrl + ↑ / ↓', desc: 'Select Active Row inside Billing Cart' },
      { keys: 'Ctrl + ← / →', desc: 'Decrease / Increase Qty of Selected Cart Row' },
      { keys: 'Alt + U', desc: 'Cycle Unit (Tablet ↔ Strip ↔ Box) on Cart Row' },
      { keys: 'Alt + R', desc: 'Toggle Record Customer / Rx Details Switch' },
      { keys: 'Alt + P', desc: 'Focus Cash Tendered Input' },
      { keys: 'Alt + C / F9', desc: 'Complete Cash Sale & Print Thermal Receipt' },
      { keys: 'Alt + D', desc: 'Charge Bill to Customer Debt (Khata)' },
      { keys: 'Alt + X / F1', desc: 'Clear Current POS Cart' },
    ],
  },
  {
    title: 'Tables, Invoices & Audit Logs',
    items: [
      { keys: '↑ / ↓', desc: 'Move Highlight Across Table Rows' },
      { keys: 'Enter', desc: 'Open Highlighted Invoice Breakdown or Stock Edit' },
      { keys: 'Shift + ← / →', desc: 'Switch Page Tabs or Previous / Next Table Page' },
      { keys: 'Alt + T', desc: 'Reprint Highlighted Invoice (80mm Thermal)' },
      { keys: 'Alt + A', desc: 'Reprint Highlighted Invoice (A4 PDF)' },
      { keys: 'Alt + B', desc: 'Open Sales Return & Refund on Highlighted Invoice' },
    ],
  },
  {
    title: 'Global Print Triggers (Non-POS)',
    items: [
      { keys: 'F9', desc: 'Open Last Sale 80mm Thermal Print Preview' },
      { keys: 'F10', desc: 'Open Last Sale A4 Commercial Tax Invoice' },
    ],
  },
];

export const getShortcutForScreen = (screenId) =>
  SCREEN_SHORTCUTS.find((s) => s.id === screenId)?.shortcut || '';

export const getVisibleScreenOrder = (isCashier = false) =>
  isCashier ? [...CASHIER_ALLOWED_SCREENS] : [...ADMIN_ORDERED_SCREENS];

export const isEditableElement = (target) => {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target.isContentEditable) return true;
  return false;
};

export const stepScreenId = (currentScreen, direction = 1, isCashier = false) => {
  const order = getVisibleScreenOrder(isCashier);
  if (order.length === 0) return 'dashboard';
  const idx = order.indexOf(currentScreen);
  if (idx === -1) return order[0];
  const nextIdx = (idx + direction + order.length) % order.length;
  return order[nextIdx];
};

/**
 * Pure shortcut action resolver.
 * Returns null for all browser-reserved chords and avoids F1/F2/F9 collision with POSPage.
 */
export const resolveGlobalShortcut = (event, { currentScreen = 'dashboard', isCashier = false } = {}) => {
  if (!event) return null;

  const key = String(event.key || '');
  const lowerKey = key.toLowerCase();
  const hasCtrlOrMeta = Boolean(event.ctrlKey || event.metaKey);
  const hasAlt = Boolean(event.altKey);

  // Never intercept browser-reserved chords
  if (hasCtrlOrMeta && !hasAlt && ['w', 't', 'n', 'r'].includes(lowerKey)) {
    return null;
  }
  if (hasAlt && !hasCtrlOrMeta && (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'F4')) {
    return null;
  }

  // Command Palette: Ctrl+K / Cmd+K
  if (hasCtrlOrMeta && !hasAlt && lowerKey === 'k') {
    return { type: 'OPEN_COMMAND_PALETTE' };
  }

  // Keyboard Cheat Sheet: Ctrl+/ or Ctrl+?
  if (hasCtrlOrMeta && !hasAlt && (key === '/' || key === '?')) {
    return { type: 'OPEN_SHORTCUTS_MODAL' };
  }

  // Alt-modified navigation & search chords (safe inside inputs too!)
  if (hasAlt && !hasCtrlOrMeta && !event.shiftKey) {
    if (key === 'ArrowUp') {
      return { type: 'STEP_SCREEN', direction: -1 };
    }
    if (key === 'ArrowDown') {
      return { type: 'STEP_SCREEN', direction: 1 };
    }
    if (lowerKey === 's') {
      return { type: 'FOCUS_SEARCH' };
    }

    const screenEntry = SCREEN_SHORTCUTS.find((s) => s.key === lowerKey);
    if (screenEntry) {
      const allowedScreens = getVisibleScreenOrder(isCashier);
      if (!allowedScreens.includes(screenEntry.id)) {
        return null;
      }
      return { type: 'NAVIGATE', screen: screenEntry.id };
    }
  }

  // Function keys outside POS (POSPage exclusively owns F1/F2/F9 on the POS screen)
  if (!hasCtrlOrMeta && !hasAlt && !event.shiftKey) {
    if (key === 'F10') {
      return { type: 'OPEN_A4' };
    }
    if (key === 'F9' && currentScreen !== 'pos') {
      return { type: 'OPEN_THERMAL' };
    }
  }

  return null;
};
