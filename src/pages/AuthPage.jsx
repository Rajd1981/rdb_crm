import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Lock,
  Phone,
  PhoneCall,
  MessageSquare,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { API_BASE_URL } from "../config/api";
import logo from "../assets/logo.png";

const TABS = [
  { id: "login", label: "Sign in" },
  { id: "forgot", label: "Reset password" },
  { id: "get-uid", label: "Find UID" },
];

export default function AuthPage() {
  const navigate = useNavigate();
  const timerRef = useRef(null);

  const [view, setView] = useState("login"); // 'login' | 'forgot' | 'get-uid'
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [showPassword, setShowPassword] = useState(false);

  // Form states
  const [loginForm, setLoginForm] = useState({ uid: "", password: "" });
  const [getUidForm, setGetUidForm] = useState({ phone: "", password: "" });
  const [retrievedUid, setRetrievedUid] = useState(null);

  // Forgot password flow states
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotPhone, setForgotPhone] = useState("");
  const [otpChannel, setOtpChannel] = useState("whatsapp"); // 'whatsapp' | 'call'
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const showMessage = (type, message) => {
    setFeedback({ type, message });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(
      () => setFeedback({ type: "", message: "" }),
      5000
    );
  };

  const switchTab = (tab) => {
    setView(tab);
    setRetrievedUid(null);
    setFeedback({ type: "", message: "" });
    setForgotStep(1);
    setShowPassword(false);
  };

  const sanitizePhone = (val) => val.replace(/\D/g, "");

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/login.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: loginForm.uid.trim(),
          password: loginForm.password,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        localStorage.setItem("authUser", JSON.stringify(data.user));
        sessionStorage.setItem("rdb_otp_unlocked", "true");
        navigate("/dashboard", { state: { user: data.user } });
      } else {
        showMessage("error", data.message || "Invalid credentials.");
      }
    } catch {
      showMessage("error", "Network error. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleGetUid = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/get_uid.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: sanitizePhone(getUidForm.phone),
          password: getUidForm.password,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setRetrievedUid(data.uid);
        showMessage("success", "UID retrieved successfully.");
      } else {
        showMessage("error", data.message || "Could not retrieve UID.");
      }
    } catch {
      showMessage("error", "Unable to retrieve UID. Try again later.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const cleanPhone = sanitizePhone(forgotPhone);
    if (!cleanPhone) {
      showMessage("error", "Please enter a valid phone number.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/send_otp.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cleanPhone,
          channel: otpChannel, // 'whatsapp' or 'call'
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        showMessage("success", data.message);
        setForgotStep(2);
      } else {
        showMessage("error", data.message || "Failed to dispatch OTP.");
      }
    } catch {
      showMessage(
        "error",
        otpChannel === "call"
          ? "Network issue while initiating OTP call."
          : "Network issue while sending WhatsApp OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/reset_password.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: sanitizePhone(forgotPhone),
          otp: otp.trim(),
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        showMessage("success", data.message);
        setForgotStep(1);
        setOtp("");
        setNewPassword("");
        setView("login");
      } else {
        showMessage("error", data.message || "Reset failed.");
      }
    } catch {
      showMessage("error", "Unable to update password.");
    } finally {
      setLoading(false);
    }
  };

  const activeIndex = TABS.findIndex((t) => t.id === view);

  return (
    <div
      className="min-h-screen flex bg-[#F6F5F1]"
      style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
    >
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-[42%] relative flex-col justify-between overflow-hidden bg-[#0B2340] text-white px-14 py-16">
        <div
          className="pointer-events-none absolute -left-32 top-1/2 -translate-y-1/2 h-[640px] w-[640px] opacity-[0.10]"
          style={{
            background:
              "repeating-conic-gradient(from 0deg, #C9A24B 0deg 2deg, transparent 2deg 10deg)",
            borderRadius: "50%",
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <img
            src={logo}
            alt="RDB Educational Group"
            className="h-11 w-11 rounded-full ring-1 ring-white/20"
          />
          <div className="leading-tight">
            <p
              className="text-lg font-semibold tracking-tight"
              style={{ fontFamily: "'Fraunces', Georgia, serif" }}
            >
              RDB CRM
            </p>
            <p className="text-[11px] text-[#9FB2C8]">RDB Educational Group</p>
          </div>
        </div>

        <div className="relative z-10 max-w-sm">
          <h1
            className="text-[2.35rem] leading-[1.15] font-medium text-white"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            From foundation
            <br />
            to flight.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-[#B9C7D8]">
            One place to manage admissions, students and staff across every
            campus in the RDB group — built for the people who run it.
          </p>

          <ul className="mt-9 space-y-4">
            {[
              "Track enquiries from first call to enrollment",
              "Keep every campus on one shared record",
              "See attendance and fees at a glance",
            ].map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 text-[13.5px] text-[#D7E1EC]"
              >
                <CheckCircle2
                  size={16}
                  className="mt-0.5 shrink-0 text-[#C9A24B]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-[11px] text-[#7C93AB]">
          © {new Date().getFullYear()} RDB Educational Group. All rights
          reserved.
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          {/* Mobile-only brand header */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img
              src={logo}
              alt="RDB Educational Group"
              className="h-10 w-10 rounded-full ring-1 ring-[#0B2340]/10"
            />
            <div className="leading-tight">
              <p
                className="text-base font-semibold text-[#0B2340]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                RDB CRM
              </p>
              <p className="text-[11px] text-slate-500">
                RDB Educational Group
              </p>
            </div>
          </div>

          <h2
            className="text-2xl font-medium text-[#0B2340]"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            {view === "login" && "Welcome back"}
            {view === "forgot" && "Reset your password"}
            {view === "get-uid" && "Find your UID"}
          </h2>
          <p className="mt-1.5 text-[13.5px] text-slate-500">
            {view === "login" && "Sign in with your UID to continue."}
            {view === "forgot" &&
              (otpChannel === "call"
                ? "We'll call your number with a 6-digit OTP."
                : "We'll verify it's you over WhatsApp.")}
            {view === "get-uid" && "Confirm your details to look it up."}
          </p>

          {/* Tabs */}
          <div className="relative mt-7 grid grid-cols-3 rounded-full bg-slate-200/60 p-1">
            <div
              className="absolute inset-y-1 rounded-full bg-white shadow-sm transition-transform duration-300 ease-out"
              style={{
                width: `calc(${100 / TABS.length}% - 4px)`,
                transform: `translateX(calc(${activeIndex * 100}% + ${activeIndex * 4}px))`,
              }}
            />
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`relative z-10 rounded-full py-2 text-[12.5px] font-medium transition-colors ${
                  view === tab.id
                    ? "text-[#0B2340]"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Feedback banner */}
          {feedback.message && (
            <div
              className={`mt-5 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[13px] ${
                feedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {feedback.type === "error" ? (
                <AlertCircle size={16} className="shrink-0" />
              ) : (
                <CheckCircle2 size={16} className="shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* View 1: Login */}
          {view === "login" && (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <Field label="User ID">
                <User
                  className="absolute left-3.5 top-3 text-slate-400"
                  size={17}
                />
                <input
                  type="text"
                  required
                  value={loginForm.uid}
                  onChange={(e) =>
                    setLoginForm({ ...loginForm, uid: e.target.value })
                  }
                  placeholder="Enter your UID"
                  className={inputClass}
                />
              </Field>

              <Field label="Password">
                <Lock
                  className="absolute left-3.5 top-3 text-slate-400"
                  size={17}
                />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={loginForm.password}
                  onChange={(e) =>
                    setLoginForm({ ...loginForm, password: e.target.value })
                  }
                  placeholder="••••••••"
                  className={`${inputClass} pr-10`}
                />
                <PasswordToggle
                  show={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                />
              </Field>

              <SubmitButton
                loading={loading}
                idleLabel="Sign in"
                busyLabel="Signing in…"
              />
            </form>
          )}

          {/* View 2: Forgot Password */}
          {view === "forgot" && (
            <div className="mt-6">
              {forgotStep === 1 ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  {/* Delivery method selector */}
                  <div>
                    <label className="mb-1.5 block text-[12.5px] font-medium text-slate-600">
                      Receive OTP via
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOtpChannel("whatsapp")}
                        className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[13px] font-medium transition-colors ${
                          otpChannel === "whatsapp"
                            ? "border-[#0B2340] bg-[#0B2340]/5 text-[#0B2340]"
                            : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                        }`}
                      >
                        <MessageSquare size={15} />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => setOtpChannel("call")}
                        className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[13px] font-medium transition-colors ${
                          otpChannel === "call"
                            ? "border-[#0B2340] bg-[#0B2340]/5 text-[#0B2340]"
                            : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                        }`}
                      >
                        <PhoneCall size={15} />
                        Voice Call
                      </button>
                    </div>
                  </div>

                  <Field
                    label="Registered phone number"
                    hint="Include country code, numbers only"
                  >
                    <Phone
                      className="absolute left-3.5 top-3 text-slate-400"
                      size={17}
                    />
                    <input
                      type="tel"
                      required
                      value={forgotPhone}
                      onChange={(e) => setForgotPhone(e.target.value)}
                      placeholder="e.g. 919876543210"
                      className={inputClass}
                    />
                  </Field>

                  <SubmitButton
                    loading={loading}
                    idleLabel={
                      otpChannel === "call"
                        ? "Send OTP via Call"
                        : "Send WhatsApp OTP"
                    }
                    busyLabel={
                      otpChannel === "call" ? "Calling…" : "Sending OTP…"
                    }
                    icon={
                      otpChannel === "call" ? (
                        <PhoneCall size={17} />
                      ) : (
                        <ShieldCheck size={17} />
                      )
                    }
                  />
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <p className="text-[12px] text-slate-500">
                    OTP sent via{" "}
                    <span className="font-medium text-[#0B2340]">
                      {otpChannel === "call" ? "voice call" : "WhatsApp"}
                    </span>{" "}
                    to <span className="font-medium">{sanitizePhone(forgotPhone)}</span>
                  </p>

                  <Field label="OTP code">
                    <KeyRound
                      className="absolute left-3.5 top-3 text-slate-400"
                      size={17}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otp}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="6-digit code"
                      className={`${inputClass} tracking-[0.3em]`}
                    />
                  </Field>

                  <Field label="New password">
                    <Lock
                      className="absolute left-3.5 top-3 text-slate-400"
                      size={17}
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Create a new password"
                      className={`${inputClass} pr-10`}
                    />
                    <PasswordToggle
                      show={showPassword}
                      onClick={() => setShowPassword(!showPassword)}
                    />
                  </Field>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setForgotStep(1)}
                      className="w-1/3 rounded-xl border border-slate-200 bg-white py-2.5 text-[13.5px] font-medium text-slate-600 transition-colors hover:bg-slate-50"
                    >
                      Back
                    </button>
                    <div className="w-2/3">
                      <SubmitButton
                        loading={loading}
                        idleLabel="Save password"
                        busyLabel="Updating…"
                      />
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* View 3: Retrieve UID */}
          {view === "get-uid" && (
            <form onSubmit={handleGetUid} className="mt-6 space-y-4">
              <Field label="Registered phone number">
                <Phone
                  className="absolute left-3.5 top-3 text-slate-400"
                  size={17}
                />
                <input
                  type="tel"
                  required
                  value={getUidForm.phone}
                  onChange={(e) =>
                    setGetUidForm({ ...getUidForm, phone: e.target.value })
                  }
                  placeholder="e.g. 919876543210"
                  className={inputClass}
                />
              </Field>

              <Field label="Account password">
                <Lock
                  className="absolute left-3.5 top-3 text-slate-400"
                  size={17}
                />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={getUidForm.password}
                  onChange={(e) =>
                    setGetUidForm({ ...getUidForm, password: e.target.value })
                  }
                  placeholder="Enter your account password"
                  className={`${inputClass} pr-10`}
                />
                <PasswordToggle
                  show={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                />
              </Field>

              <SubmitButton
                loading={loading}
                idleLabel="Find my UID"
                busyLabel="Searching…"
              />

              {retrievedUid && (
                <div className="mt-2 rounded-xl border border-[#C9A24B]/40 bg-[#FBF6E9] px-4 py-3.5 text-center">
                  <p className="text-[11px] font-medium text-[#8A6D1F]">
                    Account found
                  </p>
                  <p className="mt-2 text-xl font-semibold tracking-wide text-[#0B2340] select-all">
                    {retrievedUid}
                  </p>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- small presentational helpers ---------- */

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-[13.5px] text-[#0B2340] placeholder-slate-400 outline-none transition-colors focus:border-[#0B2340]/40 focus:ring-2 focus:ring-[#0B2340]/10";

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-[12.5px] font-medium text-slate-600">
        {label}
      </label>
      <div className="relative">{children}</div>
      {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

function PasswordToggle({ show, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute right-3.5 top-2.5 text-slate-400 hover:text-slate-600"
      tabIndex={-1}
    >
      {show ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );
}

function SubmitButton({ loading, idleLabel, busyLabel, icon }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B2340] py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0F2C50] disabled:opacity-50"
    >
      {loading ? busyLabel : idleLabel}
      {!loading && (icon || <ArrowRight size={16} />)}
    </button>
  );
}