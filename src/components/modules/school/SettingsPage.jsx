import React, { useState, useEffect } from "react";
import {
  Palette,
  Check,
  Save,
  RotateCcw,
  Sparkles,
  Layout,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Loader2,
  SlidersHorizontal,
  Building2,
  Calendar,
  Layers
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const PRESET_THEMES = [
  {
    name: "Navy Classic",
    sidebar_bg: "#17264A",
    sidebar_text: "#E2E8F0",
    accent_color: "#F2A900",
    header_bg: "#FFFFFF",
    app_bg: "#F8FAFC",
    card_border_radius: "1rem"
  },
  {
    name: "Emerald Executive",
    sidebar_bg: "#064E3B",
    sidebar_text: "#ECFDF5",
    accent_color: "#10B981",
    header_bg: "#FFFFFF",
    app_bg: "#F0FDF4",
    card_border_radius: "0.75rem"
  },
  {
    name: "Royal Crimson",
    sidebar_bg: "#4C0519",
    sidebar_text: "#FFF1F2",
    accent_color: "#E11D48",
    header_bg: "#FFFFFF",
    app_bg: "#FFF5F5",
    card_border_radius: "1rem"
  },
  {
    name: "Midnight Obsidian",
    sidebar_bg: "#0F172A",
    sidebar_text: "#E2E8F0",
    accent_color: "#38BDF8",
    header_bg: "#1E293B",
    app_bg: "#0B0F19",
    card_border_radius: "0.5rem"
  },
  {
    name: "Slate Minimal",
    sidebar_bg: "#1E293B",
    sidebar_text: "#F8FAFC",
    accent_color: "#6366F1",
    header_bg: "#FFFFFF",
    app_bg: "#F1F5F9",
    card_border_radius: "1.25rem"
  }
];

export default function SettingsPage({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [themeForm, setThemeForm] = useState({
    preset_name: "Navy Classic",
    sidebar_bg: "#17264A",
    sidebar_text: "#E2E8F0",
    accent_color: "#F2A900",
    header_bg: "#FFFFFF",
    app_bg: "#F8FAFC",
    card_border_radius: "1rem",
    compact_mode: 0
  });

  // Apply CSS custom properties dynamically to the document root
  const applyLiveCssVariables = (settings) => {
    const root = document.documentElement;
    root.style.setProperty("--sidebar-bg", settings.sidebar_bg);
    root.style.setProperty("--sidebar-text", settings.sidebar_text);
    root.style.setProperty("--accent-color", settings.accent_color);
    root.style.setProperty("--header-bg", settings.header_bg);
    root.style.setProperty("--app-bg", settings.app_bg);
    root.style.setProperty("--card-radius", settings.card_border_radius);
  };

  const loadThemeSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/theme_settings.php?branch_id=${branchId}`);
      const data = await res.json();
      if (data.status === "success" && data.data) {
        setThemeForm({
          preset_name: data.data.preset_name || "Custom",
          sidebar_bg: data.data.sidebar_bg || "#17264A",
          sidebar_text: data.data.sidebar_text || "#E2E8F0",
          accent_color: data.data.accent_color || "#F2A900",
          header_bg: data.data.header_bg || "#FFFFFF",
          app_bg: data.data.app_bg || "#F8FAFC",
          card_border_radius: data.data.card_border_radius || "1rem",
          compact_mode: Number(data.data.compact_mode) || 0
        });
        applyLiveCssVariables(data.data);
      } else {
        applyLiveCssVariables(PRESET_THEMES[0]);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load branch theme settings." });
      applyLiveCssVariables(PRESET_THEMES[0]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadThemeSettings();
  }, [branchId]);

  const handleApplyPreset = (preset) => {
    const updated = {
      ...themeForm,
      preset_name: preset.name,
      sidebar_bg: preset.sidebar_bg,
      sidebar_text: preset.sidebar_text,
      accent_color: preset.accent_color,
      header_bg: preset.header_bg,
      app_bg: preset.app_bg,
      card_border_radius: preset.card_border_radius
    };
    setThemeForm(updated);
    applyLiveCssVariables(updated);
  };

  const handleFieldChange = (field, value) => {
    const updated = {
      ...themeForm,
      preset_name: "Custom",
      [field]: value
    };
    setThemeForm(updated);
    applyLiveCssVariables(updated);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await fetch(`${API_BASE_URL}/theme_settings.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_id: branchId,
          ...themeForm,
          updated_by: authUser.name || "Admin"
        })
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        window.dispatchEvent(new CustomEvent("theme_updated", { detail: themeForm }));
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to persist workspace theme." });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    handleApplyPreset(PRESET_THEMES[0]);
  };

  return (
    <div className="flex h-full flex-col space-y-3 p-1 font-sans text-slate-800 text-xs">
      {/* Alert Notifications */}
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-2.5 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })} className="text-slate-400">
            ×
          </button>
        </div>
      )}

      {/* Top Banner Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: themeForm.sidebar_bg }}
          >
            <Palette size={20} style={{ color: themeForm.accent_color }} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">System Workspace Theme Settings</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Configure persistent institutional branding, navigation colors, and dashboard surface geometry
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Reset Default</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="flex items-center gap-1.5 rounded-xl text-white px-5 py-1.5 font-bold shadow hover:opacity-90 cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: themeForm.sidebar_bg }}
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Save Settings</span>
          </button>
        </div>
      </div>

      {/* Scope Details Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <Calendar size={15} className="text-[#f2a900]" />
          <div>
            <span className="text-[10px] text-slate-400 block uppercase font-bold">Active Academic Session</span>
            <span className="text-xs font-semibold text-slate-800">
              {activeSession?.session_name || "Current Academic Cycle"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <Building2 size={15} className="text-indigo-600" />
          <div>
            <span className="text-[10px] text-slate-400 block uppercase font-bold">Assigned Institution Branch</span>
            <span className="text-xs font-semibold text-slate-800">Branch #{branchId}</span>
          </div>
        </div>
      </div>

      {/* Main Studio Work Area */}
      {loading ? (
        <div className="flex flex-1 items-center justify-center p-12 text-slate-400">
          <Loader2 size={24} className="animate-spin mb-2" style={{ color: themeForm.sidebar_bg }} />
          <span className="ml-2">Loading branch workspace configurations...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 overflow-hidden">
          {/* Controls Form Column */}
          <div className="lg:col-span-7 space-y-3 overflow-y-auto pr-1">
            {/* Presets List */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                <Sparkles size={15} className="text-amber-500" />
                <span>Curated Color Palettes</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PRESET_THEMES.map((preset) => {
                  const isSelected = themeForm.preset_name === preset.name;
                  return (
                    <div
                      key={preset.name}
                      onClick={() => handleApplyPreset(preset)}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? "border-slate-800 bg-slate-50 ring-2 ring-slate-800/10 shadow-xs"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex -space-x-1.5">
                          <span
                            className="h-5 w-5 rounded-full border-2 border-white shadow-xs"
                            style={{ backgroundColor: preset.sidebar_bg }}
                          />
                          <span
                            className="h-5 w-5 rounded-full border-2 border-white shadow-xs"
                            style={{ backgroundColor: preset.accent_color }}
                          />
                          <span
                            className="h-5 w-5 rounded-full border-2 border-white shadow-xs"
                            style={{ backgroundColor: preset.app_bg }}
                          />
                        </div>
                        <div>
                          <b className="text-xs text-slate-900 block">{preset.name}</b>
                          <span className="text-[9.5px] text-slate-400">Institutional Palette</span>
                        </div>
                      </div>
                      {isSelected && <Check size={15} className="text-slate-900" />}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Granular Color Tuning */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                <Sliders size={15} className="text-indigo-600" />
                <span>Custom Element Styling</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-600 block">Sidebar Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={themeForm.sidebar_bg}
                      onChange={(e) => handleFieldChange("sidebar_bg", e.target.value)}
                      className="h-8 w-8 rounded-lg cursor-pointer border border-slate-200"
                    />
                    <input
                      type="text"
                      value={themeForm.sidebar_bg}
                      onChange={(e) => handleFieldChange("sidebar_bg", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px] uppercase bg-white outline-none"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-600 block">Accent / Highlight</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={themeForm.accent_color}
                      onChange={(e) => handleFieldChange("accent_color", e.target.value)}
                      className="h-8 w-8 rounded-lg cursor-pointer border border-slate-200"
                    />
                    <input
                      type="text"
                      value={themeForm.accent_color}
                      onChange={(e) => handleFieldChange("accent_color", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px] uppercase bg-white outline-none"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-600 block">App Background</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={themeForm.app_bg}
                      onChange={(e) => handleFieldChange("app_bg", e.target.value)}
                      className="h-8 w-8 rounded-lg cursor-pointer border border-slate-200"
                    />
                    <input
                      type="text"
                      value={themeForm.app_bg}
                      onChange={(e) => handleFieldChange("app_bg", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px] uppercase bg-white outline-none"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-600 block">Header Background</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={themeForm.header_bg}
                      onChange={(e) => handleFieldChange("header_bg", e.target.value)}
                      className="h-8 w-8 rounded-lg cursor-pointer border border-slate-200"
                    />
                    <input
                      type="text"
                      value={themeForm.header_bg}
                      onChange={(e) => handleFieldChange("header_bg", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px] uppercase bg-white outline-none"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-600 block">Sidebar Text</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={themeForm.sidebar_text}
                      onChange={(e) => handleFieldChange("sidebar_text", e.target.value)}
                      className="h-8 w-8 rounded-lg cursor-pointer border border-slate-200"
                    />
                    <input
                      type="text"
                      value={themeForm.sidebar_text}
                      onChange={(e) => handleFieldChange("sidebar_text", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px] uppercase bg-white outline-none"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-600 block">Display Density</span>
                  <div className="pt-1">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={themeForm.compact_mode === 1}
                        onChange={(e) => handleFieldChange("compact_mode", e.target.checked ? 1 : 0)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-0"
                      />
                      <span>Compact Mode</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Corner Radius Controls */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                <SlidersHorizontal size={15} className="text-emerald-600" />
                <span>Card Geometry & Border Radius</span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: "Sharp", radius: "0.25rem" },
                  { label: "Modern", radius: "0.75rem" },
                  { label: "Curved", radius: "1rem" },
                  { label: "Pill / Soft", radius: "1.5rem" }
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => handleFieldChange("card_border_radius", opt.radius)}
                    className={`py-2 text-center rounded-xl border font-bold transition-all cursor-pointer ${
                      themeForm.card_border_radius === opt.radius
                        ? "border-slate-800 bg-slate-900 text-white shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Live Visual Preview Mockup */}
          <div className="lg:col-span-5 flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                <Layout size={15} style={{ color: themeForm.sidebar_bg }} />
                <span>Live Workspace Preview</span>
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[9.5px] font-mono text-slate-500">
                Preset: {themeForm.preset_name}
              </span>
            </div>

            <div
              className="flex-1 rounded-2xl border border-slate-300 p-2.5 overflow-hidden flex shadow-inner transition-colors duration-200 min-h-[300px]"
              style={{ backgroundColor: themeForm.app_bg }}
            >
              {/* Mock Sidebar */}
              <div
                className="w-28 rounded-xl p-2.5 flex flex-col justify-between transition-colors duration-200 shadow-sm"
                style={{ backgroundColor: themeForm.sidebar_bg, color: themeForm.sidebar_text }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 pb-2 border-b border-white/10">
                    <div
                      className="h-4 w-4 rounded-md flex items-center justify-center font-bold text-[8px]"
                      style={{ backgroundColor: themeForm.accent_color, color: "#111" }}
                    >
                      R
                    </div>
                    <span className="font-bold text-[9.5px] truncate">RDB ERP</span>
                  </div>

                  <div className="space-y-1">
                    <div
                      className="p-1 rounded text-[8px] font-bold flex items-center gap-1"
                      style={{ backgroundColor: "rgba(255,255,255,0.15)", color: themeForm.accent_color }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: themeForm.accent_color }} />
                      Dashboard
                    </div>
                    <div className="p-1 text-[8px] opacity-70">Students</div>
                    <div className="p-1 text-[8px] opacity-70">Fees & TC</div>
                    <div className="p-1 text-[8px] opacity-70">Scholar Folio</div>
                  </div>
                </div>

                <div className="text-[7.5px] opacity-50 truncate">Branch #{branchId}</div>
              </div>

              {/* Mock Main Dashboard Screen */}
              <div className="flex-1 pl-2.5 flex flex-col space-y-2">
                {/* Header Bar */}
                <div
                  className="h-7 rounded-lg px-2 flex items-center justify-between border border-slate-200/80 shadow-xs"
                  style={{ backgroundColor: themeForm.header_bg }}
                >
                  <span className="font-bold text-[8.5px] text-slate-800">
                    {activeSession?.session_name || "Academic Cycle"}
                  </span>
                  <div
                    className="h-4 w-4 rounded-full flex items-center justify-center text-[7px] text-white font-bold"
                    style={{ backgroundColor: themeForm.sidebar_bg }}
                  >
                    A
                  </div>
                </div>

                {/* Dashboard Widgets with Dynamic Border Radius */}
                <div className="grid grid-cols-2 gap-1.5 flex-1">
                  <div
                    className="p-2 border border-slate-200/80 bg-white shadow-xs flex flex-col justify-between"
                    style={{ borderRadius: themeForm.card_border_radius }}
                  >
                    <span className="text-[8px] text-slate-400">Total Admissions</span>
                    <b className="text-xs text-slate-900">1,248</b>
                    <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full w-2/3" style={{ backgroundColor: themeForm.accent_color }} />
                    </div>
                  </div>

                  <div
                    className="p-2 border border-slate-200/80 bg-white shadow-xs flex flex-col justify-between"
                    style={{ borderRadius: themeForm.card_border_radius }}
                  >
                    <span className="text-[8px] text-slate-400">Fee Clearance</span>
                    <b className="text-xs" style={{ color: themeForm.sidebar_bg }}>
                      94.2%
                    </b>
                    <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full w-4/5" style={{ backgroundColor: themeForm.sidebar_bg }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}