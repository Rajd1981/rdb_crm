import React, { useState, useEffect } from "react";
import {
  Layers,
  Upload,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  Building,
  School,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function MultiHeader({ activeSession, onOpenSchoolInfo }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isAllowed, setIsAllowed] = useState(false);

  const [headersList, setHeadersList] = useState([]);
  const [classList, setClassList] = useState([]);
  const [sectionList, setSectionList] = useState([]);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Form State
  const [scope, setScope] = useState("class"); // 'class' (Branch Class) or 'section' (Class Section)
  const [form, setForm] = useState({
    class_id: "",
    section_id: "",
    header_file: null,
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/multi_header.php?branch_id=${branchId}`);
      const data = await res.json();
      if (data.status === "success") {
        setIsAllowed(data.is_multi_header_allow);
        setHeadersList(data.data || []);
        setClassList(data.classes || []);
        setSectionList(data.sections || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load multi-header records." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.class_id) {
      setFeedback({ type: "error", message: "Please select a class." });
      return;
    }
    if (scope === "section" && !form.section_id) {
      setFeedback({ type: "error", message: "Please select a section." });
      return;
    }
    if (!form.header_file) {
      setFeedback({ type: "error", message: "Header image banner is required." });
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("branch_id", branchId);
      formData.append("scope", scope);
      formData.append("class_id", form.class_id);
      if (scope === "section") {
        formData.append("section_id", form.section_id);
      }
      formData.append("header_image_file", form.header_file);

      const res = await fetch(`${API_BASE_URL}/multi_header.php`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setForm({ class_id: "", section_id: "", header_file: null });
        loadData();
        setTimeout(() => setFeedback({ type: "", message: "" }), 3500);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving header." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to remove this header?")) return;
    try {
      const data = new FormData();
      data.append("action", "delete");
      data.append("branch_id", branchId);
      data.append("id", id);

      const res = await fetch(`${API_BASE_URL}/multi_header.php`, {
        method: "POST",
        body: data,
      });
      const result = await res.json();
      if (result.status === "success") {
        setHeadersList((prev) => prev.filter((item) => item.id !== id));
      }
    } catch {
      alert("Failed to delete header.");
    }
  };

  const availableSections = sectionList.filter(
    (s) => String(s.class_id) === String(form.class_id)
  );

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-400 gap-2 text-xs">
        <Loader2 className="animate-spin text-[#f2a900]" size={18} />
        <span>Loading multi-header configurations...</span>
      </div>
    );
  }

  if (!isAllowed) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-500 mb-4 border border-amber-200">
          <AlertTriangle size={28} />
        </div>
        <h3 className="text-sm font-semibold text-slate-800">Multi Header Disabled</h3>
        <p className="mt-1.5 max-w-sm text-xs text-slate-500 leading-relaxed">
          Multiple header customization is currently turned off for this branch. Enable{" "}
          <strong className="text-slate-700 font-medium">"Allow Multi Header Configuration"</strong>{" "}
          in your School Info policy settings.
        </p>
        {onOpenSchoolInfo && (
          <button
            type="button"
            onClick={onOpenSchoolInfo}
            className="mt-5 rounded-xl bg-[#151b28] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors shadow-sm"
          >
            Open School Info Settings
          </button>
        )}
      </div>
    );
  }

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

        {/* Configuration Upload Card */}
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
          {/* Scope Selector Tabs */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-200/80">
            <span className="text-xs font-semibold text-slate-800">Assign Target Scope</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => {
                  setScope("class");
                  setForm((prev) => ({ ...prev, section_id: "" }));
                }}
                className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  scope === "class"
                    ? "bg-[#151b28] text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                <School size={12} />
                <span>Entire Class (Branch Class)</span>
              </button>
              <button
                type="button"
                onClick={() => setScope("section")}
                className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  scope === "section"
                    ? "bg-[#151b28] text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Layers size={12} />
                <span>Specific Section (Class Section)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Select Class</label>
              <select
                required
                value={form.class_id}
                onChange={(e) => setForm({ ...form, class_id: e.target.value, section_id: "" })}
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

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                {scope === "class" ? "Target Scope" : "Select Section"}
              </label>
              {scope === "class" ? (
                <input
                  type="text"
                  disabled
                  value="All Sections in this Class"
                  className={`${inputClass} bg-slate-100 text-slate-500 font-medium`}
                />
              ) : (
                <select
                  required
                  disabled={!form.class_id}
                  value={form.section_id}
                  onChange={(e) => setForm({ ...form, section_id: e.target.value })}
                  className={inputClass}
                >
                  <option value="">-- Choose Section --</option>
                  {availableSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      Section {s.section_name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Header Image Banner</label>
              <label className="flex h-[34px] items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-3 text-xs text-slate-500 cursor-pointer hover:bg-slate-50">
                <Upload size={13} />
                <span className="truncate">{form.header_file ? form.header_file.name : "Choose Header File"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setForm({ ...form, header_file: e.target.files[0] })}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
            >
              {submitting ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              <span>{submitting ? "Uploading..." : "Save Configured Header"}</span>
            </button>
          </div>
        </form>

        {/* Existing Headers Table */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Multi-Headers ({headersList.length})
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Target Class</th>
                  <th className="px-4 py-2.5">Scope / Section</th>
                  <th className="px-4 py-2.5">Banner Image Path</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {headersList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-slate-400">
                      No custom headers created yet.
                    </td>
                  </tr>
                ) : (
                  headersList.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-2.5 font-semibold text-slate-800">
                        {item.class_name || `Class #${item.class_id}`}
                      </td>
                      <td className="px-4 py-2.5">
                        {item.header_scope === "class_level" ? (
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 border border-blue-200">
                            Entire Class (Branch-Class)
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 border border-amber-200">
                            Section {item.section_name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <ImageIcon size={14} className="text-slate-400 shrink-0" />
                          <span className="font-mono text-[11px] text-slate-500 truncate max-w-[200px]">
                            {item.header_image}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title="Delete Header"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-2 text-[11px] text-slate-400">
        Active target academic cycle: <span className="font-mono text-slate-600">{activeSession?.session_name}</span>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";