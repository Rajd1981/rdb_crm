import React, { useState, useEffect } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  X,
  CreditCard,
  IndianRupee,
  Layers,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function FeePlan({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [plans, setPlans] = useState([]);
  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [feeHeads, setFeeHeads] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterClass, setFilterClass] = useState("all");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    fee_head_id: "",
    fee_category_id: "",
    class_ids: [],
    amount: "",
    created_by: "RDB",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/fee_plan.php?branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const result = await res.json();
      if (result.status === "success") {
        setPlans(result.data || []);
        setClasses(result.classes || []);
        setCategories(result.categories || []);
        setFeeHeads(result.fee_heads || []);
      } else {
        setFeedback({ type: "error", message: result.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load fee plans." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchId, sessionId]);

  const handleOpenAdd = () => {
    setEditingId(null);
    setForm({
      fee_head_id: feeHeads[0]?.id || "",
      fee_category_id: categories[0]?.id || "",
      class_ids: classes.map((c) => c.id), // Default to all classes for fast multi-class planning
      amount: "",
      created_by: "RDB",
    });
    setShowModal(true);
  };

  const handleOpenEdit = (item) => {
    setEditingId(item.id);
    setForm({
      fee_head_id: item.fee_head_id,
      fee_category_id: item.fee_category_id,
      class_ids: [item.class_id],
      amount: item.amount,
      created_by: item.created_by || "RDB",
    });
    setShowModal(true);
  };

  const handleToggleClassSelect = (classId) => {
    setForm((prev) => {
      const exists = prev.class_ids.includes(classId);
      return {
        ...prev,
        class_ids: exists
          ? prev.class_ids.filter((id) => id !== classId)
          : [...prev.class_ids, classId],
      };
    });
  };

  const handleSelectAllClasses = (e) => {
    if (e.target.checked) {
      setForm((prev) => ({ ...prev, class_ids: classes.map((c) => c.id) }));
    } else {
      setForm((prev) => ({ ...prev, class_ids: [] }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.fee_head_id || !form.fee_category_id || form.class_ids.length === 0) {
      setFeedback({ type: "error", message: "Please select fee head, category, and class." });
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/fee_plan.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          branch_id: branchId,
          session_id: sessionId,
          id: editingId,
          fee_head_id: form.fee_head_id,
          fee_category_id: form.fee_category_id,
          class_ids: form.class_ids,
          amount: form.amount || "0.00",
          created_by: form.created_by,
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowModal(false);
        loadData();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving fee plan." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this fee plan setting?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/fee_plan.php`, {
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
        setPlans((prev) => prev.filter((p) => p.id !== id));
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete fee plan." });
    }
  };

  const filteredPlans = plans.filter((p) => {
    const matchesSearch =
      (p.fee_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.category_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.class_name || "").toLowerCase().includes(searchTerm.toLowerCase());
    const matchesClass = filterClass === "all" || String(p.class_id) === String(filterClass);
    return matchesSearch && matchesClass;
  });

  return (
    <div className="flex h-full flex-col justify-between space-y-4">
      <div className="space-y-4">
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

        {/* Action Buttons & Top Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors shadow-sm"
            >
              <Plus size={13} />
              <span>Add New Plan</span>
            </button>

            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#151b28]"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-48">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search plan..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-[11.5px] outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        {/* Fee Plan Table matching the screenshot */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Fee Name</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Amount (₹)</th>
                <th className="px-4 py-2.5">Class</th>
                <th className="px-4 py-2.5 text-center">User</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    <Loader2 className="inline mr-2 animate-spin text-[#f2a900]" size={15} />
                    Loading fee plan settings...
                  </td>
                </tr>
              ) : filteredPlans.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No fee plans configured for this academic cycle.
                  </td>
                </tr>
              ) : (
                filteredPlans.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-800">
                      {item.fee_name || `Head #${item.fee_head_id}`}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {item.category_name}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800">
                      {parseFloat(item.amount).toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {item.class_name}
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono text-[11px] text-slate-500">
                      {item.created_by || "RDB"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="rounded-md bg-emerald-500 p-1.5 text-white hover:bg-emerald-600 transition-colors shadow-sm"
                          title="Edit"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-md bg-rose-500 p-1.5 text-white hover:bg-rose-600 transition-colors shadow-sm"
                          title="Delete"
                        >
                          <Trash2 size={12} />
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

      {/* Configuration Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-[#f2a900]">
                  <CreditCard size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    {editingId ? "Edit Fee Plan" : "Configure Fee Plan"}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Link fee heads, student categories, and classes with target amounts.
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

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Select Fee Head</label>
                  <select
                    required
                    value={form.fee_head_id}
                    onChange={(e) => setForm({ ...form, fee_head_id: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">-- Choose Fee Head --</option>
                    {feeHeads.map((fh) => (
                      <option key={fh.id} value={fh.id}>
                        {fh.fee_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Student Category</label>
                  <select
                    required
                    value={form.fee_category_id}
                    onChange={(e) => setForm({ ...form, fee_category_id: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">-- Choose Category --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fee_category}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Amount (₹)</label>
                  <div className="relative">
                    <IndianRupee className="absolute left-2.5 top-2 text-slate-400" size={13} />
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={form.amount}
                      onChange={(e) => setForm({ ...form, amount: e.target.value })}
                      placeholder="1000.00"
                      className={`${inputClass} pl-7`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Operator Initials</label>
                  <input
                    type="text"
                    required
                    value={form.created_by}
                    onChange={(e) => setForm({ ...form, created_by: e.target.value })}
                    placeholder="RDB"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Class Selection Box */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-600">Apply to Classes</label>
                  {!editingId && (
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.class_ids.length === classes.length && classes.length > 0}
                        onChange={handleSelectAllClasses}
                        className="rounded text-[#151b28] focus:ring-0"
                      />
                      <span>Select All</span>
                    </label>
                  )}
                </div>

                <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {classes.map((cls) => {
                    const isSelected = form.class_ids.includes(cls.id);
                    return (
                      <label
                        key={cls.id}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs cursor-pointer transition-colors ${
                          isSelected
                            ? "border-[#151b28] bg-[#151b28] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleClassSelect(cls.id)}
                          className="hidden"
                        />
                        <span className="truncate">{cls.class_name}</span>
                      </label>
                    );
                  })}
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
                  <span>{editingId ? "Update Plan" : "Save Plan"}</span>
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