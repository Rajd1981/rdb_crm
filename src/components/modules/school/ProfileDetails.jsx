import React, { useState, useEffect } from "react";
import {
  User,
  Phone,
  MapPin,
  Shield,
  Lock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Camera,
  Save,
  KeyRound,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ProfileDetails() {
  const authUser = getAuthUser() || {};
  const [loading, setLoading] = useState(true);
  const [submittingProfile, setSubmittingProfile] = useState(false);
  const [submittingPassword, setSubmittingPassword] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Profile Form State
  const [profileForm, setProfileForm] = useState({
    name: "",
    phone: "",
    address: "",
    profile_pic: "",
    role_name: "",
    uid: "",
  });

  // Image Upload State
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  // Password Form State
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
  });

  const loadUserData = async () => {
    try {
      setLoading(true);
      const query = authUser.id ? `id=${authUser.id}` : `uid=${encodeURIComponent(authUser.uid || "")}`;
      const res = await fetch(`${API_BASE_URL}/profile.php?${query}`);
      const data = await res.json();

      if (data.status === "success" && data.data) {
        setProfileForm({
          name: data.data.name || "",
          phone: data.data.phone || "",
          address: data.data.address || "",
          profile_pic: data.data.profile_pic || "",
          role_name: data.data.role_name || authUser.role_name || "Staff",
          uid: data.data.uid || authUser.uid,
        });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load user profile." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUserData();
  }, []);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      setSubmittingProfile(true);
      const formData = new FormData();
      formData.append("action", "update_profile");
      formData.append("id", authUser.id || "");
      formData.append("uid", authUser.uid || "");
      formData.append("name", profileForm.name.trim());
      formData.append("phone", profileForm.phone.trim());
      formData.append("address", profileForm.address.trim());
      if (imageFile) {
        formData.append("profile_pic_file", imageFile);
      }

      const res = await fetch(`${API_BASE_URL}/profile.php`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });

        // Update local session data so Topbar reflects changes
        const stored = JSON.parse(localStorage.getItem("authUser") || "{}");
        const updated = {
          ...stored,
          name: data.user.name,
          phone: data.user.phone,
          profile_pic: data.user.profile_pic,
        };
        localStorage.setItem("authUser", JSON.stringify(updated));

        setTimeout(() => setFeedback({ type: "", message: "" }), 3500);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving profile." });
    } finally {
      setSubmittingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordForm.current_password || !passwordForm.new_password) return;

    try {
      setSubmittingPassword(true);
      const formData = new FormData();
      formData.append("action", "change_password");
      formData.append("id", authUser.id || "");
      formData.append("uid", authUser.uid || "");
      formData.append("current_password", passwordForm.current_password);
      formData.append("new_password", passwordForm.new_password);

      const res = await fetch(`${API_BASE_URL}/profile.php`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setPasswordForm({ current_password: "", new_password: "" });
        setTimeout(() => setFeedback({ type: "", message: "" }), 3500);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error updating password." });
    } finally {
      setSubmittingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-400 gap-2 text-xs">
        <Loader2 className="animate-spin text-[#f2a900]" size={18} />
        <span>Loading profile data...</span>
      </div>
    );
  }

  const avatarSrc = previewUrl || (profileForm.profile_pic ? `${API_BASE_URL}/${profileForm.profile_pic}` : null);

  return (
    <div className="space-y-4 max-w-3xl mx-auto p-1">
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

      {/* Main Details & Avatar Form */}
      <form
        onSubmit={handleUpdateProfile}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col sm:flex-row items-center gap-4 pb-4 border-b border-slate-100">
          {/* Avatar with Camera Overlay */}
          <div className="relative group">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#151b28] text-2xl font-bold text-white shadow-md overflow-hidden border border-slate-200">
              {avatarSrc ? (
                <img src={avatarSrc} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                profileForm.name ? profileForm.name.charAt(0).toUpperCase() : "U"
              )}
            </div>
            <label
              className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#151b28] text-white shadow-lg transition-transform hover:scale-110"
              title="Upload Photo"
            >
              <Camera size={13} />
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="text-center sm:text-left flex-1">
            <h2 className="text-base font-bold text-slate-800">{profileForm.name || "User Name"}</h2>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1">
              <span className="font-mono text-xs text-slate-500 font-semibold">{profileForm.uid}</span>
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 border border-amber-200">
                <Shield size={10} />
                {profileForm.role_name}
              </span>
              <span className="text-[11px] text-slate-400">Branch #{authUser.branch_id || 1}</span>
            </div>
          </div>
        </div>

        {/* Input Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Full Name</label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 text-slate-400" size={14} />
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className={`${inputClass} pl-8`}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Mobile Phone</label>
            <div className="relative">
              <Phone className="absolute left-3 top-2.5 text-slate-400" size={14} />
              <input
                type="tel"
                required
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className={`${inputClass} pl-8 font-mono`}
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Residential Address</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 text-slate-400" size={14} />
              <input
                type="text"
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                placeholder="House / Street, Locality, City"
                className={`${inputClass} pl-8`}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={submittingProfile}
            className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
          >
            {submittingProfile ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Save Profile Changes</span>
          </button>
        </div>
      </form>

      {/* Password Reset Form */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3.5"
      >
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <KeyRound size={15} className="text-[#f2a900]" />
          <h3 className="text-xs font-bold text-slate-800">Change Account Password</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Current Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 text-slate-400" size={14} />
              <input
                type="password"
                required
                value={passwordForm.current_password}
                onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                placeholder="••••••••"
                className={`${inputClass} pl-8`}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">New Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 text-slate-400" size={14} />
              <input
                type="password"
                required
                value={passwordForm.new_password}
                onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                placeholder="Minimum 6 characters"
                className={`${inputClass} pl-8`}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={submittingPassword}
            className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
          >
            {submittingPassword && <Loader2 size={13} className="animate-spin" />}
            <span>Update Password</span>
          </button>
        </div>
      </form>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";