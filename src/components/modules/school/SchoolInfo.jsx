import React, { useState, useEffect } from "react";
import {
  Building2,
  Image,
  Receipt,
  FileText,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function SchoolInfo({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [activeTab, setActiveTab] = useState("general"); // 'general' | 'branding' | 'fees'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [form, setForm] = useState({
    branch_name: "",
    branch_code: "",
    branch_details: "",
    branch_slogan: "",
    affiliation_number: "",
    udise_code: "",
    school_logo: "",
    principal_sign: "",
    exam_controller_sign: "",
    school_header: "",
    exam_header: "",
    school_header_id_card: "",
    prospectus_fee: "0.00",
    is_prospectus_fee_enquiry_time: 0,
    is_multi_header_allow: 0,
  });

  const [files, setFiles] = useState({});

  useEffect(() => {
    async function fetchBranchData() {
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE_URL}/branch_details.php?branch_id=${branchId}`);
        const result = await res.json();
        if (result.status === "success" && result.data) {
          setForm(result.data);
        }
      } catch {
        setFeedback({ type: "error", message: "Failed to load branch details." });
      } finally {
        setLoading(false);
      }
    }
    fetchBranchData();
  }, [branchId]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? (checked ? 1 : 0) : value,
    }));
  };

  const handleFileChange = (e, key) => {
    if (e.target.files && e.target.files[0]) {
      setFiles((prev) => ({ ...prev, [key]: e.target.files[0] }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: "", message: "" });

    try {
      const data = new FormData();
      data.append("branch_id", branchId);
      data.append("branch_details", form.branch_details || "");
      data.append("branch_slogan", form.branch_slogan || "");
      data.append("affiliation_number", form.affiliation_number || "");
      data.append("udise_code", form.udise_code || "");
      data.append("prospectus_fee", form.prospectus_fee || "0.00");
      data.append("is_prospectus_fee_enquiry_time", form.is_prospectus_fee_enquiry_time);
      data.append("is_multi_header_allow", form.is_multi_header_allow);

      // Append selected files
      if (files.school_logo) data.append("school_logo_file", files.school_logo);
      if (files.principal_sign) data.append("principal_sign_file", files.principal_sign);
      if (files.exam_controller_sign) data.append("exam_controller_sign_file", files.exam_controller_sign);
      if (files.school_header) data.append("school_header_file", files.school_header);
      if (files.exam_header) data.append("exam_header_file", files.exam_header);
      if (files.school_header_id_card) data.append("school_header_id_card_file", files.school_header_id_card);

      const res = await fetch(`${API_BASE_URL}/branch_details.php`, {
        method: "POST",
        body: data,
      });
      const result = await res.json();

      if (result.status === "success") {
        setFeedback({ type: "success", message: result.message });
        setTimeout(() => setFeedback({ type: "", message: "" }), 4000);
      } else {
        setFeedback({ type: "error", message: result.message || "Failed to save." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving branch details." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-400 gap-2 text-xs">
        <Loader2 className="animate-spin text-[#f2a900]" size={18} />
        <span>Loading branch profile...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col justify-between space-y-4">
      <div className="space-y-4">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-200 pb-2 text-xs">
          {[
            { id: "general", label: "Basic Info & Codes", icon: Building2 },
            { id: "branding", label: "Logos & Header Images", icon: Image },
            { id: "fees", label: "Fees & Header Policy", icon: Receipt },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-[#151b28] text-white"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                <Icon size={14} className={activeTab === tab.id ? "text-[#f2a900]" : "text-slate-400"} />
                <span>{tab.label}</span>
              </button>
            );
          })}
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
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* TAB 1: General Info & Statutory Codes */}
        {activeTab === "general" && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Branch Name (from branches)</label>
                <input
                  type="text"
                  disabled
                  value={form.branch_name || "Main Campus"}
                  className={`${inputClass} bg-slate-100/70 text-slate-500`}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Branch Code</label>
                <input
                  type="text"
                  disabled
                  value={form.branch_code || "RDB-01"}
                  className={`${inputClass} bg-slate-100/70 text-slate-500`}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Branch Slogan</label>
                <input
                  type="text"
                  name="branch_slogan"
                  value={form.branch_slogan || ""}
                  onChange={handleInputChange}
                  placeholder="e.g. From foundation to flight"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Affiliation Number</label>
                <input
                  type="text"
                  name="affiliation_number"
                  value={form.affiliation_number || ""}
                  onChange={handleInputChange}
                  placeholder="CBSE/ICSE Affiliation No."
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">UDISE Code</label>
                <input
                  type="text"
                  name="udise_code"
                  value={form.udise_code || ""}
                  onChange={handleInputChange}
                  placeholder="Unified District Information System Code"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Connected Session</label>
                <input
                  type="text"
                  disabled
                  value={activeSession?.session_name || "Academic Year"}
                  className={`${inputClass} bg-slate-100/70 text-slate-500 font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Branch Details / Address Description</label>
              <textarea
                name="branch_details"
                rows={3}
                value={form.branch_details || ""}
                onChange={handleInputChange}
                placeholder="Complete postal address, phone numbers, and operational notes"
                className={`${inputClass} py-2`}
              />
            </div>
          </div>
        )}

        {/* TAB 2: Images, Logos, Signs & Headers */}
        {activeTab === "branding" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <FileUploadField
              label="School Logo"
              currentPath={form.school_logo}
              onChange={(e) => handleFileChange(e, "school_logo")}
            />
            <FileUploadField
              label="Principal Signature"
              currentPath={form.principal_sign}
              onChange={(e) => handleFileChange(e, "principal_sign")}
            />
            <FileUploadField
              label="Exam Controller Signature"
              currentPath={form.exam_controller_sign}
              onChange={(e) => handleFileChange(e, "exam_controller_sign")}
            />
            <FileUploadField
              label="General School Header"
              currentPath={form.school_header}
              onChange={(e) => handleFileChange(e, "school_header")}
            />
            <FileUploadField
              label="Examination Header"
              currentPath={form.exam_header}
              onChange={(e) => handleFileChange(e, "exam_header")}
            />
            <FileUploadField
              label="Student ID Card Header"
              currentPath={form.school_header_id_card}
              onChange={(e) => handleFileChange(e, "school_header_id_card")}
            />
          </div>
        )}

        {/* TAB 3: Prospectus Fee & Policies */}
        {activeTab === "fees" && (
          <div className="space-y-4">
            <div className="max-w-xs">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Prospectus Fee (₹)</label>
              <input
                type="number"
                step="0.01"
                name="prospectus_fee"
                value={form.prospectus_fee || "0.00"}
                onChange={handleInputChange}
                className={inputClass}
              />
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  name="is_prospectus_fee_enquiry_time"
                  checked={form.is_prospectus_fee_enquiry_time === 1}
                  onChange={handleInputChange}
                  className="rounded text-[#f2a900] focus:ring-0"
                />
                <span>Charge Prospectus Fee at Student Enquiry Time</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  name="is_multi_header_allow"
                  checked={form.is_multi_header_allow === 1}
                  onChange={handleInputChange}
                  className="rounded text-[#f2a900] focus:ring-0"
                />
                <span>Allow Multi Header Configuration for Reports & Receipts</span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Footer Save Button */}
      <div className="flex items-center justify-between border-t border-slate-200 pt-3">
        <span className="text-[11px] text-slate-400">Branch #{branchId} Configuration</span>
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 rounded-xl bg-[#151b28] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          <span>{saving ? "Saving Changes..." : "Save Branch Details"}</span>
        </button>
      </div>
    </form>
  );
}

function FileUploadField({ label, currentPath, onChange }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 bg-white space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-semibold text-slate-600">{label}</label>
        {currentPath && (
          <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">Uploaded</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <label className="flex-1 flex items-center justify-center gap-2 border border-dashed border-slate-300 rounded-lg py-2 px-3 text-xs text-slate-500 cursor-pointer hover:bg-slate-50">
          <Upload size={14} />
          <span className="truncate">Choose file</span>
          <input type="file" onChange={onChange} className="hidden" accept="image/*" />
        </label>
      </div>
      {currentPath && (
        <div className="text-[10px] text-slate-400 truncate">
          Current: <span className="font-mono text-slate-600">{currentPath}</span>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";