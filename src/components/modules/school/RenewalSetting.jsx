import React, { useState, useEffect } from "react";
import {
  Banknote,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Layers,
  ArrowRight,
  Info
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function RenewalSetting({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [feeList, setFeeList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [commonAmount, setCommonAmount] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const loadRenewalFees = async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });
      const res = await fetch(
        `${API_BASE_URL}/renewal_setting.php?branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setFeeList(data.data || []);
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load fee configuration." });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to connect to renewal setting service." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRenewalFees();
  }, [branchId, sessionId]);

  const handleAmountChange = (classId, newAmount) => {
    setFeeList((prev) =>
      prev.map((item) =>
        item.class_id === classId ? { ...item, amount: newAmount } : item
      )
    );
  };

  // Bulk Apply Common Amount to All Classes
  const handleApplyToAll = () => {
    if (commonAmount === "" || isNaN(commonAmount)) {
      alert("Please enter a valid numeric fee amount.");
      return;
    }
    const parsed = parseFloat(commonAmount);
    setFeeList((prev) =>
      prev.map((item) => ({ ...item, amount: parsed >= 0 ? parsed : 0 }))
    );
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setFeedback({ type: "", message: "" });

      const res = await fetch(`${API_BASE_URL}/renewal_setting.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId),
        },
        body: JSON.stringify({
          branch_id: branchId,
          session_id: sessionId,
          fees: feeList.map((f) => ({
            class_id: f.class_id,
            amount: parseFloat(f.amount) || 0.0,
          })),
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadRenewalFees();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to save renewal fee settings." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans max-w-4xl mx-auto">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Header Info */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Banknote size={18} className="text-[#17264A]" />
            Academic Session Renewal Fee Configuration
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Active Working Session: <b className="text-slate-800">{activeSession?.session_name || "Current Session"}</b> • Configured amounts auto-populate in the Student Renewal checkout desk
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveSettings}
          disabled={saving || loading || feeList.length === 0}
          className="flex items-center gap-1.5 rounded-xl bg-[#17264A] text-white px-5 py-2 text-xs font-bold shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          {saving && <Loader2 size={13} className="animate-spin" />}
          <Save size={14} />
          <span>Save Changes</span>
        </button>
      </div>

      {/* Fast Bulk Fill Bar */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-indigo-600" />
          <span className="font-bold text-indigo-950">Quick Fill All Classes:</span>
          <span className="text-[11px] text-indigo-700">Set a uniform renewal amount across all classes at once</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <span className="absolute left-3 top-1.5 font-bold text-slate-400">₹</span>
            <input
              type="number"
              placeholder="e.g. 500"
              value={commonAmount}
              onChange={(e) => setCommonAmount(e.target.value)}
              className="w-28 rounded-xl border border-indigo-200 bg-white pl-7 pr-3 py-1.5 text-xs font-mono font-bold text-slate-800 outline-none focus:border-indigo-600"
            />
          </div>
          <button
            type="button"
            onClick={handleApplyToAll}
            className="rounded-xl border border-indigo-300 bg-white hover:bg-indigo-100 text-indigo-900 px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer"
          >
            Apply to All
          </button>
        </div>
      </div>

      {/* Fee Table by Class */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[11px] font-bold text-[#17264A]">
              <th className="p-3 w-16 text-center">Class ID</th>
              <th className="p-3">Class Name</th>
              <th className="p-3 w-56">Renewal Fee Amount (₹)</th>
              <th className="p-3 text-slate-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={4} className="p-10 text-center text-slate-400">
                  <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                  <span>Loading class fee setup...</span>
                </td>
              </tr>
            ) : feeList.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-10 text-center text-slate-400">
                  No classes found for this branch in master database.
                </td>
              </tr>
            ) : (
              feeList.map((item) => (
                <tr key={item.class_id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="p-3 text-center font-mono text-slate-400 font-bold">
                    #{item.class_id}
                  </td>
                  <td className="p-3 font-bold text-slate-800 text-sm">
                    {item.class_name}
                  </td>
                  <td className="p-3">
                    <div className="relative max-w-xs">
                      <span className="absolute left-3 top-2 font-bold text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.amount}
                        onChange={(e) => handleAmountChange(item.class_id, e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-7 pr-3 py-1.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-[#17264A] focus:bg-white"
                      />
                    </div>
                  </td>
                  <td className="p-3">
                    {Number(item.amount) > 0 ? (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                        Configured (₹{Number(item.amount).toFixed(2)})
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                        Free / ₹0.00
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Instructions */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-[11px] text-slate-500 flex items-start gap-2">
        <Info size={14} className="text-slate-400 shrink-0 mt-0.5" />
        <span>
          Fees configured here apply specifically to Session <b>{activeSession?.session_name}</b>. When opening the Student Renewal checkout modal, this class fee will be loaded automatically and can still be fine-tuned or discounted individually per student before collection.
        </span>
      </div>
    </div>
  );
}