import React from 'react';
import {
  ShieldAlert,
  AlertOctagon,
  PackageX,
  Clock,
  AlertTriangle,
  CheckCircle,
  X,
  FilePlus,
  ExternalLink
} from 'lucide-react';

/**
 * Pre-defined and designed alert pop-up modal component
 * Replaces raw browser alert() with polished, theme-compliant dialogs.
 *
 * Supports alert types:
 * - 'QUARANTINED': Item is locked under DRAP / RTV Quarantine. Cannot add to cart or make PO on it.
 * - 'OUT_OF_STOCK': Item has 0 stock available. Cannot add to cart, but can make a PO to restock.
 * - 'SHORT_EXPIRY': Wholesale rule: item expires within 6 months.
 * - 'WARNING': Generic warning message.
 * - 'INFO': General information notification.
 */
const ALERT_CONFIGS = {
  QUARANTINED: {
    cardBorderClass: 'border-red-100',
    headerClass: 'bg-red-50 border-red-100',
    iconBoxClass: 'bg-red-100',
    iconClass: 'text-red-600',
    badgeClass: 'bg-red-100 text-red-700',
    actionBtnClass: 'bg-red-600 hover:bg-red-700',
    badgeText: 'REGULATORY LOCK (QUARANTINE)',
    Icon: ShieldAlert,
    defaultTitle: 'Item Quarantined — Regulatory Restriction',
    defaultMessage: 'You cannot add this item to cart or make a PO on it. This pharmaceutical product is currently placed under Quarantine (DRAP / Vendor RTV) and is legally restricted from counter dispensing and purchasing until cleared.',
  },
  OUT_OF_STOCK: {
    cardBorderClass: 'border-amber-100',
    headerClass: 'bg-amber-50 border-amber-100',
    iconBoxClass: 'bg-amber-100',
    iconClass: 'text-amber-600',
    badgeClass: 'bg-amber-100 text-amber-800',
    actionBtnClass: 'bg-amber-600 hover:bg-amber-700',
    badgeText: 'OUT OF STOCK (0 AVAILABLE)',
    Icon: PackageX,
    defaultTitle: 'Stock Depleted (Zero Inventory)',
    defaultMessage: 'You cannot add this item to the POS cart because available counter stock is 0 boxes. You can generate an Inward Purchase Order (PO) to replenish stock from authorized distributors.',
  },
  SHORT_EXPIRY: {
    cardBorderClass: 'border-orange-100',
    headerClass: 'bg-orange-50 border-orange-100',
    iconBoxClass: 'bg-orange-100',
    iconClass: 'text-orange-600',
    badgeClass: 'bg-orange-100 text-orange-800',
    actionBtnClass: 'bg-orange-600 hover:bg-orange-700',
    badgeText: 'DRAP WHOLESALE RULE (≤ 6M)',
    Icon: Clock,
    defaultTitle: 'Short Expiry Compliance Violation',
    defaultMessage: 'Under Wholesale Drug Regulations (DRAP Form 20/21), medicines expiring within 6 months cannot be sold from wholesale stock. This lot is quarantined and routed to Vendor Returns (RTV).',
  },
  WARNING: {
    cardBorderClass: 'border-amber-100',
    headerClass: 'bg-amber-50 border-amber-100',
    iconBoxClass: 'bg-amber-100',
    iconClass: 'text-amber-600',
    badgeClass: 'bg-amber-100 text-amber-800',
    actionBtnClass: 'bg-amber-500 hover:bg-amber-600',
    badgeText: 'ACTION REQUIRED',
    Icon: AlertTriangle,
    defaultTitle: 'Compliance Alert',
    defaultMessage: 'Please review requirements before proceeding.',
  },
  INFO: {
    cardBorderClass: 'border-sky-100',
    headerClass: 'bg-sky-50 border-sky-100',
    iconBoxClass: 'bg-sky-100',
    iconClass: 'text-sky-600',
    badgeClass: 'bg-sky-100 text-sky-700',
    actionBtnClass: 'bg-sky-600 hover:bg-sky-700',
    badgeText: 'NOTIFICATION',
    Icon: CheckCircle,
    defaultTitle: 'System Notification',
    defaultMessage: '',
  },
};

export const AppAlertModal = ({
  isOpen,
  type = 'QUARANTINED',
  title,
  message,
  itemDetails = null,
  onClose,
  onAction = null,
  actionLabel = null
}) => {
  if (!isOpen) return null;

  const config = ALERT_CONFIGS[type] || ALERT_CONFIGS.QUARANTINED;
  const displayTitle = title || config.defaultTitle;
  const displayMessage = message || config.defaultMessage;
  const Icon = config.Icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay fixed inset-0 z-[2000] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 font-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative flex w-full max-w-[520px] flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl ${config.cardBorderClass}`}
      >
        {/* Top Header Banner */}
        <div
          className={`relative flex items-start gap-4 border-b px-6 py-5 ${config.headerClass}`}
        >
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${config.iconBoxClass}`}
          >
            <Icon size={24} className={config.iconClass} />
          </div>

          <div className="flex-1 pr-7">
            <span
              className={`mb-1.5 inline-block rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${config.badgeClass}`}
            >
              {config.badgeText}
            </span>
            <h3 className="m-0 text-base font-extrabold leading-snug text-slate-900">
              {displayTitle}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="absolute top-4 right-4 flex cursor-pointer items-center justify-center rounded-lg bg-white/80 p-1.5 text-slate-500 transition-colors hover:bg-white hover:text-slate-700"
            title="Close Alert"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex flex-col gap-4 p-6">
          <p className="m-0 text-[13px] leading-relaxed text-slate-700">
            {displayMessage}
          </p>

          {/* Optional Item Details Card */}
          {itemDetails && (
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-xs">
              <div>
                <span className="block text-[11px] text-slate-500">Medicine / Brand:</span>
                <strong className="text-slate-900">
                  {itemDetails.name || itemDetails.brandName || itemDetails.tradeName || 'N/A'}
                </strong>
              </div>

              {itemDetails.itemCode && (
                <div>
                  <span className="block text-[11px] text-slate-500">Item Code:</span>
                  <strong className="font-mono text-slate-900">{itemDetails.itemCode}</strong>
                </div>
              )}

              {itemDetails.batchNo && (
                <div>
                  <span className="block text-[11px] text-slate-500">Batch Number:</span>
                  <strong className="text-slate-900">{itemDetails.batchNo || itemDetails.batchNumber}</strong>
                </div>
              )}

              {itemDetails.expiryDate && (
                <div>
                  <span className="block text-[11px] text-slate-500">Expiry Date:</span>
                  <strong className="text-slate-900">{itemDetails.expiryDate}</strong>
                </div>
              )}

              {itemDetails.status && (
                <div className="col-span-2">
                  <span className="block text-[11px] text-slate-500">System Status:</span>
                  <span
                    className={`mt-0.5 inline-block rounded px-2 py-0.5 text-[11px] font-bold ${
                      type === 'QUARANTINED'
                        ? 'bg-red-100 text-red-600'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {itemDetails.status}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-6 py-4">
          {onAction && actionLabel && (
            <button
              onClick={() => {
                onAction();
                onClose();
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border-0 px-4 py-2 text-xs font-bold text-white transition-colors ${config.actionBtnClass}`}
            >
              {actionLabel}
            </button>
          )}

          <button
            onClick={onClose}
            className="cursor-pointer rounded-[10px] border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Acknowledge &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default AppAlertModal;
