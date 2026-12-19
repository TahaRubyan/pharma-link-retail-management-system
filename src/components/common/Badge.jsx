import React from 'react';
import { AlertCircle, Clock, MapPin, ShieldAlert, CheckCircle2 } from 'lucide-react';

export const Badge = ({
  type = 'custom',
  variant,
  label,
  children,
  daysRemaining,
  expiryDate,
  quantity,
  minStockLevel = 20,
  style,
  className = ''
}) => {
  if (type === 'rx') {
    return (
      <span
        className={`inline-flex items-center gap-1 bg-red-100 text-red-800 border border-red-300 rounded-full px-2 py-0.5 text-[11.5px] font-bold leading-none ${className}`}
        style={style}
      >
        <ShieldAlert size={12} />
        {label || children || 'Rx Schedule H'}
      </span>
    );
  }

  if (type === 'expiry') {
    let colorClass = 'bg-slate-200 text-slate-700';
    let icon = <Clock size={12} />;
    let text = label || expiryDate || '';

    if (daysRemaining !== undefined && daysRemaining !== null) {
      if (daysRemaining <= 0) {
        colorClass = 'bg-red-100 text-red-800';
        text = `EXPIRED (${Math.abs(daysRemaining)}d ago)`;
        icon = <AlertCircle size={12} />;
      } else if (daysRemaining <= 90) {
        colorClass = 'bg-amber-100 text-amber-800';
        text = `Expiring in ${daysRemaining}d (${expiryDate || ''})`;
        icon = <AlertCircle size={12} />;
      } else {
        colorClass = 'bg-emerald-100 text-emerald-800';
        text = `Exp: ${expiryDate}`;
        icon = <CheckCircle2 size={12} />;
      }
    }

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold leading-none ${colorClass} ${className}`}
        style={style}
      >
        {icon}
        {text}
      </span>
    );
  }

  if (type === 'stock') {
    let colorClass = 'bg-emerald-100 text-emerald-800';
    let text = `In Stock (${quantity})`;

    if (quantity === 0) {
      colorClass = 'bg-red-100 text-red-800';
      text = 'Out of Stock';
    } else if (quantity <= minStockLevel) {
      colorClass = 'bg-amber-100 text-amber-800';
      text = `Low Stock (${quantity})`;
    }

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold leading-none ${colorClass} ${className}`}
        style={style}
      >
        {text}
      </span>
    );
  }

  if (type === 'location') {
    return (
      <span
        className={`inline-flex items-center gap-1 bg-slate-100 text-slate-600 border border-slate-300 rounded px-1.5 py-0.5 text-[11px] font-semibold font-mono ${className}`}
        style={style}
      >
        <MapPin size={11} className="text-slate-500" />
        {label || children || 'Rack General'}
      </span>
    );
  }

  const variantClasses = {
    success: 'bg-emerald-50 text-emerald-700',
    warning: 'bg-amber-50 text-amber-700 border border-amber-200',
    danger: 'bg-red-50 text-red-600',
    otc: 'bg-slate-100 text-slate-700',
    rx: 'bg-red-50 text-red-600',
    narcotic: 'bg-red-50 text-red-700',
    supplement: 'bg-blue-50 text-blue-700',
    primary: 'bg-sky-50 text-sky-700',
  };

  return (
    <span
      className={`badge ${variantClasses[variant] || variantClasses.primary} ${className}`}
      style={style}
    >
      {children || label}
    </span>
  );
};

export default Badge;
