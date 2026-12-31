import React, { useState, useEffect } from "react";
import {
  QrCode,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
  Lock,
  Building2,
  MessageSquare,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function QrAttendanceSetting({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [form, setForm] = useState({
    school_name: "",
    login_pin: "",
    footer_message: "",
    school_logo: "",
  });
  const [logoFile, setLogoFile] = useState(null);
  const [previewLogo, setPreviewLogo] = useState(null);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/qr_attendance_setting.php?branch_id=${branchId}`);
      const result = await res.json();
      if (result.status === "success" && result.data) {
        setForm({
          school_name: result.data.school_name || "",
          login_pin: result.data.login_pin || "",
          footer_message: result.data.footer_message || "",
          school_logo: result.data.school_logo || "",
        });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load QR Attendance settings." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, [branchId]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setLogoFile(file);
      setPreviewLogo(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.school_name.trim() || !form.login_pin.trim()) {
      setFeedback({ type: "error", message: "School name and Qr Attendence PIN are required." });
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("branch_id", branchId);
      formData.append("school_name", form.school_name.trim());
      formData.append("login_pin", form.login_pin.trim());
      formData.append("footer_message", form.footer_message.trim());
      if (logoFile) {
        formData.append("school_logo_file", logoFile);
      }

      const res = await fetch(`${API_BASE_URL}/qr_attendance_setting.php`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        if (data.logo) {
          setForm((prev) => ({ ...prev, school_logo: data.logo }));
        }
        setTimeout(() => setFeedback({ type: "", message: "" }), 3500);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error updating QR Attendance settings." });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-400 gap-2 text-xs">
        <Loader2 className="animate-spin text-[#f2a900]" size={18} />
        <span>Loading QR attendance configuration...</span>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Left Col: Setup Fields */}
            <div className="md:col-span-2 space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-200/80">
                <QrCode size={16} className="text-[#f2a900]" />
                <span className="text-xs font-bold text-slate-800">Qr Attendence Scanner Identity</span>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  School / Institution Display Name
                </label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-2.5 text-slate-400" size={14} />
                  <input
                    type="text"
                    required
                    value={form.school_name}
                    onChange={(e) => setForm({ ...form, school_name: e.target.value })}
                    placeholder="e.g. RDB International Academy"
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Qr Attendence Terminal Access PIN
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input
                      type={showPin ? "text" : "password"}
                      required
                      maxLength={8}
                      value={form.login_pin}
                      onChange={(e) => setForm({ ...form, login_pin: e.target.value })}
                      placeholder="e.g. 1234 or 9876"
                      className={`${inputClass} pl-8 pr-8 font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showPin ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                  <span className="text-[10.5px] text-slate-400">Used by gate guards or scanner tablets to unlock the Qr Attendence.</span>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Upload Qr Attendence Logo
                  </label>
                  <label className="flex h-[34px] items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-3 text-xs text-slate-500 cursor-pointer hover:bg-slate-50">
                    <Upload size={13} />
                    <span className="truncate">
                      {logoFile ? logoFile.name : form.school_logo ? "Change Logo" : "Choose Image"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Footer Banner Instructions
                </label>
                <div className="relative">
                  <MessageSquare className="absolute left-3 top-2.5 text-slate-400" size={14} />
                  <textarea
                    rows={2}
                    value={form.footer_message}
                    onChange={(e) => setForm({ ...form, footer_message: e.target.value })}
                    placeholder="Scan your QR code card to mark present..."
                    className={`${inputClass} pl-8 pt-2 resize-none`}
                  />
                </div>
              </div>
            </div>

            {/* Right Col: Live Qr Attendence Terminal Preview */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between shadow-sm">
              <div className="space-y-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                  Live Qr Attendence Screen Preview
                </span>

                <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-center text-white space-y-2">
                  <div className="flex justify-center">
                    {previewLogo || form.school_logo ? (
                      <img
                        src={`${API_BASE_URL}/${previewLogo || form.school_logo}`}
                        alt="Logo"
                        className="h-10 w-10 rounded-lg object-contain bg-white/10 p-1 border border-white/20"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white/50">
                        <ImageIcon size={18} />
                      </div>
                    )}
                  </div>
                  <h4 className="text-xs font-bold truncate">
                    {form.school_name || "Institution Name"}
                  </h4>
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-lg border border-dashed border-white/30 bg-white/5">
                    <QrCode size={36} className="text-[#f2a900] animate-pulse" />
                  </div>
                  <p className="text-[10px] text-slate-400 px-2 line-clamp-2">
                    {form.footer_message || "Hold QR Card steadily facing the camera."}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span className="flex items-center gap-1 font-mono">
                  <Lock size={11} /> PIN: {form.login_pin ? "••••" : "Not Set"}
                </span>
                <span className="text-emerald-600 font-medium">Ready for terminal</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
            >
              {submitting ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              <span>{submitting ? "Saving..." : "Save Settings"}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="border-t border-slate-200 pt-2 text-[11px] text-slate-400 flex items-center justify-between">
        <span>Target academic cycle: <strong className="text-slate-600 font-medium">{activeSession?.session_name || "Synchronizing"}</strong></span>
        <span>Branch #{branchId}</span>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";