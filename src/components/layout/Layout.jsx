import React, { useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useHotkeys } from '../../hooks/useHotkeys';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import PatientRxDrawer from '../modals/PatientRxDrawer';
import ThermalReceiptModal from '../modals/ThermalReceiptModal';
import A4InvoiceModal from '../modals/A4InvoiceModal';
import KeyboardCommandModal from '../modals/KeyboardCommandModal';
import KeyboardShortcutsModal from '../modals/KeyboardShortcutsModal';
import NotificationToast from '../common/NotificationToast';

export const Layout = ({ currentScreen, setCurrentScreen, storeMode, onSwitchMode, children }) => {
  const { openModal } = useCart();
  const { isCashier } = useAuth();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  // Unified browser-safe keyboard engine (Alt+1..0, Alt+Up/Down, Ctrl+K, Ctrl+/, Alt+S, F9/F10)
  useHotkeys({
    currentScreen,
    isCashier,
    onNavigate: (screen) => setCurrentScreen(screen),
    onThermalReceipt: () => openModal('thermal'),
    onA4Invoice: () => openModal('a4'),
    onOpenCommandPalette: () => {
      setIsShortcutsOpen(false);
      setIsCommandOpen((prev) => !prev);
    },
    onOpenShortcuts: () => {
      setIsCommandOpen(false);
      setIsShortcutsOpen((prev) => !prev);
    },
  });

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-surface font-sans">
      {/* Sidebar Navigation */}
      <Sidebar
        currentScreen={currentScreen}
        onNavigate={setCurrentScreen}
        storeMode={storeMode}
        onSwitchMode={onSwitchMode}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-y-auto bg-surface">
        <Topbar
          currentScreen={currentScreen}
          onOpenThermalModal={() => openModal('thermal')}
          onOpenA4Modal={() => openModal('a4')}
          onOpenCommandPalette={() => {
            setIsShortcutsOpen(false);
            setIsCommandOpen(true);
          }}
          onOpenShortcuts={() => {
            setIsCommandOpen(false);
            setIsShortcutsOpen(true);
          }}
        />

        <main className="flex-1 px-6 py-5">
          {children}
        </main>
      </div>

      {/* Global Modals wired to CartContext */}
      <PatientRxDrawer />
      <ThermalReceiptModal />
      <A4InvoiceModal />

      {/* Global Keyboard Engine Modals */}
      <KeyboardCommandModal
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        isCashier={isCashier}
        onNavigate={(screen) => setCurrentScreen(screen)}
        onOpenShortcuts={() => {
          setIsCommandOpen(false);
          setIsShortcutsOpen(true);
        }}
      />
      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      {/* Global Notification Toast Container */}
      <NotificationToast />
    </div>
  );
};

export default Layout;
