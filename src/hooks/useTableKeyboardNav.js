import { useState, useEffect } from 'react';
import { isEditableElement } from '../utils/keyboardShortcuts';

/**
 * Reusable Keyboard Table Row & Tab/Page Navigation Hook
 * Supports ArrowUp/ArrowDown row selection, Enter open trigger,
 * Shift+ArrowLeft/ArrowRight tab/pagination stepping, and Alt+<key> row actions.
 */
export const useTableKeyboardNav = (
  itemCount = 0,
  {
    isDisabled = false,
    onEnter,
    onPrevGroup,
    onNextGroup,
    customAltActions = {},
  } = {}
) => {
  const [activeIndex, setActiveIndex] = useState(0);

  // Clamp index cleanly when filtered list shrinks
  useEffect(() => {
    if (itemCount <= 0) {
      setActiveIndex(0);
    } else if (activeIndex >= itemCount) {
      setActiveIndex(itemCount - 1);
    }
  }, [itemCount, activeIndex]);

  useEffect(() => {
    if (isDisabled) return;

    const handleKeyDown = (e) => {
      if (isEditableElement(e.target)) return;

      // Shift + Left / Right for tab or pagination stepping
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === 'ArrowLeft' && typeof onPrevGroup === 'function') {
          e.preventDefault();
          onPrevGroup();
          return;
        }
        if (e.key === 'ArrowRight' && typeof onNextGroup === 'function') {
          e.preventDefault();
          onNextGroup();
          return;
        }
      }

      if (itemCount <= 0) return;

      // Plain ArrowUp / ArrowDown row highlight
      if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveIndex((prev) => (prev + 1) % itemCount);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveIndex((prev) => (prev - 1 + itemCount) % itemCount);
          return;
        }
        if (e.key === 'Enter' && typeof onEnter === 'function') {
          e.preventDefault();
          onEnter(activeIndex);
          return;
        }
      }

      // Row-level Alt+<key> actions (e.g. Alt+T, Alt+A, Alt+B)
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const lowerKey = String(e.key || '').toLowerCase();
        const handler = customAltActions[lowerKey];
        if (typeof handler === 'function') {
          e.preventDefault();
          handler(activeIndex);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [itemCount, activeIndex, isDisabled, onEnter, onPrevGroup, onNextGroup, customAltActions]);

  return { activeIndex, setActiveIndex };
};

export default useTableKeyboardNav;
