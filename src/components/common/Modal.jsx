import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export const Modal = ({
  isOpen = true,
  onClose,
  title,
  subtitle,
  icon: Icon,
  children,
  maxWidth = '540px',
  showCloseButton = true,
  closeOnBackdropClick = true
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && closeOnBackdropClick && onClose) {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={handleBackdropClick}
      className="modal-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4"
    >
      <div
        className="w-full max-h-[92vh] flex flex-col bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl"
        style={{ maxWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
            <div className="flex items-center gap-3">
              {Icon && (
                <div className="bg-sky-50 text-sky-600 p-2 rounded-lg flex items-center justify-center">
                  <Icon size={20} />
                </div>
              )}
              <div>
                {title && <h3 className="text-lg font-bold text-slate-900">{title}</h3>}
                {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
              </div>
            </div>
            {showCloseButton && (
              <button
                onClick={onClose}
                aria-label="Close modal"
                title="Close modal"
                className="bg-transparent border-0 cursor-pointer text-slate-500 hover:bg-slate-100 hover:text-slate-900 p-1.5 rounded-lg flex items-center justify-center transition-colors"
              >
                <X size={20} />
              </button>
            )}
          </div>
        )}

        {/* Modal Content Body */}
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export default Modal;
