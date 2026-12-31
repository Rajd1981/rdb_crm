import React from "react";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

export function FeeDonut({ summary }) {
  const paid = Number(summary?.paid || 0);
  const pending = Number(summary?.pending || 0);
  const demand = summary?.demand !== undefined ? Number(summary.demand) : paid + pending;

  // SVG Ring calculation
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const paidPct = demand > 0 ? paid / demand : 0;
  const paidOffset = circumference * (1 - paidPct);

  return (
    <div className="flex flex-col items-center justify-center p-2">
      {/* Donut graphic with Total Demand centered */}
      <div className="relative flex h-48 w-48 items-center justify-center">
        <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 100 100">
          {/* Background circle (Pending Due) */}
          <circle
            cx="50"
            cy="50"
            r={radius}
            className="stroke-rose-100"
            strokeWidth="11"
            fill="transparent"
          />
          {/* Foreground segment (Collected) */}
          {demand > 0 && (
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-emerald-500 transition-all duration-700 ease-out"
              strokeWidth="11"
              strokeDasharray={circumference}
              strokeDashoffset={paidOffset}
              strokeLinecap="round"
              fill="transparent"
            />
          )}
        </svg>

        {/* Center label */}
        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Total Demand
          </span>
          <span className="font-mono text-base font-bold text-slate-800">
            {inr(demand)}
          </span>
          <span className="text-[9px] font-medium text-emerald-600">
            {demand > 0 ? Math.round((paid / demand) * 100) : 0}% Collected
          </span>
        </div>
      </div>

      {/* Legend below chart */}
      <div className="mt-3 flex w-full justify-around border-t border-slate-100 pt-2 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          <span className="text-slate-500">Collected:</span>
          <b className="font-mono text-slate-800">{inr(paid)}</b>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="text-slate-500">Pending:</span>
          <b className="font-mono text-slate-800">{inr(pending)}</b>
        </div>
      </div>
    </div>
  );
}