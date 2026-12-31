import React, { useState, useEffect } from "react";
import {
  Building,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  X,
  Phone,
  User,
  IndianRupee,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function HostelInfo({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isHostelAllowed, setIsHostelAllowed] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    hostel_name: "",
    hostel_fee: "",
    warden_name: "",
    contact_no: "",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/hostel_info.php?branch_id=${branchId}`);
      const result = await res.json();
      if (result.status === "success") {
        setHostels(result.data || []);
        setIsHostelAllowed(result.is_hostel_allow || (result.data && result.data.length > 0));
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load hostel records." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchId]);

  const handlePolicyToggle = async (e) => {
    const checked = e.target.checked;
    setIsHostelAllowed(checked);

    if (hostels.length > 0) {
      try {
        await fetch(`${API_BASE_URL}/hostel_info.php`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "toggle_policy",
            branch_id: branchId,
            is_hostel_allow: checked ? 1 : 0,
          }),
        });
        loadData();
      } catch {
        setFeedback({ type: "error", message: "Failed to update hostel policy." });
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.hostel_name.trim()) {
      setFeedback({ type: "error", message: "Hostel name is required." });
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/hostel_info.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_id: branchId,
          id: editingId,
          is_hostel_allow: 1,
          hostel_name: form.hostel_name.trim(),
          hostel_fee: form.hostel_fee || "0.00",
          warden_name: form.warden_name.trim(),
          contact_no: form.contact_no.trim(),
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setForm({ hostel_name: "", hostel_fee: "", warden_name: "", contact_no: "" });
        setEditingId(null);
        setIsHostelAllowed(true);
        loadData();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3000);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving hostel." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setForm({
      hostel_name: item.hostel_name || "",
      hostel_fee: item.hostel_fee || "",
      warden_name: item.warden_name || "",
      contact_no: item.contact_no || "",
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({ hostel_name: "", hostel_fee: "", warden_name: "", contact_no: "" });
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this hostel?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/hostel_info.php`, {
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
      setFeedback({ type: "error", message: "Failed to delete hostel." });
    }
  };

  const filteredHostels = hostels.filter((h) =>
    (h.hostel_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
    (h.warden_name || "").toLowerCase().includes(searchTerm.toLowerCase())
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

        {/* Master Policy Switch */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                isHostelAllowed ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"
              }`}
            >
              {isHostelAllowed ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-800">
                Hostel Facility Service
              </div>
              <div className="text-[11px] text-slate-500">
                {isHostelAllowed
                  ? "Hostel accommodation is permitted and active for this branch."
                  : "Hostel facility is disabled. Turn on to configure hostels & fees."}
              </div>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={isHostelAllowed}
              onChange={handlePolicyToggle}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#151b28]"></div>
          </label>
        </div>

        {/* Active Configuration Mode */}
        {isHostelAllowed ? (
          <>
            {/* Input Form Panel */}
            <form
              onSubmit={handleSubmit}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5"
            >
              <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Building size={14} className="text-[#f2a900]" />
                <span>{editingId ? "Edit Hostel Details" : "Add New Hostel"}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Hostel Name</label>
                  <input
                    type="text"
                    required
                    value={form.hostel_name}
                    onChange={(e) => setForm({ ...form, hostel_name: e.target.value })}
                    placeholder="e.g. Tagore Boys Hostel"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Monthly/Term Fee (₹)</label>
                  <div className="relative">
                    <IndianRupee className="absolute left-2.5 top-2 text-slate-400" size={12} />
                    <input
                      type="number"
                      step="0.01"
                      value={form.hostel_fee}
                      onChange={(e) => setForm({ ...form, hostel_fee: e.target.value })}
                      placeholder="0.00"
                      className={`${inputClass} pl-6`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Warden Name</label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-2 text-slate-400" size={12} />
                    <input
                      type="text"
                      value={form.warden_name}
                      onChange={(e) => setForm({ ...form, warden_name: e.target.value })}
                      placeholder="e.g. Mr. S. Sharma"
                      className={`${inputClass} pl-6`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Contact Number</label>
                  <div className="relative">
                    <Phone className="absolute left-2.5 top-2 text-slate-400" size={12} />
                    <input
                      type="text"
                      value={form.contact_no}
                      onChange={(e) => setForm({ ...form, contact_no: e.target.value })}
                      placeholder="+91 98765 43210"
                      className={`${inputClass} pl-6`}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                {editingId && (
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    Cancel
                  </button>
                )}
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
                  <span>{editingId ? "Update Hostel" : "Save Hostel"}</span>
                </button>
              </div>
            </form>

            {/* Search Header */}
            <div className="flex items-center justify-between gap-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Registered Hostels ({hostels.length})
              </div>

              <div className="relative w-48">
                <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter hostel or warden..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-[11.5px] outline-none focus:border-[#151b28]"
                />
              </div>
            </div>

            {/* Hostels Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Hostel Name</th>
                    <th className="px-4 py-2.5">Hostel Fee</th>
                    <th className="px-4 py-2.5">Warden Name</th>
                    <th className="px-4 py-2.5">Contact No.</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        <Loader2 className="inline mr-2 animate-spin text-[#f2a900]" size={15} />
                        Loading hostels...
                      </td>
                    </tr>
                  ) : filteredHostels.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        No hostels added yet for this branch.
                      </td>
                    </tr>
                  ) : (
                    filteredHostels.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-4 py-2.5 font-semibold text-slate-800">
                          {item.hostel_name}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-700">
                          ₹{parseFloat(item.hostel_fee || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {item.warden_name || "—"}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500 font-mono text-[11.5px]">
                          {item.contact_no || "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(item)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                              title="Edit Hostel"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                              title="Delete Hostel"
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
          </>
        ) : (
          /* Disabled Placeholder */
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 py-12 text-center">
            <Building size={32} className="text-slate-300 mb-2" />
            <div className="text-xs font-semibold text-slate-600">
              Hostel Facility is Disabled
            </div>
            <p className="max-w-xs text-[11px] text-slate-400 mt-1">
              Toggle the switch above to enable hostel management, define dormitories, and set room & warden records.
            </p>
          </div>
        )}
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