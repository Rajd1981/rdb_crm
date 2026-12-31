import React, { useState, useEffect } from "react";
import {
  Shield,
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

export default function HouseInfo({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [houses, setHouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [editingId, setEditingId] = useState(null);
  const [houseNameInput, setHouseNameInput] = useState("");

  const loadHouses = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/house_info.php?branch_id=${branchId}`);
      const result = await res.json();
      if (result.status === "success") {
        setHouses(result.data || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load houses." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHouses();
  }, [branchId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!houseNameInput.trim()) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/house_info.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_id: branchId,
          id: editingId,
          house_name: houseNameInput.trim(),
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setHouseNameInput("");
        setEditingId(null);
        loadHouses();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving house." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (house) => {
    setEditingId(house.id);
    setHouseNameInput(house.house_name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setHouseNameInput("");
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this house?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/house_info.php`, {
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
        loadHouses();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete house." });
    }
  };

  const filteredHouses = houses.filter((h) =>
    h.house_name.toLowerCase().includes(searchTerm.toLowerCase())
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
              value={houseNameInput}
              onChange={(e) => setHouseNameInput(e.target.value)}
              placeholder="e.g. Red House, Tagore House, Shivaji House"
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
            <span>{editingId ? "Update House" : "Add House"}</span>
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
            Registered Houses ({houses.length})
          </div>

          <div className="relative w-48">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter house..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-[11.5px] outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        {/* Houses Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5 w-16">#ID</th>
                <th className="px-4 py-2.5">House Name</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-xs text-slate-400">
                    <Loader2 className="inline mr-2 animate-spin text-[#f2a900]" size={15} />
                    Loading houses...
                  </td>
                </tr>
              ) : filteredHouses.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-xs text-slate-400">
                    No school houses configured yet.
                  </td>
                </tr>
              ) : (
                filteredHouses.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">
                      #{h.id}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800 flex items-center gap-2">
                      <Shield size={14} className="text-[#f2a900]" />
                      <span>{h.house_name}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(h)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                          title="Edit House"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(h.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title="Delete House"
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