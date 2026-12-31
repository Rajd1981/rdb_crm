import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  KeyRound,
  LogOut,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Send,
  PhoneCall,
  MessageSquare,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";
import logo from "../../assets/logo.png";

export default function OtpLockScreen({ user, reason, onUnlock, onLogout }) {
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpChannel, setOtpChannel] = useState("whatsapp"); // 'whatsapp' | 'call'
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [cooldown, setCooldown] = useState(0);

  const phone = user?.phone || "";

  const maskPhone = (num) => {
    const clean = String(num).replace(/\D/g, "");
    if (clean.length < 4) return "your registered number";
    return `+${clean.slice(0, 2)} ••••••${clean.slice(-4)}`;
  };

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const triggerSendOtp = useCallback(
    async (selectedChannel = otpChannel) => {
      const cleanPhone = String(phone).replace(/\D/g, "");
      if (!cleanPhone) {
        setFeedback({
          type: "error",
          message:
            "No phone number found on your profile. Please sign out and sign in again.",
        });
        return;
      }

      setSending(true);
      setFeedback({ type: "", message: "" });
      try {
        const res = await fetch(`${API_BASE_URL}/send_otp.php`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: cleanPhone,
            channel: selectedChannel,
          }),
        });
        const data = await res.json();
        if (data.status === "success") {
          setOtpSent(true);
          setOtpChannel(selectedChannel);
          setFeedback({
            type: "success",
            message:
              selectedChannel === "call"
                ? `OTP call initiated to ${maskPhone(cleanPhone)}`
                : `OTP sent to ${maskPhone(cleanPhone)} on WhatsApp`,
          });
          setCooldown(45);
        } else {
          setFeedback({
            type: "error",
            message:
              data.message ||
              (selectedChannel === "call"
                ? "Failed to initiate OTP call."
                : "Failed to dispatch WhatsApp OTP."),
          });
        }
      } catch {
        setFeedback({
          type: "error",
          message:
            selectedChannel === "call"
              ? "Network issue while initiating OTP call."
              : "Network issue while sending WhatsApp OTP.",
        });
      } finally {
        setSending(false);
      }
    },
    [phone, otpChannel]
  );

  const handleVerify = async (e) => {
    e.preventDefault();
    if (otp.trim().length < 4) return;

    setLoading(true);
    setFeedback({ type: "", message: "" });
    try {
      const res = await fetch(`${API_BASE_URL}/verify_otp.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: user?.uid,
          phone: String(phone).replace(/\D/g, ""),
          otp: otp.trim(),
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setOtp("");
        setOtpSent(false);
        onUnlock();
      } else {
        setFeedback({
          type: "error",
          message: data.message || "Invalid or expired OTP.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Unable to verify OTP. Please check your connection.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-[#0B2340]/90 backdrop-blur-xl p-4 select-none"
      style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
    >
      <div className="w-full max-w-[400px] rounded-2xl border border-white/15 bg-[#F6F5F1] p-7 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="RDB CRM"
              className="h-10 w-10 rounded-full ring-1 ring-[#0B2340]/15"
            />
            <div className="leading-tight">
              <p
                className="text-base font-semibold text-[#0B2340]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                Session Locked
              </p>
              <p className="text-[11.5px] text-slate-500">
                {user?.name || user?.uid} ({user?.uid})
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-800">
            <ShieldCheck size={13} />
            OTP Lock
          </span>
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-slate-600">
          {reason === "idle"
            ? `Your session was locked after 30 minutes of inactivity. Request an OTP to ${maskPhone(phone)} to continue.`
            : `Welcome back. Request an OTP to ${maskPhone(phone)} to unlock your workspace.`}
        </p>

        {/* Feedback banner */}
        {feedback.message && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
              feedback.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {feedback.type === "error" ? (
              <AlertCircle size={15} className="shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Step 1: Choose Channel & Send OTP */}
        {!otpSent ? (
          <div className="mt-5 space-y-3">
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

            <button
              type="button"
              disabled={sending}
              onClick={() => triggerSendOtp(otpChannel)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B2340] py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0F2C50] disabled:opacity-50"
            >
              {otpChannel === "call" ? (
                <PhoneCall size={15} className={sending ? "animate-pulse" : ""} />
              ) : (
                <Send size={15} className={sending ? "animate-pulse" : ""} />
              )}
              <span>
                {sending
                  ? otpChannel === "call"
                    ? "Calling…"
                    : "Sending OTP…"
                  : otpChannel === "call"
                  ? "Send OTP via Call"
                  : "Send WhatsApp OTP"}
              </span>
            </button>
          </div>
        ) : (
          /* Step 2: Verification Form */
          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[12.5px] font-medium text-slate-600">
                  {otpChannel === "call" ? "Voice Call OTP code" : "WhatsApp OTP code"}
                </label>
                <button
                  type="button"
                  disabled={sending || cooldown > 0}
                  onClick={() => triggerSendOtp(otpChannel)}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0B2340] hover:underline disabled:opacity-40 disabled:no-underline"
                >
                  <RefreshCw size={12} className={sending ? "animate-spin" : ""} />
                  {sending
                    ? "Sending…"
                    : cooldown > 0
                    ? `Resend in ${cooldown}s`
                    : "Resend OTP"}
                </button>
              </div>

              <div className="relative">
                <KeyRound
                  className="absolute left-3.5 top-3 text-slate-400"
                  size={17}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit code"
                  className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-center text-base font-semibold tracking-[0.35em] text-[#0B2340] placeholder-slate-400 outline-none transition-colors focus:border-[#0B2340]/40 focus:ring-2 focus:ring-[#0B2340]/10"
                />
              </div>

              {/* Quick switch to alternate channel if cooldown is done */}
              {cooldown <= 0 && !sending && (
                <div className="mt-2 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      triggerSendOtp(otpChannel === "call" ? "whatsapp" : "call")
                    }
                    className="text-[11.5px] font-medium text-slate-500 hover:text-[#0B2340] hover:underline"
                  >
                    {otpChannel === "call"
                      ? "Try WhatsApp OTP instead"
                      : "Try Voice Call OTP instead"}
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || otp.length < 4}
              className="w-full rounded-xl bg-[#0B2340] py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0F2C50] disabled:opacity-50"
            >
              {loading ? "Verifying…" : "Unlock dashboard"}
            </button>
          </form>
        )}

        {/* Logout button */}
        <div className="mt-5 border-t border-slate-200/80 pt-4 text-center">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-rose-600 hover:text-rose-700 transition-colors"
          >
            <LogOut size={14} />
            <span>Logout of account</span>
          </button>
        </div>
      </div>
    </div>
  );
}