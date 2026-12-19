import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Truck,
  FileText,
  AlertTriangle,
  Settings,
  CreditCard,
  ShieldCheck,
  HeartPulse,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ReceiptText,
  ShieldAlert
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getShortcutForScreen } from '../../utils/keyboardShortcuts';

export const RETAIL_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, requiresAdmin: false },
  { id: 'pos', label: 'Retail POS Billing', icon: ShoppingCart, hasBadge: 'Loose & Rx', requiresAdmin: false },
  { id: 'inventory', label: 'Stock & Inventory', icon: Package, hasBadge: 'FEFO', requiresAdmin: false },
  { id: 'sales-history', label: 'Invoices & Returns', icon: ReceiptText, hasBadge: 'Reprint', requiresAdmin: false },
  { id: 'customer-debt', label: 'Customer Debt (Khata)', icon: CreditCard, hasBadge: 'Udhar', requiresAdmin: false },
  { id: 'patients', label: 'Patients & Rx Logs', icon: HeartPulse, requiresAdmin: false },
  { id: 'controlled', label: 'Narcotics Register', icon: ShieldCheck, hasBadge: 'Form 6/7', requiresAdmin: false },
  { id: 'analytics', label: 'Sales & Movement Analytics', icon: FileText, requiresAdmin: true },
  { id: 'expiry', label: 'Expiry Radar', icon: AlertTriangle, hasBadge: '<6m', requiresAdmin: false },
  { id: 'suppliers', label: 'Suppliers & Inward POs', icon: Truck, requiresAdmin: false },
  { id: 'shift-closing', label: 'Daily Shift Closing', icon: ClipboardCheck, hasBadge: 'Z-Report', requiresAdmin: false },
  { id: 'audit-logs', label: 'Audit & Security Logs', icon: ShieldAlert, hasBadge: 'Trail', requiresAdmin: true },
  { id: 'settings', label: 'Settings & Printers', icon: Settings, requiresAdmin: true },
];

export const Sidebar = ({ currentScreen, onNavigate }) => {
  const { user, isCashier, currentShop } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('pharmalink_sidebar_collapsed') === 'true';
  });

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('pharmalink_sidebar_collapsed', String(next));
      return next;
    });
  };

  const activeNavItems = RETAIL_NAV_ITEMS;

  // Cashier view includes core counter, stock, invoice reprints/returns, and daily shift closing routes
  const CASHIER_ALLOWED_IDS = ['dashboard', 'pos', 'inventory', 'sales-history', 'suppliers', 'analytics', 'expiry', 'shift-closing'];

  const visibleNavItems = isCashier
    ? CASHIER_ALLOWED_IDS.map((id) => activeNavItems.find((item) => item.id === id)).filter(Boolean)
    : activeNavItems;

  return (
    <aside
      className={`${isCollapsed ? 'w-[72px]' : 'w-[240px]'} bg-white border-r border-slate-200 flex flex-col h-screen shrink-0 font-sans transition-[width] duration-200 ease-out relative z-20`}
    >
      {/* Header & Toggle */}
      <div
        className={`${isCollapsed ? 'px-2 pt-4 pb-3 justify-center' : 'px-4 pt-5 pb-3.5 justify-between'} flex items-center border-b border-slate-100 min-h-[68px]`}
      >
        {!isCollapsed ? (
          <div className="overflow-hidden whitespace-nowrap">
            <h1 className="text-[0.95rem] font-extrabold text-slate-900 m-0 tracking-tight">
              Pharmacy Retail POS
            </h1>
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5 overflow-hidden text-ellipsis">
              {currentShop ? currentShop.shopName : 'Retail Medical Store'}
            </p>
          </div>
        ) : (
          <div className="w-8 h-8 rounded-lg bg-sky-600 flex items-center justify-center text-white font-black text-sm">
            {(currentShop?.shopName || 'RM').slice(0, 2).toUpperCase()}
          </div>
        )}

        <button
          onClick={toggleCollapse}
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          className="border border-slate-200 rounded-lg cursor-pointer p-1.5 flex items-center justify-center text-slate-500 bg-slate-50 hover:bg-sky-100 hover:text-sky-600 transition-colors"
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Retail Mode Status Badge */}
      {!isCollapsed && (
        <div className="px-4 pt-2.5 pb-1.5">
          <div className="flex items-center justify-center bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
            <span className="text-[9.5px] text-emerald-700 font-extrabold uppercase tracking-wider">
              ● RETAIL COUNTER MODE
            </span>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className={`flex-1 overflow-y-auto ${isCollapsed ? 'px-1.5 py-2' : 'px-2.5 py-1.5'}`}>
        <ul className="list-none flex flex-col gap-1 p-0 m-0">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentScreen === item.id;
            const shortcut = getShortcutForScreen(item.id);

            return (
              <li key={item.id}>
                <button
                  className={`sidebar-nav-btn w-full flex items-center rounded-[10px] border-0 text-xs cursor-pointer relative ${
                    isCollapsed ? 'justify-center py-2.5 px-0' : 'justify-between py-2 px-3'
                  } ${
                    isActive
                      ? 'active bg-sky-100 text-sky-600 font-extrabold border-l-[3px] border-l-sky-600'
                      : 'bg-transparent text-slate-600 font-medium border-l-[3px] border-l-transparent'
                  }`}
                  onClick={() => onNavigate(item.id)}
                  title={isCollapsed ? `${item.label}${shortcut ? ` (${shortcut})` : ''}` : shortcut ? `Shortcut: ${shortcut}` : undefined}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      size={17}
                      className={`shrink-0 ${isActive ? 'text-sky-600' : 'text-slate-500'}`}
                    />
                    {!isCollapsed && (
                      <span className="whitespace-nowrap overflow-hidden text-ellipsis">
                        {item.label}
                      </span>
                    )}
                  </div>

                  {!isCollapsed && (shortcut || item.hasBadge) && (
                    <span
                      className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0 font-mono ${
                        isActive ? 'bg-sky-200 text-sky-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {shortcut || item.hasBadge}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer Profile */}
      <div className={`border-t border-slate-100 bg-neutral-50 ${isCollapsed ? 'py-3 px-1.5' : 'py-3 px-4'}`}>
        {!isCollapsed ? (
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-600 flex items-center justify-center font-extrabold text-[11px] shrink-0">
              {(user?.name || 'U').slice(0, 2).toUpperCase()}
            </div>
            <div className="overflow-hidden whitespace-nowrap">
              <div className="text-[11.5px] font-bold text-slate-900">
                {user ? user.name : 'Testing Shop Admin'}
              </div>
              <div className="text-[10px] text-green-600 flex items-center gap-1 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-green-600 inline-block" />
                {user ? user.role : 'Pharmacist'} • Active
              </div>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <div
              title={`${user?.name || 'User'} (${user?.role || 'Staff'})`}
              className="w-[30px] h-[30px] rounded-lg bg-sky-100 text-sky-600 flex items-center justify-center font-extrabold text-[10px]"
            >
              {(user?.name || 'U').slice(0, 2).toUpperCase()}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
