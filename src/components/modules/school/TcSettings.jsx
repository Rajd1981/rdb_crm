import React, { useState, useEffect } from "react";
import {
  Settings,
  Coins,
  Clock,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Wand2,
  GraduationCap
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function TcSettings({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [settingsList, setSettingsList] = useState([]);
  const [initialSettings, setInitialSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Bulk Apply Controls
  const [bulkFee, setBulkFee] = useState("200");
  const [bulkDays, setBulkDays] = useState("3");

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/tc_settings.php?branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setSettingsList(data.data || []);
        setInitialSettings(JSON.parse(JSON.stringify(data.data || [])));
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load TC settings." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error loading TC settings." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, [branchId, sessionId]);

  const handleItemChange = (classId, field, val) => {
    setSettingsList((prev) =>
      prev.map((item) =>
        item.class_id === classId ? { ...item, [field]: val } : item
      )
    );
  };

  // Quick apply same fee & duration to all classes
  const handleApplyToAll = () => {
    const feeVal = parseFloat(bulkFee) || 0;
    const daysVal = parseInt(bulkDays, 10) || 0;

    setSettingsList((prev) =>
      prev.map((item) => ({
        ...item,
        tc_fee: feeVal,
        prep_duration_days: daysVal
      }))
    );

    setFeedback({
      type: "success",
      message: `Applied ₹${feeVal.toFixed(2)} and ${daysVal} days duration to all classes. Click 'Save Changes' to commit.`
    });
  };

  const handleReset = () => {
    setSettingsList(JSON.parse(JSON.stringify(initialSettings)));
    setFeedback({ type: "", message: "" });
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await fetch(`${API_BASE_URL}/tc_settings.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "save_settings",
          branch_id: branchId,
          session_id: sessionId,
          settings: settingsList
        })
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setInitialSettings(JSON.parse(JSON.stringify(settingsList)));
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to save TC settings." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col space-y-3 p-2 text-slate-800 font-sans text-xs">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })} className="text-slate-400 hover:text-slate-600">
            ×
          </button>
        </div>
      )}

      {/* Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <Settings size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Transfer Certificate (TC) Settings</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Configure certificate charges and preparation timeline per class for Session: <b className="text-slate-800">{activeSession?.session_name || "Current"}</b>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving || settingsList.length === 0}
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            title="Reset Changes"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || settingsList.length === 0}
            className="flex items-center gap-1.5 rounded-xl bg-[#17264A] text-white px-5 py-2 font-bold shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Save Settings</span>
          </button>
        </div>
      </div>

      {/* Quick Bulk-Fill Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Wand2 size={16} className="text-[#17264A]" />
          <span className="font-bold text-slate-800">Quick Apply to All Classes:</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500 font-semibold">Fee (₹):</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={bulkFee}
              onChange={(e) => setBulkFee(e.target.value)}
              className="w-24 rounded-xl border border-slate-200 bg-white px-2.5 py-1 font-mono font-bold text-slate-900 outline-none focus:border-[#17264A]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500 font-semibold">Duration (Days):</span>
            <input
              type="number"
              min="0"
              value={bulkDays}
              onChange={(e) => setBulkDays(e.target.value)}
              className="w-20 rounded-xl border border-slate-200 bg-white px-2.5 py-1 font-mono font-bold text-slate-900 outline-none focus:border-[#17264A]"
            />
          </div>

          <button
            type="button"
            onClick={handleApplyToAll}
            className="rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-3 py-1 text-xs cursor-pointer transition-colors"
          >
            Apply to All
          </button>
        </div>
      </div>

      {/* Settings Grid Table */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-[#F1F3F9] text-[11px] font-bold text-[#17264A] uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-4 w-16">Class ID</th>
                <th className="py-2.5 px-4">Class Name</th>
                <th className="py-2.5 px-4 w-52">TC Charge / Fee (₹)</th>
                <th className="py-2.5 px-4 w-52">Preparation Duration (Days)</th>
                <th className="py-2.5 px-4">Status / Timeline Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Loading class TC settings...</span>
                  </td>
                </tr>
              ) : settingsList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    No classes found for this branch.
                  </td>
                </tr>
              ) : (
                settingsList.map((row) => (
                  <tr key={row.class_id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2 px-4 font-mono font-bold text-slate-500">
                      #{row.class_id}
                    </td>
                    <td className="py-2 px-4 font-bold text-slate-900 flex items-center gap-2">
                      <GraduationCap size={15} className="text-slate-400" />
                      <span>{row.class_name}</span>
                    </td>
                    <td className="py-2 px-4">
                      <div className="relative flex items-center w-36">
                        <span className="absolute left-2.5 font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={row.tc_fee}
                          onChange={(e) => handleItemChange(row.class_id, "tc_fee", parseFloat(e.target.value) || 0)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-6 pr-2.5 py-1 text-xs font-mono font-bold text-slate-900 outline-none focus:border-[#17264A] focus:bg-white"
                        />
                      </div>
                    </td>
                    <td className="py-2 px-4">
                      <div className="relative flex items-center w-32">
                        <Clock size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                        <input
                          type="number"
                          min="0"
                          value={row.prep_duration_days}
                          onChange={(e) => handleItemChange(row.class_id, "prep_duration_days", parseInt(e.target.value, 10) || 0)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-7 pr-2.5 py-1 text-xs font-mono font-bold text-slate-900 outline-none focus:border-[#17264A] focus:bg-white"
                        />
                      </div>
                    </td>
                    <td className="py-2 px-4 text-slate-500">
                      {row.prep_duration_days === 0 ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                          Instant Issuance
                        </span>
                      ) : (
                        <span className="text-[10.5px]">
                          Ready on <b>{row.prep_duration_days}rd day</b> from apply date
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}