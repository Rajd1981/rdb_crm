import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { 
  Bell, 
  Settings, 
  LogOut, 
  ChevronDown, 
  User as UserIcon, 
  Check, 
  CheckCheck,
  Globe, 
  Calendar,
  MessageSquare,
  Clock
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";
import { getAuthUser } from "../../components/RouteGuards";

export default function Topbar({
  sessions = [],
  activeSessionId,
  onSessionChange,
  user: initialUser,
  onLogout,
  onOpenWindow,
}) {
  const [currentUser, setCurrentUser] = useState(() => initialUser || getAuthUser() || {});
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Notifications State
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);

  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [themeStyles, setThemeStyles] = useState({
    sidebar_bg: "#151b28",
    sidebar_text: "#E2E8F0",
    accent_color: "#f2a900",
  });

  // Keep user updated when props or localStorage update
  useEffect(() => {
    if (initialUser && Object.keys(initialUser).length > 0) {
      setCurrentUser(initialUser);
    }
  }, [initialUser]);

  // Fetch the latest profile data if profile_pic is missing in session
  useEffect(() => {
    const fetchLatestUser = async () => {
      const u = getAuthUser() || {};
      const query = u.id ? `id=${u.id}` : u.uid ? `uid=${encodeURIComponent(u.uid)}` : "";
      if (!query) return;

      try {
        const res = await fetch(`${API_BASE_URL}/profile.php?${query}`);
        const data = await res.json();
        if (data.status === "success" && data.data) {
          setCurrentUser((prev) => ({
            ...prev,
            ...data.data,
          }));
          const stored = JSON.parse(localStorage.getItem("authUser") || "{}");
          localStorage.setItem("authUser", JSON.stringify({ ...stored, ...data.data }));
        }
      } catch (err) {
        // quiet fallback
      }
    };

    fetchLatestUser();

    const handleUserUpdate = (e) => {
      if (e.detail) {
        setCurrentUser((prev) => ({ ...prev, ...e.detail }));
        setImgError(false);
      }
    };

    window.addEventListener("auth_user_updated", handleUserUpdate);
    return () => window.removeEventListener("auth_user_updated", handleUserUpdate);
  }, []);

  // Theme configuration listener
  useEffect(() => {
    const fetchTheme = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/theme_settings.php?branch_id=${branchId}`);
        const data = await res.json();
        if (data.status === "success" && data.data) {
          setThemeStyles({
            sidebar_bg: data.data.sidebar_bg || "#151b28",
            sidebar_text: data.data.sidebar_text || "#E2E8F0",
            accent_color: data.data.accent_color || "#f2a900",
          });
        }
      } catch {}
    };

    fetchTheme();

    const handleThemeUpdate = (e) => {
      if (e.detail) {
        setThemeStyles({
          sidebar_bg: e.detail.sidebar_bg || "#151b28",
          sidebar_text: e.detail.sidebar_text || "#E2E8F0",
          accent_color: e.detail.accent_color || "#f2a900",
        });
      }
    };

    window.addEventListener("theme_updated", handleThemeUpdate);
    return () => window.removeEventListener("theme_updated", handleThemeUpdate);
  }, [branchId]);

  // -------------------------------------------------------------
  // Real-Time Notification Poller from Global DB
  // -------------------------------------------------------------
  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/notifications.php?action=list&branch_id=${branchId}`
      );
      const data = await res.json();
      if (data.status === "success") {
        setNotifications(data.data || []);
        setUnreadCount(Number(data.unread_count || 0));
      }
    } catch (err) {
      // Quiet background polling fallback
    }
  }, [branchId]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000); // 30s auto-refresh
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // -------------------------------------------------------------
  // Filter Displayed Notifications:
  // - If unread messages exist: Show ONLY unread messages (hide read ones)
  // - If no unread messages: Show ONLY the 2 most recent read messages
  // -------------------------------------------------------------
  const displayedNotifications = useMemo(() => {
    const unreadList = notifications.filter((item) => Number(item.is_read) === 0);

    if (unreadList.length > 0) {
      // New messages arrived -> hide old messages, show all unread
      return unreadList;
    }

    // No unread messages -> show only 2 recent read messages
    const readList = notifications.filter((item) => Number(item.is_read) === 1);
    return readList.slice(0, 2);
  }, [notifications]);

  const navRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Mark a single notification as read
  const handleMarkAsRead = async (id, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    try {
      await fetch(`${API_BASE_URL}/notifications.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_read", id }),
      });
      fetchNotifications();
    } catch {}
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    setMarkingAll(true);
    try {
      await fetch(`${API_BASE_URL}/notifications.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_all_read", branch_id: branchId }),
      });
      fetchNotifications();
    } catch {}
    setMarkingAll(false);
  };

  // Click notification to mark read and open window
  const handleNotificationClick = (item) => {
    if (Number(item.is_read) === 0) {
      handleMarkAsRead(item.id, { stopPropagation: () => {} });
    }
    setNotificationsOpen(false);

    if (typeof onOpenWindow === "function" && item.target_menu_key) {
      const labelMap = {
        student_enquiry: "Student Enquiry",
        student_admission: "Student Admission",
        fee_entry: "Fee Entry",
      };

      onOpenWindow({
        id: item.target_menu_key,
        title: labelMap[item.target_menu_key] || "Student Enquiry",
        icon: "graduation-cap",
      });
    }
  };

  const handleOpenProfileWindow = () => {
    setProfileOpen(false);
    if (typeof onOpenWindow === "function") {
      onOpenWindow({
        id: "profile_details",
        title: "Profile Details",
        icon: "user",
      });
    }
  };

  const handleOpenSettingsWindow = () => {
    setProfileOpen(false);
    setNotificationsOpen(false);
    if (typeof onOpenWindow === "function") {
      onOpenWindow({
        id: "settings",
        title: "System Settings",
        icon: "settings",
      });
    }
  };

  const getProfilePicUrl = (path) => {
    if (!path) return null;

    if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("blob:")) {
      if (typeof window !== "undefined" && window.location.protocol === "https:" && path.startsWith("http://")) {
        return path.replace("http://", "https://");
      }
      return path;
    }

    let baseUrl = API_BASE_URL || "";
    if (
      typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      if (baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1") || !baseUrl) {
        baseUrl = window.location.origin;
      }
    }

    const cleanBase = baseUrl.replace(/\/+$/, "");
    const cleanPath = path.replace(/^\/+/, "");
    let finalUrl = `${cleanBase}/${cleanPath}`;

    if (typeof window !== "undefined" && window.location.protocol === "https:" && finalUrl.startsWith("http://")) {
      finalUrl = finalUrl.replace("http://", "https://");
    }

    return finalUrl;
  };

  const profilePicUrl = getProfilePicUrl(currentUser?.profile_pic);

  return (
    <header 
      ref={navRef}
      className="sticky top-0 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 z-30 shadow-sm"
      style={{
        "--accent-color": themeStyles.accent_color,
      }}
    >
      {/* ---------- Left: Academic Session Selector ---------- */}
      <div className="flex items-center gap-2">
        <div className="relative flex items-center rounded-full border border-slate-200 bg-slate-50/70 hover:bg-slate-100 transition-colors pl-3.5 pr-8 py-1.5 shadow-sm">
          <Calendar size={14} className="text-slate-500 mr-2 shrink-0" />
          <select
            value={activeSessionId}
            onChange={onSessionChange}
            aria-label="Select Academic Session"
            className="cursor-pointer appearance-none bg-transparent text-xs font-bold tracking-wide text-slate-800 focus:outline-none"
          >
            {sessions.length === 0 && <option value="">2026-27</option>}
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.session_name} {s.is_current == 1 ? "(Active)" : ""}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-3 text-slate-400" />
        </div>
      </div>

      {/* ---------- Right: Actions & User Dropdown ---------- */}
      <div className="flex items-center gap-2.5">
        {/* --- 1. Notification Dropdown --- */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen(!notificationsOpen);
              setProfileOpen(false);
              if (!notificationsOpen) fetchNotifications();
            }}
            className={`relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 cursor-pointer ${
              notificationsOpen ? "bg-slate-100 text-slate-900" : ""
            }`}
            title="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span 
                className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9.5px] font-bold text-white shadow-xs ring-2 ring-white animate-pulse"
                style={{ backgroundColor: themeStyles.accent_color }}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2.5 w-80 sm:w-96 rounded-2xl border border-slate-100 bg-white p-2.5 shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-150 z-50">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Notifications</span>
                  {unreadCount > 0 ? (
                    <span 
                      className="rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                      style={{
                        backgroundColor: `${themeStyles.accent_color}25`,
                        color: themeStyles.accent_color
                      }}
                    >
                      {unreadCount} New
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-medium">Recent</span>
                  )}
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    disabled={markingAll}
                    className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  >
                    <CheckCheck size={13} />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              {/* Notification List */}
              <div className="divide-y divide-slate-50 py-1 max-h-72 overflow-y-auto">
                {displayedNotifications.length === 0 ? (
                  <div className="py-8 text-center text-slate-400">
                    <MessageSquare size={22} className="mx-auto mb-1.5 opacity-40" />
                    <p className="text-xs font-medium">No notifications</p>
                    <span className="text-[10.5px] text-slate-400">New public inquiries will appear here</span>
                  </div>
                ) : (
                  displayedNotifications.map((item) => {
                    const isUnread = Number(item.is_read) === 0;

                    return (
                      <div
                        key={item.id}
                        onClick={() => handleNotificationClick(item)}
                        className={`group flex items-start gap-2.5 px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                          isUnread ? "bg-slate-50 hover:bg-slate-100/80" : "hover:bg-slate-50/60"
                        }`}
                      >
                        <span 
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full transition-colors ${
                            isUnread ? "ring-2 ring-white" : "bg-slate-300"
                          }`}
                          style={isUnread ? { backgroundColor: themeStyles.accent_color } : {}}
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className={`text-xs truncate ${isUnread ? "font-bold text-slate-900" : "font-medium text-slate-600"}`}>
                              {item.title}
                            </p>
                            <span className="text-[9.5px] font-mono text-slate-400 shrink-0 flex items-center gap-0.5">
                              <Clock size={10} />
                              {item.created_at ? item.created_at.slice(11, 16) : ""}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-relaxed">
                            {item.message}
                          </p>
                        </div>

                        {isUnread && (
                          <button
                            type="button"
                            onClick={(e) => handleMarkAsRead(item.id, e)}
                            className="mt-0.5 p-1 rounded text-slate-400 hover:text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            title="Mark as read"
                          >
                            <Check size={12} />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* --- 2. Settings Quick Action Icon Button --- */}
        <div className="relative">
          <button
            type="button"
            onClick={handleOpenSettingsWindow}
            className="rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            title="System Settings"
          >
            <Settings size={18} />
          </button>
        </div>

        {/* --- 3. User Identity & Menu Dropdown --- */}
        <div className="relative ml-1">
          <button
            type="button"
            onClick={() => {
              setProfileOpen(!profileOpen);
              setNotificationsOpen(false);
            }}
            className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-1.5 pr-3 transition hover:bg-slate-100 hover:border-slate-300 focus:outline-none cursor-pointer"
          >
            {/* Dynamic Avatar */}
            <div 
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-sm overflow-hidden border border-slate-200"
              style={{ backgroundColor: themeStyles.sidebar_bg }}
            >
              {profilePicUrl && !imgError ? (
                <img
                  src={profilePicUrl}
                  alt={currentUser?.name || "User Avatar"}
                  className="h-full w-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : currentUser?.name ? (
                currentUser.name.charAt(0).toUpperCase()
              ) : (
                <UserIcon size={14} />
              )}
            </div>

            <div className="text-left leading-tight hidden sm:block">
              <div className="text-xs font-bold text-slate-800 truncate max-w-[110px]">
                {currentUser?.name || "Admin"}
              </div>
              <div className="text-[11px] font-medium text-slate-400 capitalize">
                {currentUser?.role_name || currentUser?.role || "Staff"}
              </div>
            </div>
            <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`} />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2.5 w-60 rounded-2xl border border-slate-100 bg-white p-2 shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-150 z-50">
              <div className="border-b border-slate-100 px-3 py-2.5 flex items-center gap-3">
                <div 
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm overflow-hidden border border-slate-200"
                  style={{ backgroundColor: themeStyles.sidebar_bg }}
                >
                  {profilePicUrl && !imgError ? (
                    <img
                      src={profilePicUrl}
                      alt={currentUser?.name || "User Avatar"}
                      className="h-full w-full object-cover"
                      onError={() => setImgError(true)}
                    />
                  ) : currentUser?.name ? (
                    currentUser.name.charAt(0).toUpperCase()
                  ) : (
                    <UserIcon size={16} />
                  )}
                </div>
                <div className="truncate">
                  <h4 className="text-xs font-bold text-slate-900 truncate">{currentUser?.name || "Admin User"}</h4>
                  <p className="text-[11px] text-slate-400">{currentUser?.role_name || currentUser?.role || "Administrator"}</p>
                  <p className="text-[10px] font-mono text-slate-400 truncate">{currentUser?.uid}</p>
                </div>
              </div>

              <div className="space-y-0.5 py-1.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={handleOpenProfileWindow}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors font-medium cursor-pointer"
                >
                  <UserIcon size={14} style={{ color: themeStyles.accent_color }} />
                  Profile Details
                </button>
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Globe size={14} className="text-slate-400" />
                    Language
                  </div>
                  <span 
                    className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: `${themeStyles.accent_color}25`,
                      color: themeStyles.accent_color
                    }}
                  >
                    EN
                  </span>
                </button>
              </div>

              <div className="border-t border-slate-100 pt-1">
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <LogOut size={14} />
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}