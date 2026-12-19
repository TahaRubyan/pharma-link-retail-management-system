import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Command, ArrowRight, Keyboard, X } from 'lucide-react';
import { SCREEN_SHORTCUTS, getVisibleScreenOrder } from '../../utils/keyboardShortcuts';

export const KeyboardCommandModal = ({
  isOpen,
  onClose,
  isCashier = false,
  onNavigate,
  onOpenShortcuts,
}) => {
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef(null);

  const commandItems = useMemo(() => {
    const allowedIds = new Set(getVisibleScreenOrder(isCashier));
    const navCommands = SCREEN_SHORTCUTS.filter((s) => allowedIds.has(s.id)).map((s) => ({
      id: `nav-${s.id}`,
      label: s.label,
      category: 'Screen Navigation',
      shortcut: s.shortcut,
      run: () => onNavigate && onNavigate(s.id),
    }));

    const utilityCommands = [
      {
        id: 'util-shortcuts',
        label: 'Open Keyboard Shortcuts Guide',
        category: 'Keyboard Engine',
        shortcut: 'Ctrl+/',
        run: () => onOpenShortcuts && onOpenShortcuts(),
      },
      {
        id: 'util-focus-search',
        label: 'Focus Page Search Input',
        category: 'Keyboard Engine',
        shortcut: 'Alt+S',
        run: () => {
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('pharmalink:focus-search'));
          }, 30);
        },
      },
    ];

    const all = [...navCommands, ...utilityCommands];
    const q = query.toLowerCase().trim();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.shortcut.toLowerCase().includes(q)
    );
  }, [isCashier, query, onNavigate, onOpenShortcuts]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setHighlightIdx(0);
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 20);
    }
  }, [isOpen]);

  useEffect(() => {
    if (highlightIdx >= commandItems.length) {
      setHighlightIdx(Math.max(0, commandItems.length - 1));
    }
  }, [commandItems.length, highlightIdx]);

  if (!isOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown' && commandItems.length > 0) {
      e.preventDefault();
      setHighlightIdx((prev) => (prev + 1) % commandItems.length);
    } else if (e.key === 'ArrowUp' && commandItems.length > 0) {
      e.preventDefault();
      setHighlightIdx((prev) => (prev - 1 + commandItems.length) % commandItems.length);
    } else if (e.key === 'Enter' && commandItems.length > 0) {
      e.preventDefault();
      const chosen = commandItems[highlightIdx];
      if (chosen) {
        onClose();
        chosen.run();
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[1200] flex items-start justify-center bg-slate-900/55 pt-[12vh] p-4 backdrop-blur-xs font-sans"
    >
      <div className="w-full max-w-[540px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
          <Command size={17} className="shrink-0 text-sky-600" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Type screen or action (e.g. POS, Stock, Invoices, Shift, Audit)..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlightIdx(0);
            }}
            onKeyDown={handleKeyDown}
            className="flex-1 border-0 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            title="Close (Esc)"
            className="cursor-pointer rounded-md border-0 bg-slate-100 p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
          >
            <X size={15} />
          </button>
        </div>

        {/* Matching Commands */}
        <div className="max-h-[340px] overflow-y-auto p-2">
          {commandItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No matching screens or commands found.
            </div>
          ) : (
            commandItems.map((item, idx) => {
              const active = idx === highlightIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => {
                    onClose();
                    item.run();
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl border-0 px-3 py-2.5 text-left transition-colors ${
                    active ? 'bg-sky-600 text-white' : 'bg-transparent text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {item.category === 'Keyboard Engine' ? (
                      <Keyboard size={15} className={active ? 'text-white' : 'text-sky-600'} />
                    ) : (
                      <ArrowRight size={15} className={active ? 'text-white' : 'text-slate-400'} />
                    )}
                    <div>
                      <div className="text-xs font-bold">{item.label}</div>
                      <div className={`text-[10px] ${active ? 'text-sky-100' : 'text-slate-500'}`}>
                        {item.category}
                      </div>
                    </div>
                  </div>
                  <kbd
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      active
                        ? 'border-white/40 bg-white/20 text-white'
                        : 'border-slate-300 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.shortcut}
                  </kbd>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10.5px] text-slate-500">
          <span>
            Use <strong className="text-slate-700">↑ ↓</strong> to move, <strong className="text-slate-700">Enter</strong> to launch
          </span>
          <span className="inline-flex items-center gap-1">
            <Search size={11} /> Esc to dismiss
          </span>
        </div>
      </div>
    </div>
  );
};

export default KeyboardCommandModal;
