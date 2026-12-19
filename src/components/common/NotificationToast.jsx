import React from 'react';
import { useCart } from '../../context/CartContext';
import { CheckCircle2, AlertTriangle, Info, AlertCircle, X } from 'lucide-react';

export const NotificationToast = () => {
  const { toasts, removeToast } = useCart();

  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[2000] flex flex-col gap-3 max-w-[380px] w-full pointer-events-none">
      {toasts.map((toast) => {
        let accentBorder = 'border-l-sky-600';
        let iconColor = 'text-sky-600';
        let IconComponent = Info;

        if (toast.type === 'success') {
          accentBorder = 'border-l-emerald-500';
          iconColor = 'text-emerald-500';
          IconComponent = CheckCircle2;
        } else if (toast.type === 'warning') {
          accentBorder = 'border-l-amber-500';
          iconColor = 'text-amber-500';
          IconComponent = AlertTriangle;
        } else if (toast.type === 'error') {
          accentBorder = 'border-l-red-500';
          iconColor = 'text-red-500';
          IconComponent = AlertCircle;
        }

        return (
          <div
            key={toast.id}
            className={`bg-white border border-slate-200 border-l-4 ${accentBorder} rounded-xl shadow-lg px-4 py-3.5 flex items-start gap-3 pointer-events-auto`}
          >
            <div className={`${iconColor} mt-0.5 shrink-0`}>
              <IconComponent size={20} />
            </div>

            <div className="flex-1 min-w-0">
              {toast.title && (
                <div className="font-bold text-sm text-slate-900">
                  {toast.title}
                </div>
              )}
              {toast.message && (
                <div className="text-xs text-slate-600 mt-0.5 leading-snug">
                  {toast.message}
                </div>
              )}
            </div>

            <button
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              title="Dismiss notification"
              className="bg-transparent border-0 cursor-pointer text-slate-400 hover:text-slate-700 p-1 flex items-center justify-center rounded transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default NotificationToast;
