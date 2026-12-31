import React, { useEffect, useMemo, useState, useCallback } from "react";
import { FeeDonut } from "./AnalyticsCharts.jsx";
import {
  AlertTriangle,
  Cake,
  CalendarDays,
  Clock,
  CreditCard,
  GraduationCap,
  LifeBuoy,
  Moon,
  Plus,
  Receipt,
  School,
  Sun,
  Sunrise,
  Sunset,
  UserRound,
  Users,
  Wallet,
  Briefcase,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api.js";
import useLiveDashboard from "./useLiveDashboard.jsx";
import { fetchDashboard as defaultFetchDashboard } from "./dashboardApi.jsx";

/* ------------------------------------------------------------------ */
/*  Theme Settings                                                    */
/* ------------------------------------------------------------------ */

const DEFAULT_THEME = {
  sidebar_bg: "#151b28",
  sidebar_text: "#E2E8F0",
  accent_color: "#f2a900",
  card_border_radius: "1rem",
  compact_mode: 0,
};

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RADIUS_RE = /^\d+(\.\d+)?(px|rem|em)$/;

function normalizeTheme(raw = {}) {
  const color = (v, fallback) => (typeof v === "string" && HEX_RE.test(v.trim()) ? v.trim() : fallback);
  const radius =
    typeof raw.card_border_radius === "string" && RADIUS_RE.test(raw.card_border_radius.trim())
      ? raw.card_border_radius.trim()
      : DEFAULT_THEME.card_border_radius;
  return {
    sidebar_bg: color(raw.sidebar_bg, DEFAULT_THEME.sidebar_bg),
    sidebar_text: color(raw.sidebar_text, DEFAULT_THEME.sidebar_text),
    accent_color: color(raw.accent_color, DEFAULT_THEME.accent_color),
    card_border_radius: radius,
    compact_mode: Number(raw.compact_mode) ? 1 : 0,
  };
}

function luminance(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const readableOn = (hex) => (luminance(hex) > 0.45 ? "#0F1B2D" : "#FFFFFF");

function useBranchTheme(branchId) {
  const [theme, setTheme] = useState(DEFAULT_THEME);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_BASE_URL}/theme_settings.php?branch_id=${branchId}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "success" && data.data) setTheme(normalizeTheme(data.data));
      })
      .catch(() => {});

    const onThemeUpdated = (e) => {
      if (e.detail) setTheme(normalizeTheme(e.detail));
    };
    window.addEventListener("theme_updated", onThemeUpdated);

    return () => {
      controller.abort();
      window.removeEventListener("theme_updated", onThemeUpdated);
    };
  }, [branchId]);

  return theme;
}

function buildThemeVars(theme) {
  const primary = theme.sidebar_bg;
  const accent = theme.accent_color;
  const compact = theme.compact_mode === 1;
  return {
    "--dv-primary": primary,
    "--dv-on-primary": readableOn(primary),
    "--dv-accent": accent,
    "--dv-on-accent": readableOn(accent),
    "--dv-brand-text": luminance(primary) > 0.6 ? "#0F1B2D" : primary,
    "--dv-radius": theme.card_border_radius,
    "--dv-pad": compact ? "1rem" : "1.5rem",
    "--dv-hero-pad": compact ? "1.25rem" : "2.25rem",
  };
}

/* ------------------------------------------------------------------ */
/*  Styles                                                            */
/* ------------------------------------------------------------------ */

const THEME_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Instrument+Sans:wght@400;500;600;700&display=swap');

