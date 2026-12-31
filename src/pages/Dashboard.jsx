import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldAlert, LogOut } from "lucide-react";
import { API_BASE_URL } from "../config/api";
import { getAuthUser } from "../components/RouteGuards";

// Subcomponents
import Topbar from "../components/dashboard/Topbar";
import DockTray from "../components/dashboard/DockTray";
import WindowFrame from "../components/dashboard/WindowFrame";
import InfoModal from "../components/dashboard/InfoModal";
import Sidebar from "../components/dashboard/Sidebar";
import OtpLockScreen from "../components/dashboard/OtpLockScreen";

// Import the dedicated dashboard view component
import DashboardView from "../components/dashboard/dashboardview";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

function getEventCombo(e) {
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return null;

  const parts = [];
  if (e.ctrlKey) parts.push("CTRL");
  if (e.altKey) parts.push("ALT");
  if (e.shiftKey) parts.push("SHIFT");
  if (e.metaKey) parts.push("CMD");

  let key = "";
  if (e.code.startsWith("Key")) {
    key = e.code.replace("Key", "").toUpperCase();
  } else if (e.code.startsWith("Digit")) {
    key = e.code.replace("Digit", "");
  } else if (e.code.startsWith("Numpad")) {
    key = e.code.replace("Numpad", "NUM");
  } else {
    key = e.key.toUpperCase();
  }

  parts.push(key);
  return parts.join("+");
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(() => {
    try {
      const direct = typeof getAuthUser === "function" ? getAuthUser() : null;
      if (direct) return direct;
      const stored = localStorage.getItem("authUser");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // Lock immediately if browser/tab was reopened without an unlocked session
  const [otpLockReason, setOtpLockReason] = useState(() => {
    return sessionStorage.getItem("rdb_otp_unlocked") === "true" ? null : "reopen";
  });

  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState("");
  const [activeSession, setActiveSession] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [lockedReason, setLockedReason] = useState(null);
  const [activeModal, setActiveModal] = useState(null);

  const [openWindows, setOpenWindows] = useState([]);
  const [topZIndex, setTopZIndex] = useState(20);

  const [shortcutsMap, setShortcutsMap] = useState({});
  const [sidebarShortcutHints, setSidebarShortcutHints] = useState({});

  const lockSession = useCallback((reason = "idle") => {
    sessionStorage.removeItem("rdb_otp_unlocked");
    setOtpLockReason(reason);
  }, []);

  const unlockSession = useCallback(() => {
    sessionStorage.setItem("rdb_otp_unlocked", "true");
    setOtpLockReason(null);
  }, []);

  // 30-Minute Inactivity & Sleep/Wake Detector
  useEffect(() => {
    if (!user || otpLockReason || lockedReason) return;

    let lastActivity = Date.now();

    const resetTimer = () => {
      lastActivity = Date.now();
    };

    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    const interval = setInterval(() => {
      if (Date.now() - lastActivity >= IDLE_TIMEOUT_MS) {
        lockSession("idle");
      }
    }, 15000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
      clearInterval(interval);
    };
  }, [user, otpLockReason, lockedReason, lockSession]);

  // Security Heartbeat
  const checkSecurityStatus = useCallback(async () => {
    if (!user?.uid && !user?.id) return;

    try {
      const query = user.id ? `id=${user.id}` : `uid=${encodeURIComponent(user.uid)}`;
      const res = await fetch(`${API_BASE_URL}/check_auth_status.php?${query}`);
      const data = await res.json();

      if (data.status === "locked") {
        localStorage.removeItem("authUser");
        sessionStorage.removeItem("rdb_otp_unlocked");
        setLockedReason(data.message || "Account access suspended by administrator.");
      }
    } catch {}
  }, [user?.id, user?.uid]);

  useEffect(() => {
    if (!user) return;
    checkSecurityStatus();
    const interval = setInterval(checkSecurityStatus, 4000);
    const handleFocus = () => checkSecurityStatus();

    window.addEventListener("focus", handleFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [user, checkSecurityStatus]);

  // Live Profile Synchronizer
  useEffect(() => {
    const handleProfileUpdate = (e) => {
      const updatedUser = e.detail;
      setUser((prev) => ({ ...prev, ...updatedUser }));
      setDashboardData((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, ...updatedUser },
            }
          : prev
      );
    };

    window.addEventListener("user_profile_updated", handleProfileUpdate);
    return () => window.removeEventListener("user_profile_updated", handleProfileUpdate);
  }, []);

  // Keyboard Shortcuts Loader
  const loadShortcuts = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/user_shortcuts.php?user_id=${user.id}`);
      if (!res.ok) return;

      const data = await res.json();
      if (data.status === "success" && data.data) {
        const keyMap = {};
        const hints = {};

        data.data.forEach((s) => {
          const upperKey = s.shortcut_key.toUpperCase();
          keyMap[upperKey] = s.action_key;
          hints[s.action_key] = s.shortcut_key;
        });

        setShortcutsMap(keyMap);
        setSidebarShortcutHints(hints);
      }
    } catch {}
  }, [user?.id]);

  useEffect(() => {
    loadShortcuts();
    window.addEventListener("shortcuts_updated", loadShortcuts);
    return () => window.removeEventListener("shortcuts_updated", loadShortcuts);
  }, [loadShortcuts]);

  // Window Management
  const bringToFront = (id) => {
    setTopZIndex((prev) => {
      const nextZ = prev + 1;
      setOpenWindows((windows) =>
        windows.map((w) => (w.id === id ? { ...w, zIndex: nextZ } : w))
      );
      return nextZ;
    });
  };

  const launchWindow = useCallback((id, title) => {
    const titleLookup = {
      student_enquiry: "Student Enquiry",
      student_admission: "Student Admission",
      student_renewal: "Student Renewal",
      recycle_student_enquiry: "Recycle Bin — Student Enquiry",
      area_entry: "Transport Area Entry",
      import_student: "Import Students (CSV)",
      fee_head: "Fee Head",
      fee_plan: "Configure Fee Plan",
      fee_category: "Fee Category",
      manage_users: "Manage Users",
      user_types: "User Types",
      roles: "User Types",
      qr_attendance: "QR Attendance Setting",
      profile_details: "Profile Details",
      settings: "System Settings",
      fee_entry: "Fee Entry",
    };

    const windowTitle = title || titleLookup[id] || id;

    setTopZIndex((prev) => {
      const nextZ = prev + 1;
      setOpenWindows((prevWindows) => {
        const exists = prevWindows.find((w) => w.id === id);
        if (exists) {
          return prevWindows.map((w) =>
            w.id === id ? { ...w, isMinimized: false, zIndex: nextZ } : w
          );
        }
        return [
          ...prevWindows,
          { id, title: windowTitle, isMinimized: false, isMaximized: false, zIndex: nextZ },
        ];
      });
      return nextZ;
    });
  }, []);

  const handleOpenTopWindow = (target) => {
    if (!target) return;
    if (typeof target === "string") {
      launchWindow(target);
    } else if (typeof target === "object" && target.id) {
      launchWindow(target.id, target.title);
    }
  };

  const minimizeWindow = (id) => {
    setOpenWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isMinimized: true } : w))
    );
  };

  const toggleMaximizeWindow = (id) => {
    setOpenWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isMaximized: !w.isMaximized } : w))
    );
    bringToFront(id);
  };

  const closeWindow = (id) => {
    setOpenWindows((prev) => prev.filter((w) => w.id !== id));
  };

  const closeAllWindows = useCallback(() => {
    setOpenWindows([]);
  }, []);

  const toggleDockWindow = (id) => {
    setOpenWindows((prev) => {
      const target = prev.find((w) => w.id === id);
      if (target && target.isMinimized) {
        bringToFront(id);
        return prev.map((w) => (w.id === id ? { ...w, isMinimized: false } : w));
      }
      return prev.map((w) => (w.id === id ? { ...w, isMinimized: !w.isMinimized } : w));
    });
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      // Disable global app shortcuts while OTP lock screen is active
      if (otpLockReason || lockedReason) return;

      const tag = e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target.isContentEditable) {
        return;
      }

      const combo = getEventCombo(e);
      if (!combo) return;

      if (shortcutsMap[combo]) {
        e.preventDefault();
        e.stopPropagation();

        const actionKey = shortcutsMap[combo];
        if (actionKey === "close_all_windows") {
          closeAllWindows();
        } else {
          launchWindow(actionKey);
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleGlobalKeyDown, { capture: true });
  }, [shortcutsMap, launchWindow, closeAllWindows, otpLockReason, lockedReason]);

  // Fetch Dashboard Metrics & Academic Sessions
  const fetchDashboardMetrics = useCallback(
    async (targetSessionId = "") => {
      if (!user?.uid) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const url = `${API_BASE_URL}/get_dashboard_data.php?uid=${encodeURIComponent(
          user.uid
        )}&session_id=${encodeURIComponent(targetSessionId)}`;

        const res = await fetch(url, {
          headers: {
            Accept: "application/json",
            ...(targetSessionId ? { "X-Session-Id": String(targetSessionId) } : {}),
          },
        });
        const result = await res.json();

        if (result.status === "success") {
          const localUser = JSON.parse(localStorage.getItem("authUser") || "{}");
          const mergedUser = {
            ...localUser,
            ...result.data.user,
            phone: result.data.user?.phone || localUser.phone || "",
            profile_pic: result.data.user?.profile_pic || localUser.profile_pic || null,
          };

          localStorage.setItem("authUser", JSON.stringify(mergedUser));

          setDashboardData({
            ...result.data,
            user: mergedUser,
          });
          setUser(mergedUser);
          setSessions(result.data.sessions || []);

          if (result.data.active_session) {
            setActiveSessionId(String(result.data.active_session.id));
            setActiveSession(result.data.active_session);
          }
        }
      } catch (err) {
        console.error("Failed to load dashboard metrics:", err);
      } finally {
        setLoading(false);
      }
    },
    [user?.uid]
  );

  useEffect(() => {
    fetchDashboardMetrics();
  }, [fetchDashboardMetrics]);

  // Handle Session Change from Topbar
  const handleSessionChange = (e) => {
    const nextId = e.target.value;
    setActiveSessionId(nextId);
    const matched = sessions.find((s) => String(s.id) === String(nextId));
    if (matched) {
      setActiveSession(matched);
    }
    fetchDashboardMetrics(nextId);
  };

  const handleLogout = () => {
    localStorage.removeItem("authUser");
    sessionStorage.removeItem("rdb_otp_unlocked");
    navigate("/auth", { replace: true });
  };

  return (
    <div className="flex h-screen w-screen select-none overflow-hidden bg-slate-100 font-sans text-slate-800">
      {/* Admin Suspension Modal */}
      {lockedReason && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 shadow-inner">
              <ShieldAlert size={32} />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">Access Suspended</h2>
              <p className="text-xs text-slate-600 leading-relaxed px-2">
                {lockedReason}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                window.location.href = "/auth";
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-sm"
            >
              <LogOut size={14} />
              <span>Return to Login</span>
            </button>
          </div>
        </div>
      )}

      {/* Reopen / 30-Min Inactivity OTP Lock Screen */}
      {!lockedReason && otpLockReason && (
        <OtpLockScreen
          user={dashboardData?.user || user}
          reason={otpLockReason}
          onUnlock={unlockSession}
          onLogout={handleLogout}
        />
      )}

      {/* 1. Sidebar - Displays exact active session name */}
      <Sidebar
        activeSessionName={activeSession?.session_name || dashboardData?.active_session?.session_name}
        onLaunchWindow={launchWindow}
        permissions={dashboardData?.permissions || null}
        shortcuts={sidebarShortcutHints}
        fetchPermissions={async () => {
          if (!user?.uid) return [];
          try {
            const res = await fetch(
              `${API_BASE_URL}/get_menu_permissions.php?uid=${encodeURIComponent(user.uid)}`
            );
            const data = await res.json();
            return data.status === "success" ? data.permissions : [];
          } catch {
            return [];
          }
        }}
      />

      {/* 2. Main Work Area */}
      <div className="relative flex flex-1 flex-col h-full overflow-hidden">
        <Topbar
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSessionChange={handleSessionChange}
          user={dashboardData?.user || user}
          onLogout={handleLogout}
          onOpenWindow={handleOpenTopWindow}
        />

        <div className="flex h-6 shrink-0 items-center gap-1.5 border-b border-slate-300/70 bg-slate-200/80 px-4">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </div>

        <main className="flex-1 overflow-y-auto bg-slate-100 p-6 pb-24">
          <DashboardView
            key={`dash-view-${activeSessionId}`}
            dashboardData={dashboardData}
            user={user}
            activeSession={activeSession || dashboardData?.active_session}
            activeSessionName={activeSession?.session_name || dashboardData?.active_session?.session_name}
          />
        </main>

        {/* 3. Floating Modular Windows */}
        {openWindows.map((win) => (
          <div
            key={win.id}
            style={{ display: win.isMinimized ? "none" : "contents" }}
          >
            <WindowFrame
              win={win}
              activeSession={activeSession || dashboardData?.active_session}
              onMinimize={minimizeWindow}
              onMaximize={toggleMaximizeWindow}
              onClose={closeWindow}
              onFocus={bringToFront}
              launchWindow={launchWindow}
              onLaunchWindow={launchWindow}
            />
          </div>
        ))}

        {/* 4. Bottom Dock Tray */}
        <DockTray
          openWindows={openWindows}
          onToggleWindow={toggleDockWindow}
          onOpenAbout={() => setActiveModal("about")}
          onOpenContact={() => setActiveModal("contact")}
          onOpenUserManual={() => launchWindow("user_manual", "User Manual")}
        />

        {/* 5. Modals */}
        <InfoModal type={activeModal} onClose={() => setActiveModal(null)} />
      </div>
    </div>
  );
}