import React, { useState, useEffect } from "react";
import {
  Tag,
  Plus,
  Edit,
  Trash2,
  Power,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Layers
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ExpenseType({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [form, setForm] = useState({ id: 0, type_name: "", description: "" });
  const [editing, setEditing] = useState(false);

  const loadTypes = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/expense.php?action=list_types&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setTypes(data.data || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load expense types." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTypes();
  }, [branchId, sessionId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.type_name.trim()) {
      alert("Please enter an expense category title.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/expense.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "save_type",
          branch_id: branchId,
          session_id: sessionId,
          id: form.id,
          type_name: form.type_name,
          description: form.description
        })
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setForm({ id: 0, type_name: "", description: "" });
        setEditing(false);
        loadTypes();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Error saving expense category." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    setForm({ id: item.id, type_name: item.type_name, description: item.description || "" });
    setEditing(true);
  };

  const handleToggle = async (id) => {
    try {
      await fetch(`${API_BASE_URL}/expense.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Session-Id": String(sessionId) },
        body: JSON.stringify({ action: "toggle_type_status", id, branch_id: branchId })
      });
      setTypes((prev) =>
        prev.map((t) => (t.id === id ? { ...t, is_active: t.is_active ? 0 : 1 } : t))
      );
    } catch {
      setFeedback({ type: "error", message: "Failed to update category status." });
    }
  };

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete expense type '${title}'?`)) return;
    try {
      await fetch(`${API_BASE_URL}/expense.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Session-Id": String(sessionId) },
        body: JSON.stringify({ action: "delete_type", id, branch_id: branchId })
      });
      setFeedback({ type: "success", message: "Expense category deleted." });
      loadTypes();
    } catch {
      setFeedback({ type: "error", message: "Failed to delete expense type." });
    }
  };

  const displayedTypes = types.filter(
    (t) =>
      t.type_name?.toLowerCase().includes(search.toLowerCase()) ||
      t.description?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs max-w-6xl mx-auto">
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span className="font-semibold">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <Tag size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Expense Head &amp; Category Master — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Define operational expense heads (Electricity, Salaries, Lab Equipment, Stationary, Fleet Maintenance)
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Form: Add/Edit Type */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3.5 h-fit">
          <div className="flex items-center justify-between border-b pb-2">
            <b className="text-xs text-slate-900 flex items-center gap-1.5">
              <Plus size={14} className="text-[#17264A]" />
              <span>{editing ? "Edit Expense Head" : "Add Expense Category"}</span>
            </b>
            {editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setForm({ id: 0, type_name: "", description: "" });
                }}
                className="text-[10px] text-rose-600 font-bold hover:underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                Category / Head Name *
              </label>
              <input
                type="text"
                required
                value={form.type_name}
                onChange={(e) => setForm({ ...form, type_name: e.target.value })}
                placeholder="e.g. Electricity Bill, Diesel, Exam Stationery"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#17264A] focus:bg-white"
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                Description / Purpose
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Details or accounts head notes..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#17264A] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#17264A] text-white py-2.5 font-bold shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer transition-all"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />}
              <span>{editing ? "Update Expense Head" : "Save Expense Category"}</span>
            </button>
          </form>
        </div>

        {/* Right Table: Registered Expense Heads */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b pb-3">
            <div className="flex items-center gap-2">
              <b className="text-xs text-slate-900">Active Expense Heads</b>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                {types.length} Total
              </span>
            </div>

            <div className="relative w-48">
              <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
              <input
                type="text"
                placeholder="Search category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1 text-xs outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[10.5px] font-bold text-[#17264A]">
                  <th className="p-2.5">Category Title</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-400">
                      <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#17264A]" />
                      <span>Loading expense heads...</span>
                    </td>
                  </tr>
                ) : displayedTypes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-400">
                      No expense categories found.
                    </td>
                  </tr>
                ) : (
                  displayedTypes.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-2.5 font-bold text-slate-900">{row.type_name}</td>
                      <td className="p-2.5 text-slate-500">{row.description || "—"}</td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggle(row.id)}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold cursor-pointer transition-colors ${
                            row.is_active
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-500 border border-slate-200"
                          }`}
                        >
                          <Power size={10} />
                          <span>{row.is_active ? "Active" : "Disabled"}</span>
                        </button>
                      </td>
                      <td className="p-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(row)}
                            className="p-1 text-slate-500 hover:text-indigo-600 rounded-md hover:bg-indigo-50 cursor-pointer"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(row.id, row.type_name)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 cursor-pointer"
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
      </div>
    </div>
  );
}