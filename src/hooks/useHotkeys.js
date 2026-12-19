import { useEffect } from 'react';
import { resolveGlobalShortcut, stepScreenId } from '../utils/keyboardShortcuts';

/**
 * Unified Global Keyboard Shortcut Engine
 * Coordinates role-aware navigation (Alt+1..0, Alt+Up/Down),
 * Command Palette (Ctrl+K), Cheat Sheet (Ctrl+/), Search Focus (Alt+S),
 * and Print triggers without conflicting with browser or POS keys.
 */
export const useHotkeys = ({
  currentScreen = 'dashboard',
  isCashier = false,
  onNavigate,
  onThermalReceipt,
  onA4Invoice,
  onOpenCommandPalette,
  onOpenShortcuts,
}) => {
  useEffect(() => {
    const handleKeyDown = (event) => {
      const action = resolveGlobalShortcut(event, { currentScreen, isCashier });
      if (!action) return;

      event.preventDefault();

      switch (action.type) {
        case 'NAVIGATE':
          if (onNavigate) onNavigate(action.screen);
          break;
        case 'STEP_SCREEN':
          if (onNavigate) {
            onNavigate(stepScreenId(currentScreen, action.direction, isCashier));
          }
          break;
        case 'OPEN_COMMAND_PALETTE':
          if (onOpenCommandPalette) onOpenCommandPalette();
          break;
        case 'OPEN_SHORTCUTS_MODAL':
          if (onOpenShortcuts) onOpenShortcuts();
          break;
        case 'FOCUS_SEARCH':
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('pharmalink:focus-search'));
          }
          break;
        case 'OPEN_THERMAL':
          if (onThermalReceipt) onThermalReceipt();
          break;
        case 'OPEN_A4':
          if (onA4Invoice) onA4Invoice();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    currentScreen,
    isCashier,
    onNavigate,
    onThermalReceipt,
    onA4Invoice,
    onOpenCommandPalette,
    onOpenShortcuts,
  ]);
};

export default useHotkeys;