.dv-root { font-family: 'Instrument Sans', ui-sans-serif, system-ui, sans-serif; color: #0F1B2D; }
.dv-display { font-family: 'Fraunces', Georgia, 'Times New Roman', serif; font-feature-settings: 'lnum' 1; letter-spacing: -0.02em; }

.dv-card  { background: #fff; border-radius: var(--dv-radius); padding: var(--dv-pad); box-shadow: 0 0 0 1px #E3E8EF; }
.dv-band  { border-radius: var(--dv-radius); background: #E3E8EF; box-shadow: 0 0 0 1px #E3E8EF; overflow: hidden; }
.dv-cell  { background: #fff; padding: var(--dv-pad); }
.dv-inner { border-radius: calc(var(--dv-radius) * 0.75); }
.dv-tile  { border-radius: calc(var(--dv-radius) * 0.6); }

.dv-hero {
  position: relative; overflow: hidden;
  background-color: var(--dv-primary); color: var(--dv-on-primary);
  border-radius: calc(var(--dv-radius) * 1.6); padding: var(--dv-hero-pad);
  background-image: radial-gradient(circle at 100% 0%,
    transparent 0 120px, color-mix(in srgb, var(--dv-on-primary) 9%, transparent) 121px 122px,
    transparent 123px 190px, color-mix(in srgb, var(--dv-on-primary) 7%, transparent) 191px 192px,
    transparent 193px 260px, color-mix(in srgb, var(--dv-on-primary) 5%, transparent) 261px 262px,
    transparent 263px);
}
.dv-glass {
  background: color-mix(in srgb, var(--dv-on-primary) 12%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dv-on-primary) 22%, transparent);
}
.dv-glass-deep {
  background: color-mix(in srgb, var(--dv-on-primary) 10%, var(--dv-primary));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dv-on-primary) 14%, transparent);
}
.dv-accent-badge { background: var(--dv-accent); color: var(--dv-on-accent); }
.dv-accent-text  { color: var(--dv-accent); }
.dv-brand-text   { color: var(--dv-brand-text); }
.dv-tint-primary { background: color-mix(in srgb, var(--dv-primary) 10%, #fff); color: var(--dv-brand-text); }
.dv-tint-accent  { background: color-mix(in srgb, var(--dv-accent) 22%, #fff); color: color-mix(in srgb, var(--dv-accent) 45%, #000); }
.dv-focus:focus-visible { outline: 2px solid var(--dv-accent); outline-offset: 2px; }

.dv-scroll::-webkit-scrollbar { width: 6px; }
.dv-scroll::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 999px; }

@keyframes dv-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.dv-rise { animation: dv-rise .6s cubic-bezier(.2,.7,.2,1) both; }
@media (prefers-reduced-motion: reduce) { .dv-rise { animation: none; } }
`;

/* ------------------------------ Helpers ---------------------------------- */

const GREETINGS = {
  morning: { text: "Good morning", note: "A fresh day at school. Here is where things stand.", Icon: Sunrise },
  afternoon: { text: "Good afternoon", note: "Halfway through the day. Here is the latest.", Icon: Sun },
  evening: { text: "Good evening", note: "The day is winding down. Here is how it went.", Icon: Sunset },
  night: { text: "Good night", note: "Working late? Here is today's summary.", Icon: Moon },
};

function getPeriod(date) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 21) return "evening";
  return "night";
}

function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function getFirstName(user) {
  const raw =
    user?.name ||
    user?.full_name ||
    user?.username ||
    (user?.email ? user.email.split("@")[0] : "");
  return raw ? String(raw).trim().split(/\s+/)[0] : "";
}

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const TINT_CLASS = {
  primary: "dv-tint-primary",
  accent: "dv-tint-accent",
  rose: "bg-[#FBE6E6] text-[#A12B3A]",
};

function StatCard({ tint, Icon, label, value, valueSmall, footer }) {
  return (
    <div className="dv-cell flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p
            className={`dv-display dv-brand-text mt-2 truncate font-semibold ${
              valueSmall ? "text-2xl leading-[2.75rem]" : "text-[2.75rem] leading-none"
            }`}
            title={typeof value === "string" ? value : undefined}
          >
            {value}
          </p>
        </div>
        <div className={`dv-tile flex h-10 w-10 shrink-0 items-center justify-center ${TINT_CLASS[tint]}`}>
          <Icon size={19} aria-hidden="true" />
        </div>
      </div>
      <div className="mt-5 flex items-center gap-4 text-xs text-slate-500">{footer}</div>
    </div>
  );
}

function Section({ title, Icon, iconClass = "dv-tint-primary", aside, className = "", children }) {
  return (
    <section className={`dv-card flex flex-col ${className}`}>
      <header className="mb-5 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-base font-semibold text-[#0F1B2D]">
          {Icon && (
            <span className={`dv-tile flex h-8 w-8 items-center justify-center ${iconClass}`}>
              <Icon size={16} aria-hidden="true" />
            </span>
          )}
          {title}
        </h2>
        {aside}
      </header>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function EmptyState({ Icon, title, hint }) {
  return (
    <div className="dv-inner flex h-44 flex-col items-center justify-center bg-slate-50 px-4 text-center ring-1 ring-inset ring-slate-100">
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 ring-1 ring-slate-200">
        <Icon size={18} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-slate-600">{title}</p>
      {hint && <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-slate-400">{hint}</p>}
    </div>
  );
}

function Pill({ tone = "slate", children }) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    orange: "bg-orange-50 text-orange-700 ring-orange-100",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
}

const ATTENDANCE_PARTS = [
  { key: "present", label: "Present", bar: "bg-emerald-500", dot: "bg-emerald-500" },
  { key: "late", label: "Late or half-day", bar: "bg-amber-400", dot: "bg-amber-400" },
  { key: "leave", label: "On leave", bar: "bg-sky-400", dot: "bg-sky-400" },
  { key: "absent", label: "Absent", bar: "bg-rose-400", dot: "bg-rose-400" },
];

function AttendanceOverview({ data }) {
  const today = data?.today || {};
  const counts = {
    present: Number(today.present || 0),
    late: Number(today.late || today.half_day || 0),
    leave: Number(today.leave || 0),
    absent: Number(today.absent || 0),
  };
  const total = counts.present + counts.late + counts.leave + counts.absent;
  const attended = counts.present + counts.late;
  const pct = total ? Math.round((attended / total) * 100) : 0;

  const days = data?.last_7_days || [];
  const maxDay = Math.max(1, ...days.map((d) => Number(d.present || 0) + Number(d.absent || 0)));

  if (total === 0 && days.length === 0) {
    return (
      <EmptyState
        Icon={Users}
        title="Attendance has not been marked today"
        hint="Save attendance in the Class Register or with Smart Card and today's numbers appear here."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      <div>
        <div className="flex items-baseline gap-3">
          <span className="dv-display dv-brand-text text-6xl font-semibold leading-none tabular-nums">
            {pct}
            <span className="text-3xl text-slate-400">%</span>
          </span>
          <span className="text-sm text-slate-500">
            attended today
            <span className="block text-xs text-slate-400 tabular-nums">
              {attended} of {total} students
            </span>
          </span>
        </div>

        <div className="mt-6 flex h-2.5 gap-1" aria-hidden="true">
          {ATTENDANCE_PARTS.map((p) =>
            counts[p.key] > 0 ? (
              <div
                key={p.key}
                className={`${p.bar} rounded-full transition-all duration-500`}
                style={{ width: `${(counts[p.key] / total) * 100}%` }}
              />
            ) : null
          )}
          {total === 0 && <div className="w-full rounded-full bg-slate-100" />}
        </div>

        <dl className="mt-5 divide-y divide-slate-100">
          {ATTENDANCE_PARTS.map((p) => (
            <div key={p.key} className="flex items-center justify-between py-2.5">
              <dt className="flex items-center gap-2.5 text-sm text-slate-600">
                <span className={`h-2.5 w-2.5 rounded-full ${p.dot}`} />
                {p.label}
              </dt>
              <dd className="flex items-baseline gap-2 tabular-nums">
                <span className="text-xs text-slate-400">
                  {total ? Math.round((counts[p.key] / total) * 100) : 0}%
                </span>
                <span className="w-8 text-right text-base font-semibold text-[#0F1B2D]">{counts[p.key]}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="dv-inner bg-slate-50 p-5 ring-1 ring-inset ring-slate-100">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-700">Last 7 days</p>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Present
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-400" />
              Absent
            </span>
          </div>
        </div>
        {days.length > 0 ? (
          <div className="flex h-44 items-end gap-2.5">
            {days.map((d, i) => {
              const present = Number(d.present || 0);
              const absent = Number(d.absent || 0);
              const dayTotal = present + absent;
              const dateObj = new Date(d.date);
              const dayLabel = isNaN(dateObj) ? d.date : dateObj.toLocaleDateString("en-IN", { weekday: "short" });
              const isLast = i === days.length - 1;

              return (
                <div key={d.date || i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <div
                    className={`flex w-full flex-col justify-end gap-0.5 overflow-hidden rounded-lg ${
                      isLast ? "" : "opacity-60"
                    }`}
                    style={{ height: `${(dayTotal / maxDay) * 100}%`, minHeight: 6 }}
                    title={`${d.date}: ${present} present, ${absent} absent`}
                  >
                    <div className="rounded-sm bg-rose-400 transition-all duration-500" style={{ flexGrow: absent }} />
                    <div className="rounded-sm bg-emerald-500 transition-all duration-500" style={{ flexGrow: present }} />
                  </div>
                  <span className={`text-[11px] ${isLast ? "dv-brand-text font-bold" : "font-medium text-slate-400"}`}>
                    {dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-44 items-center justify-center rounded-xl text-xs text-slate-400">
            No weekly history recorded yet
          </div>
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton({ themeVars }) {
  return (
    <div
      className="dv-root space-y-6 animate-pulse motion-reduce:animate-none"
      style={themeVars}
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      <style>{THEME_CSS}</style>
      <div className="dv-card h-56 !bg-slate-200 !p-0" style={{ borderRadius: "calc(var(--dv-radius) * 1.6)" }} />
      <div className="dv-card h-36 !bg-slate-200 !p-0" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="dv-card h-72 !bg-slate-200 !p-0 lg:col-span-2" />
        <div className="dv-card h-72 !bg-slate-200 !p-0" />
      </div>
    </div>
  );
}

const LIVE_STYLES = {
  live: { dot: "bg-emerald-400", ping: true, label: "Live" },
  connecting: { dot: "bg-amber-400", ping: false, label: "Connecting" },
  paused: { dot: "bg-slate-400", ping: false, label: "Paused" },
  error: { dot: "bg-rose-400", ping: false, label: "Reconnecting" },
};

function LiveBadge({ status }) {
  const s = LIVE_STYLES[status];
  if (!s) return null;
  return (
    <span className="dv-glass inline-flex items-center gap-2 rounded-full px-3 py-1">
      <span className="relative flex h-2 w-2">
        {s.ping && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 motion-reduce:animate-none ${s.dot}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${s.dot}`} />
      </span>
      {s.label}
    </span>
  );
}

function HeroFigure({ Icon, label, value }) {
  return (
    <div className="dv-glass-deep dv-inner px-5 py-4">
      <p className="flex items-center gap-2 text-xs opacity-70">
        <Icon size={14} aria-hidden="true" />
        {label}
      </p>
      <p className="dv-display mt-2 text-3xl font-semibold leading-none tabular-nums">{value}</p>
    </div>
  );
}

/* --------------------------------- Page ---------------------------------- */

export default function DashboardView({
  dashboardData: initialData,
  user,
  activeSession,
  activeSessionName,
  fetchDashboard = defaultFetchDashboard,
  refreshMs = 5000,
}) {
  const currentSessionId = activeSession?.id || user?.session_id || "";
  const branchId = user?.branch_id || 1;
  const displayedSessionName =
    activeSessionName ||
    activeSession?.session_name ||
    user?.session_name ||
    "2026-27";

  const theme = useBranchTheme(branchId);
  const themeVars = useMemo(() => buildThemeVars(theme), [theme]);

  const sessionFetchDashboard = useCallback(
    (signal) => {
      return fetchDashboard({
        signal,
        sessionId: activeSession?.id || "",
        sessionName: activeSessionName || activeSession?.session_name || "",
      });
    },
    [fetchDashboard, activeSession?.id, activeSessionName, activeSession?.session_name]
  );

  const { data: dashboardData, status, error } = useLiveDashboard({
    fetchDashboard: sessionFetchDashboard,
    initialData,
    intervalMs: refreshMs,
  });

  const metrics = dashboardData?.metrics || {};
  const birthdaysToday = metrics.birthdays_today || [];
  const recentFees = metrics.recent_fees || [];

  // Direct sync fallback for Today's Expenses:
  const [directExpenses, setDirectExpenses] = useState([]);
  useEffect(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    fetch(
      `${API_BASE_URL}/expense.php?action=list_expenses&branch_id=${branchId}&session_id=${currentSessionId}&from_date=${todayStr}&to_date=${todayStr}`,
      { headers: { "X-Session-Id": String(currentSessionId) } }
    )
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "success" && Array.isArray(data.data)) {
          setDirectExpenses(data.data);
        }
      })
      .catch(() => {});
  }, [branchId, currentSessionId]);

  // Direct sync fallback for Employee Counts:
  const [directEmployees, setDirectEmployees] = useState([]);
  useEffect(() => {
    fetch(`${API_BASE_URL}/employee_action.php?action=list&branch_id=${branchId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "success" && Array.isArray(data.data)) {
          setDirectEmployees(data.data);
        }
      })
      .catch(() => {});
  }, [branchId]);

  // Compute live employee figures
  const totalEmployeesCount = useMemo(() => {
    if (metrics.total_employees && Number(metrics.total_employees) > 0) {
      return Number(metrics.total_employees);
    }
    return directEmployees.length;
  }, [metrics.total_employees, directEmployees]);

  const activeEmployeesCount = useMemo(() => {
    if (metrics.active_employees !== undefined && Number(metrics.active_employees) > 0) {
      return Number(metrics.active_employees);
    }
    if (directEmployees.length > 0) {
      return directEmployees.filter((e) => e.status === "Active").length;
    }
    return totalEmployeesCount;
  }, [metrics.active_employees, directEmployees, totalEmployeesCount]);

  // Merge expenses from dashboard metrics and direct expense records
  const todayExpenses = useMemo(() => {
    if (metrics.today_expenses && metrics.today_expenses.length > 0) {
      return metrics.today_expenses;
    }
    return directExpenses;
  }, [metrics.today_expenses, directExpenses]);

  const feeCollection = metrics.fee_collection || {};
  const totalPaidSession = Number(feeCollection.total_collected ?? metrics.fee_summary?.paid ?? 0);
  const totalDueSession = Number(feeCollection.total_due ?? metrics.fee_summary?.pending ?? 0);
  const totalFeeDemand = totalPaidSession + totalDueSession;

  const feeSummary = {
    paid: totalPaidSession,
    pending: totalDueSession,
    demand: totalFeeDemand,
  };

  const branchName = dashboardData?.current_branch?.name || user?.branch_name || "";

  const now = useNow(1000);
  const greeting = GREETINGS[getPeriod(now)];
  const firstName = getFirstName(user);

  const dateLabel = now.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeLabel = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  const totalFeesToday = Number(feeCollection.today ?? 0);

  const totalExpenses = useMemo(
    () => todayExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [todayExpenses]
  );

  const birthdayNote =
    birthdaysToday.length > 0
      ? `${birthdaysToday.length} ${
          birthdaysToday.length === 1 ? "student is" : "students are"
        } celebrating a birthday today.`
      : greeting.note;

  if (!dashboardData) {
    if (status === "error") {
      return (
        <div
          className="dv-root flex flex-col items-center bg-rose-50 p-10 text-center ring-1 ring-rose-200"
          style={{ ...themeVars, borderRadius: "var(--dv-radius)" }}
        >
          <style>{THEME_CSS}</style>
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white text-rose-500 ring-1 ring-rose-200">
            <AlertTriangle size={22} aria-hidden="true" />
          </span>
          <h2 className="text-base font-semibold text-rose-900">The dashboard could not be loaded</h2>
          <p className="mt-1 max-w-md text-sm text-rose-700">
            {error?.message || "Check your connection and try again."}
          </p>
        </div>
      );
    }
    return <DashboardSkeleton themeVars={themeVars} />;
  }

  return (
    <div className="dv-root space-y-6" style={themeVars}>
      <style>{THEME_CSS}</style>

      {/* Hero */}
      <div className="dv-hero dv-rise">
        <greeting.Icon
          size={160}
          strokeWidth={0.75}
          className="pointer-events-none absolute -bottom-8 right-8 hidden opacity-10 md:block"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
              <span className="dv-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                <CalendarDays size={14} aria-hidden="true" />
                {dateLabel}
              </span>
              <span className="dv-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 tabular-nums">
                <Clock size={14} aria-hidden="true" />
                {timeLabel}
              </span>
              <LiveBadge status={status} />
            </div>

            <h1 className="dv-display flex items-center gap-3 text-4xl font-semibold sm:text-5xl">
              <greeting.Icon size={36} className="dv-accent-text shrink-0" aria-hidden="true" />
              <span>
                {greeting.text}
                {firstName ? `, ${firstName}` : ""}
              </span>
            </h1>

            <p className="mt-3 text-base opacity-85">{birthdayNote}</p>

            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-2 opacity-80">
                <School size={15} aria-hidden="true" />
                {branchName || "Your school"}
              </span>
              <span className="dv-accent-badge inline-flex items-center rounded-full px-3 py-1 text-xs font-bold">
                Academic year {displayedSessionName}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 xl:min-w-[620px]">
            <HeroFigure Icon={Wallet} label="Fees collected today" value={inr(totalFeesToday)} />
            <HeroFigure Icon={Receipt} label="Spent today" value={inr(totalExpenses)} />
            <HeroFigure Icon={Briefcase} label="Active Employees" value={activeEmployeesCount} />
            <HeroFigure Icon={Cake} label="Birthdays today" value={birthdaysToday.length} />
          </div>
        </div>
      </div>

      {/* Key metrics: one joined band */}
      <div className="dv-band grid grid-cols-1 gap-px sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tint="primary"
          Icon={GraduationCap}
          label="Total students"
          value={metrics.total_students || 0}
          footer={
            <>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                {metrics.male_students || 0} boys
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                <span className="h-2 w-2 rounded-full bg-pink-400" />
                {metrics.female_students || 0} girls
              </span>
            </>
          }
        />
        <StatCard
          tint="accent"
          Icon={Users}
          label="Total employees"
          value={totalEmployeesCount}
          footer={
            <div className="flex items-center justify-between w-full">
              <span className="font-medium text-slate-700">{activeEmployeesCount} active on payroll</span>
              {totalEmployeesCount - activeEmployeesCount > 0 && (
                <span className="text-slate-400">({totalEmployeesCount - activeEmployeesCount} inactive)</span>
              )}
            </div>
          }
        />
        <StatCard
          tint="rose"
          Icon={LifeBuoy}
          label="Open tickets"
          value={metrics.pending_tickets || 0}
          footer={
            <>
              <span>{metrics.pending_tickets || 0} pending</span>
              <button
                type="button"
                className="dv-focus ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-rose-700 transition-colors hover:bg-rose-50"
              >
                <Plus size={13} aria-hidden="true" />
                New ticket
              </button>
            </>
          }
        />
        <StatCard
          tint="primary"
          Icon={School}
          label="Branch"
          value={branchName || "—"}
          valueSmall
          footer={<span>Session {displayedSessionName} is active</span>}
        />
      </div>

      {/* Attendance and birthdays */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Section title="Student attendance" Icon={Users} className="lg:col-span-2">
          <AttendanceOverview data={metrics.attendance} />
        </Section>

        <Section
          title="Birthdays today"
          Icon={Cake}
          iconClass="bg-rose-50 text-rose-500"
          aside={birthdaysToday.length > 0 && <Pill tone="rose">{birthdaysToday.length}</Pill>}
        >
          {birthdaysToday.length > 0 ? (
            <ul className="dv-scroll -mx-2 max-h-72 space-y-1 overflow-y-auto px-2">
              {birthdaysToday.map((b) => (
                <li
                  key={b.id}
                  className="dv-tile flex items-center gap-3 p-2.5 transition-colors hover:bg-rose-50/60"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-rose-50 text-rose-500 shadow-[0_0_0_1px_#FECDD3] ring-2 ring-white">
                    {b.student_photo ? (
                      <img src={`${API_BASE_URL}/${b.student_photo}`} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <UserRound size={19} aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#0F1B2D]">{b.name}</p>
                    <p className="truncate text-xs text-slate-500">Father: {b.father_name || "Not added"}</p>
                  </div>
                  <span aria-label="Birthday" className="shrink-0 text-lg">
                    🎉
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState Icon={Cake} title="No birthdays today" hint="Students with a birthday today will show up here." />
          )}
        </Section>
      </div>

      {/* Finance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Section title="Fee summary" Icon={Wallet}>
          <div className="space-y-5">
            <FeeDonut summary={feeSummary} />
            <div className="grid grid-cols-2 gap-3">
              <div className="dv-inner bg-emerald-50 p-3.5 ring-1 ring-inset ring-emerald-100">
                <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Collected
                </span>
                <span className="dv-display mt-1.5 block text-xl font-semibold tabular-nums text-emerald-800">
                  {inr(totalPaidSession)}
                </span>
              </div>
              <div className="dv-inner bg-rose-50 p-3.5 ring-1 ring-inset ring-rose-100">
                <span className="flex items-center gap-1.5 text-xs font-medium text-rose-800">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  Pending due
                </span>
                <span className="dv-display mt-1.5 block text-xl font-semibold tabular-nums text-rose-700">
                  {inr(totalDueSession)}
                </span>
              </div>
            </div>
          </div>
        </Section>

        <Section
          title="Fees collected today"
          Icon={CreditCard}
          iconClass="bg-emerald-50 text-emerald-600"
          aside={<Pill tone="emerald">{inr(totalFeesToday)}</Pill>}
        >
          {recentFees.length > 0 ? (
            <ul className="dv-scroll -mx-2 max-h-72 space-y-1 overflow-y-auto px-2">
              {recentFees.map((f) => {
                const paid = Number(f.paid_amount ?? f.amount_paid ?? 0);
                const due = Number(f.due_amount ?? 0);
                return (
                  <li
                    key={f.id}
                    className="dv-tile flex items-center justify-between gap-3 p-2.5 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="dv-tile flex h-10 w-10 shrink-0 items-center justify-center bg-emerald-50 text-emerald-600">
                        <CreditCard size={17} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F1B2D]">{f.student_name || "Student"}</p>
                        <p className="truncate text-xs text-slate-500">
                          {f.payment_date} • {f.receipt_no || "Receipt"}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block text-sm font-bold tabular-nums text-emerald-700">+{inr(paid)}</span>
                      {due > 0 && (
                        <span className="block text-[11px] font-semibold tabular-nums text-rose-600">
                          Due {inr(due)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              Icon={CreditCard}
              title="No fees collected yet today"
              hint="New payments will appear here as they are recorded."
            />
          )}
        </Section>

        <Section
          title="Today's expenses"
          Icon={Receipt}
          iconClass="bg-orange-50 text-orange-500"
          aside={todayExpenses.length > 0 && <Pill tone="orange">{inr(totalExpenses)}</Pill>}
        >
          {todayExpenses.length > 0 ? (
            <ul className="dv-scroll -mx-2 max-h-72 space-y-1 overflow-y-auto px-2">
              {todayExpenses.map((exp) => {
                const title = exp.expense_title || exp.type_name || exp.voucher_no || "Expense voucher";
                const payee = exp.payee_name ? ` • To: ${exp.payee_name}` : "";
                const mode = exp.payment_mode ? ` (${exp.payment_mode})` : "";

                return (
                  <li
                    key={exp.id}
                    className="dv-tile flex items-center justify-between gap-3 p-2.5 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="dv-tile flex h-10 w-10 shrink-0 items-center justify-center bg-orange-50 text-orange-500">
                        <Receipt size={17} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F1B2D]">{title}</p>
                        <p className="truncate text-xs text-slate-500">
                          {exp.expense_date}
                          {payee}
                          {mode}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-orange-700">−{inr(exp.amount)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState Icon={Receipt} title="No expenses recorded today" hint="Expenses added today will appear here." />
          )}
        </Section>
      </div>
    </div>
  );
}