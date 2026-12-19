import React from 'react';
import { Wifi, WifiOff, RefreshCw, Database } from 'lucide-react';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { isSupabaseConfigured } from '../../services/supabaseClient';

export const NetworkStatusBadge = () => {
  const { isOnline, isSyncing, pendingSyncCount } = useNetworkStatus();

  if (!isSupabaseConfigured) {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 select-none"
        title="Running on Local Browser Database (offline-first). Cloud sync via Supabase can be enabled anytime by configuring .env."
      >
        <Database size={12} className="text-sky-600" />
        <span>Local DB</span>
      </div>
    );
  }

  if (isSyncing) {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
        <RefreshCw size={12} className="animate-spin" />
        Syncing to Cloud...
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200"
        title="Internet disconnected. Local counter continues to work offline; sales will sync once connection returns."
      >
        <WifiOff size={12} />
        Offline Mode {pendingSyncCount > 0 ? `(${pendingSyncCount} queued)` : ''}
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-green-50 text-green-700 border border-green-200"
      title="Connected to Cloud. Data synchronized in real-time."
    >
      <Wifi size={12} />
      Online
    </div>
  );
};

export default NetworkStatusBadge;
