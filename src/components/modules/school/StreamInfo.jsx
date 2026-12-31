import React, { useState, useEffect } from "react";
import {
  GitBranch,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  X,
  Filter,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function StreamInfo({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [streams, setStreams] = useState([]);
  const [classList, setClassList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters & Form States
  const [selectedClassFilter, setSelectedClassFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    class_id: "",
    stream_name: "",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/stream_info.php?branch_id=${branchId}`);
      const result = await res.json();
      if (result.status === "success") {
        setStreams(result.data || []);
        setClassList(result.classes || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load stream records." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.class_id || !form.stream_name.trim()) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/stream_info.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_id: branchId,
          id: editingId,
          class_id: form.class_id,
          stream_name: form.stream_name.trim(),
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setForm({ class_id: form.class_id, stream_name: "" }); // keep selected class selected
        setEditingId(null);
        loadData();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving stream." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setForm({
      class_id: item.class_id,
      stream_name: item.stream_name,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({ class_id: "", stream_name: "" });
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this stream?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/stream_info.php`, {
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
        loadData();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete stream." });
    }
  };

  const filteredStreams = streams.filter((s) => {
    const matchesClass =
      selectedClassFilter === "all" || String(s.class_id) === String(selectedClassFilter);
    const matchesSearch =
      s.stream_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.class_name && s.class_name.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesClass && matchesSearch;
  });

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
          className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3"
        >
          <div className="w-48">
            <select
              required
              value={form.class_id}
              onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              className={inputClass}
            >
              <option value="">-- Choose Class --</option>
              {classList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[150px]">
            <input
              type="text"
              required
              value={form.stream_name}
              onChange={(e) => setForm({ ...form, stream_name: e.target.value })}
              placeholder="Stream Name (e.g. Science (PCM), Commerce, Arts)"
              className={inputClass}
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
            <span>{editingId ? "Update Stream" : "Add Stream"}</span>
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

        {/* Filters Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter size={13} className="text-slate-400" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Filter by Class:
            </span>
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-[#151b28]"
            >
              <option value="all">All Classes</option>
              {classList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-44">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search stream..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-[11.5px] outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        {/* Streams Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5 w-16">#ID</th>
                <th className="px-4 py-2.5">Class Associated</th>
                <th className="px-4 py-2.5">Stream Name</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-slate-400">
                    <Loader2 className="inline mr-2 animate-spin text-[#f2a900]" size={15} />
                    Loading streams...
                  </td>
                </tr>
              ) : filteredStreams.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-slate-400">
                    No streams found matching your selection.
                  </td>
                </tr>
              ) : (
                filteredStreams.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">
                      #{s.id}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {s.class_name || `Class #${s.class_id}`}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                        <GitBranch size={12} className="text-blue-500" />
                        {s.stream_name}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(s)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                          title="Edit Stream"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title="Delete Stream"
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

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";