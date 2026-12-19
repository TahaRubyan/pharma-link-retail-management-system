import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { SHORTCUT_GROUPS } from '../../utils/keyboardShortcuts';

export const KeyboardShortcutsModal = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs font-sans"
    >
      <div className="max-h-[88vh] w-full max-w-[880px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
              <Keyboard size={20} />
            </div>
            <div>
              <h3 className="m-0 text-base font-extrabold text-slate-900">
                Zero-Mouse Keyboard Shortcuts Guide
              </h3>
              <p className="m-0 text-[11px] text-slate-500">
                Browser-safe keybindings using Alt, Ctrl, Shift, Arrow keys &amp; Enter across the entire retail counter
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts guide"
            title="Close (Esc)"
            className="cursor-pointer rounded-full border-0 bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <div
              key={group.title}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <h4 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-sky-700">
                {group.title}
              </h4>
              <div className="flex flex-col gap-2">
                {group.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-1.5 text-[11.5px] last:border-b-0 last:pb-0"
                  >
                    <span className="text-slate-700">{item.desc}</span>
                    <kbd className="shrink-0 rounded-md border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10.5px] font-bold text-slate-900 shadow-2xs">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-[11px] text-sky-800">
          <span>
            Tip: Browser-reserved combinations (<strong>Ctrl+W</strong>, <strong>Ctrl+T</strong>, <strong>Ctrl+R</strong>, <strong>Alt+←/→</strong>) are never overridden so tabs and history behave normally.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="ml-3 shrink-0 cursor-pointer rounded-lg border-0 bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-sky-700"
          >
            Got It (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};

export default KeyboardShortcutsModal;
