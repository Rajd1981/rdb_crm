import React from "react";
import { X, Building2, Phone, Mail, MapPin, Globe, ShieldCheck } from "lucide-react";
import logo from "../../assets/logo.png";

export default function InfoModal({ type, onClose }) {
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <img src={logo} alt="Logo" className="h-6 w-6 rounded-full" />
            <h3 className="text-sm font-semibold text-slate-800">
              {type === "about" ? "About RDB CRM" : "Contact & Support"}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 text-xs leading-relaxed text-slate-600">
          {type === "about" ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#151b28] text-[#f2a900] flex items-center justify-center font-bold text-sm">
                  RDB
                </div>
                <div>
                  <h4 className="font-semibold text-slate-800 text-sm">RDB Educational Group CRM</h4>
                  <p className="text-[11px] text-slate-400">Institutional Management System • v2.6</p>
                </div>
              </div>
              <p>
                A unified, multi-branch ERP designed to manage admissions, student fee cycles, employee
                operations, and academic reporting across all campuses under one unified database architecture.
              </p>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-1.5 text-[11.5px]">
                <div className="flex items-center gap-2 text-slate-700">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  <span>Role-Based Multi-Branch Access</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Building2 size={14} className="text-blue-600" />
                  <span>Dynamic Academic Session Switching</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-slate-500">
                For administrative inquiries, technical escalations, or database support, contact the IT desk:
              </p>

              <div className="space-y-2.5">
                <div className="flex items-center gap-3 rounded-lg border border-slate-100 p-2.5 bg-slate-50/50">
                  <Mail size={16} className="text-[#f2a900] shrink-0" />
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Email Helpdesk</div>
                    <div className="font-medium text-slate-800">inf@rdbacademyedu.in</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg border border-slate-100 p-2.5 bg-slate-50/50">
                  <Phone size={16} className="text-teal-600 shrink-0" />
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Direct Helpline</div>
                    <div className="font-medium text-slate-800">+91 9839376515</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg border border-slate-100 p-2.5 bg-slate-50/50">
                  <MapPin size={16} className="text-rose-500 shrink-0" />
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Central Office</div>
                    <div className="font-medium text-slate-800">RDB Academy Mathiya</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 px-6 py-3 bg-slate-50/60 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg bg-[#151b28] px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}