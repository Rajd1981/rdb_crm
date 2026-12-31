import React, { useState, useEffect } from "react";
import {
  Coins,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  X,
  Database,
  CalendarCheck2,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const MONTHS = [
  { key: "apr", label: "APR" },
  { key: "may", label: "MAY" },
  { key: "jun", label: "JUN" },
  { key: "jul", label: "JUL" },
  { key: "aug", label: "AUG" },
  { key: "sep", label: "SEP" },
  { key: "oct", label: "OCT" },
  { key: "nov", label: "NOV" },
  { key: "dec", label: "DEC" },
  { key: "jan", label: "JAN" },
  { key: "feb", label: "FEB" },
  { key: "mar", label: "MAR" },
];

export default function FeeHead({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [heads, setHeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const initialMonths = MONTHS.reduce((acc, m) => ({ ...acc, [m.key]: false }), {});
  const [form, setForm] = useState({
    fee_name: "",
    status: "Active",
    months: initialMonths,
  });

  const loadHeads = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/fee_head.php?branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const result = await res.json();
      if (result.status === "success") {
        setHeads(result.data || []);
      } else {
        setFeedback({ type: "error", message: result.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load fee heads from session database." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHeads();
  }, [branchId, sessionId]);

  const handleOpenAdd = () => {
    setEditingId(null);
    setForm({ fee_name: "", status: "Active", months: initialMonths });
    setShowModal(true);
  };

  const handleOpenEdit = (item) => {
    setEditingId(item.id);
    const monthsState = {};
    MONTHS.forEach((m) => {
      monthsState[m.key] = Boolean(Number(item[m.key]));
    });
    setForm({
      fee_name: item.fee_name,
      status: item.status || "Active",
      months: monthsState,
    });
    setShowModal(true);
  };

  const handleSelectAllMonths = (e) => {
    const checked = e.target.checked;
    const updated = {};
    MONTHS.forEach((m) => {
      updated[m.key] = checked;
    });
    setForm((prev) => ({ ...prev, months: updated }));
  };

  const areAllMonthsSelected = MONTHS.every((m) => form.months[m.key]);

  const handleMonthChange = (monthKey) => {
    setForm((prev) => ({
      ...prev,
      months: {
        ...prev.months,
        [monthKey]: !prev.months[monthKey],
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.fee_name.trim()) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/fee_head.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          branch_id: branchId,
          session_id: sessionId,
          id: editingId,
          fee_name: form.fee_name.trim(),
          status: form.status,
          months: form.months,
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowModal(false);
        loadHeads();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to save fee head." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleRowMonth = async (rowId, monthKey, currentVal) => {
    const newVal = currentVal === 1 ? 0 : 1;
    // Optimistic UI update
    setHeads((prev) =>
      prev.map((h) => (h.id === rowId ? { ...h, [monthKey]: newVal } : h))
    );

    try {
      await fetch(`${API_BASE_URL}/fee_head.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "toggle_month",
          branch_id: branchId,
          session_id: sessionId,
          id: rowId,
          month: monthKey,
          value: newVal,
        }),
      });
    } catch {
      loadHeads();
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this fee head from this academic session?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/fee_head.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "delete",
          branch_id: branchId,
          session_id: sessionId,
          id,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setHeads((prev) => prev.filter((item) => item.id !== id));
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete fee head." });
    }
  };

  const filteredHeads = heads.filter((h) =>
    (h.fee_name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-full flex-col justify-between space-y-4">
      <div className="space-y-4">
        {/* Session Database Indicator */}
        <div className="flex items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2 text-amber-900 font-medium">
            <Database size={14} className="text-[#f2a900]" />
            <span>Target Session Database:</span>
            <code className="font-mono bg-white px-2 py-0.5 rounded border border-amber-200 text-slate-700 font-semibold">
              {activeSession?.session_name || "Active Session"}
            </code>
          </div>
          <span className="text-[11px] text-amber-700 font-semibold">
            Branch #{branchId}
          </span>
        </div>

        {/* Feedback Alert */}
        {feedback.message && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
              feedback.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {feedback.type === "error" ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Action Header & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors shadow-sm"
            >
              <Plus size={13} />
              <span>Add Fee Head</span>
            </button>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 ml-2">
              Configured Heads ({heads.length})
            </span>
          </div>

          <div className="relative w-48">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search fee head..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-[11.5px] outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        {/* Monthly Matrix Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[900px] text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5 min-w-[180px]">Fee Name</th>
                {MONTHS.map((m) => (
                  <th key={m.key} className="px-2 py-2.5 text-center w-12">
                    {m.label}
                  </th>
                ))}
                <th className="px-4 py-2.5 text-center w-20">Status</th>
                <th className="px-4 py-2.5 text-right w-20">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={15} className="py-10 text-center text-xs text-slate-400">
                    <Loader2 className="inline mr-2 animate-spin text-[#f2a900]" size={15} />
                    Loading session fee heads...
                  </td>
                </tr>
              ) : filteredHeads.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-10 text-center text-xs text-slate-400">
                    No fee heads configured for this academic cycle.
                  </td>
                </tr>
              ) : (
                filteredHeads.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-800 flex items-center gap-2">
                      <Coins size={14} className="text-[#f2a900] shrink-0" />
                      <span>{item.fee_name}</span>
                    </td>

                    {MONTHS.map((m) => {
                      const isChecked = Number(item[m.key]) === 1;
                      return (
                        <td key={m.key} className="px-2 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              handleToggleRowMonth(item.id, m.key, item[m.key])
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#151b28] focus:ring-0 cursor-pointer"
                          />
                        </td>
                      );
                    })}

                    <td className="px-4 py-2.5 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                          item.status === "Active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-500 border-slate-200"
                        }`}
                      >
                        {item.status || "Active"}
                      </span>
                    </td>

                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                          title="Edit"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer Meta */}
      <div className="border-t border-slate-200 pt-2 text-[11px] text-slate-400 flex items-center justify-between">
        <span>Target academic cycle: <strong className="text-slate-600 font-medium">{activeSession?.session_name || "Synchronizing"}</strong></span>
        <span>Isolated Session Record</span>
      </div>

      {/* Modal matching standard design */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-[#f2a900]">
                  <Coins size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    {editingId ? "Edit Fee Head" : "Add New Fee Head"}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Configure schedule and due dates for this fee head.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Fee Head Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fee_name}
                    onChange={(e) => setForm({ ...form, fee_name: e.target.value })}
                    placeholder="e.g. Tuition Fee, Development Fee"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Month Selection Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={areAllMonthsSelected}
                      onChange={handleSelectAllMonths}
                      className="h-4 w-4 rounded border-slate-300 text-[#151b28] focus:ring-0"
                    />
                    <span>Select All Months (Year-round Monthly Fee)</span>
                  </label>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <CalendarCheck2 size={12} />
                    <span>Due schedule</span>
                  </span>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 pt-1 border-t border-slate-200/60">
                  {MONTHS.map((m) => (
                    <label
                      key={m.key}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                        form.months[m.key]
                          ? "border-[#151b28] bg-[#151b28] text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={form.months[m.key]}
                        onChange={() => handleMonthChange(m.key)}
                        className="hidden"
                      />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
                >
                  {submitting ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : editingId ? (
                    <Pencil size={13} />
                  ) : (
                    <Plus size={13} />
                  )}
                  <span>{editingId ? "Update Record" : "Save Record"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";