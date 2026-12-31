import React, { useState, useEffect } from "react";
import {
  CreditCard,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function FeeCategory({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [editingId, setEditingId] = useState(null);
  const [feeCategoryInput, setFeeCategoryInput] = useState("");

  const loadCategories = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/fee_category.php?branch_id=${branchId}`);
      const result = await res.json();
      if (result.status === "success") {
        setCategories(result.data || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load fee categories." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, [branchId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!feeCategoryInput.trim()) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/fee_category.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_id: branchId,
          id: editingId,
          fee_category: feeCategoryInput.trim(),
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setFeeCategoryInput("");
        setEditingId(null);
        loadCategories();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving fee category." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setFeeCategoryInput(item.fee_category);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFeeCategoryInput("");
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this fee category?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/fee_category.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          branch_id: branchId,
          id,
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadCategories();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete fee category." });
    }
  };

  const filteredCategories = categories.filter((item) =>
    (item.fee_category || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-full flex-col justify-between space-y-4">
      <div className="space-y-4">
        {/* Banner Alert Feedback */}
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

        {/* Input Form Panel */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3"
        >
          <div className="flex-1">
            <input
              type="text"
              required
              value={feeCategoryInput}
              onChange={(e) => setFeeCategoryInput(e.target.value)}
              placeholder="e.g. New Student, Old Student, Staff Student"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]"
            />
          </div>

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
            <span>{editingId ? "Update Category" : "Add Fee Category"}</span>
          </button>

          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-xl border border-slate-300 bg-white p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              title="Cancel Edit"
            >
              <X size={14} />
            </button>
          )}
        </form>

        {/* Search Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Configured Fee Categories ({categories.length})
          </div>

          <div className="relative w-48">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter fee category..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-[11.5px] outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        {/* Categories Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5 w-16">#ID</th>
                <th className="px-4 py-2.5">Fee Category Name</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-xs text-slate-400">
                    <Loader2 className="inline mr-2 animate-spin text-[#f2a900]" size={15} />
                    Loading fee categories...
                  </td>
                </tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-xs text-slate-400">
                    No fee categories configured yet.
                  </td>
                </tr>
              ) : (
                filteredCategories.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">
                      #{item.id}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800 flex items-center gap-2">
                      <CreditCard size={14} className="text-[#f2a900]" />
                      <span>{item.fee_category}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                          title="Edit Fee Category"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title="Delete Fee Category"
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
        <span>Branch #{branchId}</span>
      </div>
    </div>
  );
}