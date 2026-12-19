import React from 'react';
import {
  ShieldCheck,
  UserCheck,
  Store,
  LogOut,
  Download,
  Laptop,
  Command,
  Keyboard
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePWA } from '../../context/PWAContext';
import { NetworkStatusBadge } from '../common/NetworkStatusBadge';

const SCREEN_TITLES = {
  dashboard: 'Executive Dashboard',
  pos: 'POS & Cart Checkout',
  inventory: 'Stock & Inventory',
  'sales-history': 'Sales History, Reprints & Returns',
  'customer-debt': 'Customer Debt (Khata)',
  expiry: 'Expiry Radar & Quality Audit',
  controlled: 'Controlled Substances Registers',
  suppliers: 'Supplier Directory & Inward POs',
  patients: 'Patient Management',
  analytics: 'Financial Analytics',
  'shift-closing': 'Daily Shift Closing',
  'audit-logs': 'Activity & Security Audit Logs',
  settings: 'System Settings'
};

export const Topbar = ({ currentScreen, onOpenCommandPalette, onOpenShortcuts }) => {
  const {
    isAdmin,
    currentShop,
    logout
  } = useAuth();
  const { isInstalled, triggerInstall } = usePWA();

  return (
    <header className="bg-white border-b border-gray-100 flex flex-col font-sans z-10">
      {/* Main Header Bar (56px height) */}
      <div className="h-14 px-6 flex items-center justify-between">
        {/* Active Page Info */}
        <div className="flex items-center gap-3.5">
          <h2 className="page-title text-lg font-extrabold text-slate-900 m-0">
            {SCREEN_TITLES[currentScreen] || 'Dashboard'}
          </h2>

          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 pl-3 border-l border-gray-200">
            <Store size={13} className="text-sky-600" />
            <span className="font-bold text-sky-600">
              {currentShop ? currentShop.shopName : 'Retail Medical Store'}
            </span>
          </div>
        </div>

        {/* Right Controls: Keyboard Engine, PWA, Role Badge & Logout */}
        <div className="flex items-center gap-2">
          {typeof onOpenCommandPalette === 'function' && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Quick Command & Screen Jump (Ctrl+K)"
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-sky-700 text-[11px] font-bold cursor-pointer transition-colors"
            >
              <Command size={12} className="text-sky-600" />
              <span>Jump</span>
              <kbd className="rounded bg-white border border-slate-300 px-1 py-0.2 font-mono text-[9.5px] text-slate-500">Ctrl+K</kbd>
            </button>
          )}

          {typeof onOpenShortcuts === 'function' && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              title="Keyboard Shortcuts Guide (Ctrl+/)"
              className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-600 hover:text-sky-700 text-[11px] font-bold cursor-pointer transition-colors"
            >
              <Keyboard size={13} className="text-sky-600" />
              <kbd className="font-mono text-[9.5px]">Ctrl+/</kbd>
            </button>
          )}

          <NetworkStatusBadge />

          {/* PWA App State or Install Action */}
          {isInstalled ? (
            <div
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold select-none"
              title="PharmaLink is running as an installed standalone Desktop / PWA app"
            >
              <Laptop size={13} className="text-blue-600" />
              <span>Desktop App</span>
            </div>
          ) : (
            <button
              onClick={async () => {
                const res = await triggerInstall();
                if (res === 'manual_instructions') {
                  alert(
                    '💡 PharmaLink Desktop App Installation:\n\n' +
                    'To install PharmaLink on this desktop/laptop:\n' +
                    '1. Look at your browser address bar (top right).\n' +
                    '2. Click the install icon (⊕ or computer icon).\n' +
                    '3. Click "Install" to run PharmaLink in dedicated window mode with desktop shortcuts.'
                  );
                }
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 hover:border-sky-300 text-sky-600 text-[11px] font-bold cursor-pointer transition-colors"
              title="Install PharmaLink as a Standalone Desktop / PWA App"
            >
              <Download size={13} className="text-sky-600" />
              <span>Install PWA</span>
            </button>
          )}

          {/* Authenticated User Role Badge */}
          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-[11px] select-none border ${
              isAdmin
                ? 'border-green-200 bg-green-50 text-green-700'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {isAdmin ? (
              <>
                <ShieldCheck size={14} className="text-green-600" />
                <span>Admin</span>
              </>
            ) : (
              <>
                <UserCheck size={14} className="text-slate-500" />
                <span>Cashier</span>
              </>
            )}
          </div>

          {/* Prominent Logout Button */}
          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] border border-red-300 hover:border-red-400 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs cursor-pointer shadow-2xs transition-colors"
            title="Sign out of system and return to login screen"
          >
            <LogOut size={14} className="text-red-700" />
            <span>Log Out</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Topbar;
