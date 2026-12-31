import React from "react";
import { ShieldAlert, LogOut } from "lucide-react";

export default function AccountLockedModal({ message, onAcknowledge }) {
  if (!message) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 shadow-inner">
          <ShieldAlert size={32} />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-slate-900">Access Suspended</h2>
          <p className="text-xs text-slate-600 leading-relaxed px-2">
            {message}
          </p>
        </div>

        <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-3 text-[11px] text-rose-700">
          All workspace permissions and database synchronization channels have been locked immediately.
        </div>

        <button
          type="button"
          onClick={onAcknowledge}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-sm"
        >
          <LogOut size={14} />
          <span>Exit to Login</span>
        </button>
      </div>
    </div>
  );
}