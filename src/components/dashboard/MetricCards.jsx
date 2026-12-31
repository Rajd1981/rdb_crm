import React from "react";

const TINTS = {
  teal: { bg: "bg-teal-50", border: "border-teal-100", label: "text-teal-600", value: "text-teal-900" },
  amber: { bg: "bg-amber-50", border: "border-amber-100", label: "text-amber-600", value: "text-amber-900" },
  rose: { bg: "bg-rose-50", border: "border-rose-100", label: "text-rose-600", value: "text-rose-900" },
  indigo: { bg: "bg-indigo-50", border: "border-indigo-100", label: "text-indigo-600", value: "text-indigo-900" },
};

export function MetricCard({ tint, label, value, footer, valueSmall }) {
  const t = TINTS[tint] || TINTS.teal;
  return (
    <div className={`${t.bg} border ${t.border} rounded-xl p-4`}>
      <div className={`text-[11px] uppercase tracking-wider font-semibold ${t.label}`}>{label}</div>
      <div className={`${valueSmall ? "text-base" : "text-2xl"} font-bold ${t.value} mt-2`}>{value}</div>
      <div className={`flex gap-4 text-[11px] ${t.label} mt-2`}>{footer}</div>
    </div>
  );
}

export function Panel({ title, color, children }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className={`text-[13px] font-semibold mb-3 ${color}`}>{title}</div>
      {children}
    </div>
  );
}