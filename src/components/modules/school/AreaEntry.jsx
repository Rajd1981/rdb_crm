import React, { useState, useEffect } from "react";
import {
  Truck,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Edit,
  Trash2,
  X,
  Coins,
  FileText,
  ToggleLeft,
  ToggleRight,
  ShieldCheck,
  ShieldAlert
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function AreaEntry({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [permissions, setPermissions] = useState({
    can_save: 1,
    can_edit: 0,
    can_delete: 0,
  });

  // Modal States
  const [showModal, setShowModal] = useState(false);
  const [editingArea, setEditingArea] = useState(null); // null = Add, object = Edit
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [form, setForm] = useState({
    area_name: "",
    description: "",
    monthly_fare: "",
    is_active: 1,
  });

  const loadAreas = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/transport_area.php?branch_id=${branchId}&session_id=${sessionId}&user_id=${authUser.id || 0}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const result = await res.json();
      if (result.status === "success") {
        setAreas(result.data || []);
        if (result.permissions) setPermissions(result.permissions);
      } else {
        setFeedback({ type: "error", message: result.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load transport areas." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAreas();
  }, [branchId, sessionId]);

  const handleOpenAdd = () => {
    setEditingArea(null);
    setForm({
      area_name: "",
      description: "",
      monthly_fare: "",
      is_active: 1,
    });
    setShowModal(true);
  };

  const handleOpenEdit = (item) => {
    setEditingArea(item);
    setForm({
      area_name: item.area_name,
      description: item.description || "",
      monthly_fare: item.monthly_fare,
      is_active: item.is_active,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.area_name.trim()) {
      setFeedback({ type: "error", message: "Area name is required." });
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", editingArea ? "update_area" : "save_area");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);

      if (editingArea) {
        formData.append("area_id", editingArea.area_id);
      }

      formData.append("area_name", form.area_name.trim());
      formData.append("description", form.description.trim());
      formData.append("monthly_fare", form.monthly_fare || 0);
      formData.append("is_active", form.is_active ? 1 : 0);

      const res = await fetch(`${API_BASE_URL}/transport_area.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowModal(false);
        loadAreas();
        setTimeout(() => setFeedback({ type: "", message: "" }), 4000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving transport area." });
    } finally {
      setSubmitting(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "delete_area");
      formData.append("area_id", deleteTarget.area_id);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);

      const res = await fetch(`${API_BASE_URL}/transport_area.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setDeleteTarget(null);
        loadAreas();
        setTimeout(() => setFeedback({ type: "", message: "" }), 4000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete transport area." });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAreas = areas.filter((a) =>
    a.area_name.toLowerCase().includes(search.toLowerCase()) ||
    a.description?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex h-full flex-col space-y-3 p-1">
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

      {/* Top Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transport area name..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 py-1.5 text-xs text-slate-800 outline-none focus:border-slate-800"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-slate-500">
            Total Areas: {filteredAreas.length}
          </span>
          {Boolean(permissions.can_save) && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>Add New Area</span>
            </button>
          )}
        </div>
      </div>

      {/* Transport Areas Table */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3">Area Name</th>
                <th className="py-2.5 px-3">Description / Route Notes</th>
                <th className="py-2.5 px-3">Monthly Fare</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#f2a900]" />
                    <span>Loading transport routes...</span>
                  </td>
                </tr>
              ) : filteredAreas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    No transport areas configured for this academic session.
                  </td>
                </tr>
              ) : (
                filteredAreas.map((row) => (
                  <tr key={row.area_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-bold text-slate-800">
                      {row.area_name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {row.description || "—"}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      ₹{row.monthly_fare.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3">
                      {row.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500 border border-slate-200">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {/* Edit Button (Guarded by can_edit) */}
                        {Boolean(permissions.can_edit) ? (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(row)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            title="Edit Transport Area"
                          >
                            <Edit size={13} />
                          </button>
                        ) : (
                          <span title="Edit Restricted" className="p-1.5 text-slate-300">
                            <Edit size={13} />
                          </span>
                        )}

                        {/* Delete Button (Guarded by can_delete) */}
                        {Boolean(permissions.can_delete) ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                            title="Delete Area"
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : (
                          <span title="Delete Restricted" className="p-1.5 text-slate-300">
                            <Trash2 size={13} />
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 1. Modal: Add / Edit Transport Area                       */}
      {/* ========================================================= */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#151b28] text-white">
                  <Truck size={14} />
                </div>
                <h3 className="text-xs font-bold text-slate-800">
                  {editingArea ? "Edit Transport Area" : "New Transport Area Entry"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-800"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Area Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.area_name}
                  onChange={(e) => setForm({ ...form, area_name: e.target.value })}
                  placeholder="e.g. Area"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Monthly Fare (₹) *
                </label>
                <div className="relative">
                  <Coins className="absolute left-3 top-2.5 text-slate-400" size={13} />
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.monthly_fare}
                    onChange={(e) => setForm({ ...form, monthly_fare: e.target.value })}
                    placeholder="0.00"
                    className={`${inputClass} pl-8 font-semibold text-slate-800`}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Route Description / Landmarks
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Optional route details or pickup points"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                  Area Status
                </label>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, is_active: form.is_active ? 0 : 1 })}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-xs font-semibold w-full transition-colors ${
                    form.is_active
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  {form.is_active ? (
                    <ToggleRight size={18} className="text-emerald-600" />
                  ) : (
                    <ToggleLeft size={18} className="text-slate-400" />
                  )}
                  <span>{form.is_active ? "Active in this Session" : "Mark as Inactive"}</span>
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-50"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>{editingArea ? "Save Changes" : "Create Area"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. Modal: Delete Confirmation                             */}
      {/* ========================================================= */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-rose-100 bg-white p-5 shadow-2xl text-center space-y-3.5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <Trash2 size={24} />
            </div>

            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900">Remove Transport Area?</h4>
              <p className="text-xs text-slate-500">
                Are you sure you want to remove <b>{deleteTarget.area_name}</b> from the current academic session?
              </p>
            </div>

            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDelete}
                disabled={submitting}
                className="flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 shadow-sm disabled:opacity-50"
              >
                {submitting && <Loader2 size={13} className="animate-spin" />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";