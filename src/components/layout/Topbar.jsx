import React from 'react';
import { 
  ShieldCheck, 
  UserCheck, 
  Store, 
  LogOut, 
  Download, 
  Laptop,
  Sparkles,
  Trash2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePWA } from '../../context/PWAContext';
import { NetworkStatusBadge } from '../common/NetworkStatusBadge';
import { loadRetailMockData, clearRetailMockData } from '../../services/mockDataManager';

const SCREEN_TITLES = {
  dashboard: 'Executive Dashboard',
  pos: 'POS & Cart Checkout',
  inventory: 'Inventory Catalog',
  customers: 'Customer Directory',
  'customer-debt': 'Customer Debt (Khata)',
  expiry: 'Expiry Radar & Quality Audit',
  controlled: 'Controlled Substances Registers',
  suppliers: 'Supplier Directory & Inward POs',
  patients: 'Patient Management',
  analytics: 'Financial Analytics',
  settings: 'Settings & Role Access'
};

export const Topbar = ({ currentScreen, onNavigate }) => {
  const { 
    user, 
    isAdmin, 
    isCashier,
    currentShop, 
    logout
  } = useAuth();
  const { isInstallable, isInstalled, triggerInstall } = usePWA();

  return (
    <header style={{
      backgroundColor: '#ffffff',
      borderBottom: '1px solid #f3f4f6',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: 'var(--font-sans)',
      zIndex: 10
    }}>
      {/* Main Header Bar (56px height) */}
      <div style={{
        height: '56px',
        padding: '0 1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        {/* Active Page Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <h2 className="page-title" style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            {SCREEN_TITLES[currentScreen] || 'Dashboard'}
          </h2>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '11px', color: '#6b7280', paddingLeft: '0.75rem', borderLeft: '1px solid #e5e7eb' }}>
            <Store size={13} color="#0284c7" />
            <span style={{ fontWeight: 700, color: '#0284c7' }}>{currentShop ? currentShop.shopName : 'Retail Medical Store'}</span>
          </div>
        </div>

        {/* Right Controls: Prominent Logout Button & Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {/* Retail Demo Mock Data Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <button
                onClick={() => {
                  if (window.confirm('📥 LOAD RETAIL SAMPLE DATA:\n\nThis will populate your retail store with realistic Pakistani retail pharmaceuticals (Panadol, Augmentin, Risek, Brufen, etc.), active/near-expiry batches, customer credit khata, and sample sales.\n\nProceed to load test data?')) {
                    loadRetailMockData(true);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '8px',
                  backgroundColor: '#e0f2fe',
                  border: '1px solid #7dd3fc',
                  color: '#0369a1',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                title="Load realistic sample medicines and data for retail testing"
              >
                <Sparkles size={12} color="#0284c7" />
                <span>Load Mock Data</span>
              </button>

              <button
                onClick={() => {
                  if (window.confirm('🧹 CLEAR RETAIL MOCK DATA:\n\nThis will wipe all retail medicines, batches, sales invoices, and customer khata, resetting the store back to a completely clean slate.\n\nProceed to clear all test data?')) {
                    clearRetailMockData(true);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '8px',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                title="Wipe retail test data and reset to empty store"
              >
                <Trash2 size={12} color="#dc2626" />
                <span>Clear Mock Data</span>
              </button>
            </div>

          <NetworkStatusBadge />

          {/* PWA App State or Install Action */}
          {isInstalled ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.65rem',
                borderRadius: '8px',
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                color: '#1d4ed8',
                fontSize: '11px',
                fontWeight: 700,
                userSelect: 'none'
              }}
              title="PharmaLink is running as an installed standalone Desktop / PWA app"
            >
              <Laptop size={13} color="#2563eb" />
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
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.65rem',
                borderRadius: '8px',
                backgroundColor: '#f0f9ff',
                border: '1px solid #bae6fd',
                color: '#0284c7',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#e0f2fe';
                e.currentTarget.style.borderColor = '#7dd3fc';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#f0f9ff';
                e.currentTarget.style.borderColor = '#bae6fd';
              }}
              title="Install PharmaLink as a Standalone Desktop / PWA App"
            >
              <Download size={13} color="#0284c7" />
              <span>Install PWA</span>
            </button>
          )}

          {/* Authenticated User Role Badge (Production Static Badge) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '9999px',
              border: isAdmin ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
              backgroundColor: isAdmin ? '#f0fdf4' : '#f8fafc',
              color: isAdmin ? '#15803d' : '#475569',
              fontWeight: 700,
              fontSize: '11px',
              userSelect: 'none'
            }}
          >
            {isAdmin ? (
              <>
                <ShieldCheck size={14} color="#16a34a" />
                <span>Admin</span>
              </>
            ) : (
              <>
                <UserCheck size={14} color="#64748b" />
                <span>Cashier</span>
              </>
            )}
          </div>

          {/* Prominent Logout Button */}
          <button
            onClick={logout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.4rem 0.85rem',
              borderRadius: '10px',
              border: '1px solid #fca5a5',
              backgroundColor: '#fef2f2',
              color: '#b91c1c',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer',
              boxShadow: '0 1px 2px rgba(220, 38, 38, 0.05)',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#fee2e2';
              e.currentTarget.style.borderColor = '#f87171';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fef2f2';
              e.currentTarget.style.borderColor = '#fca5a5';
            }}
            title="Sign out of system and return to login screen"
          >
            <LogOut size={14} color="#b91c1c" />
            <span>Log Out</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Topbar;
