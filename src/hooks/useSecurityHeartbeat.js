import { useEffect, useState, useCallback } from "react";
import { API_BASE_URL } from "../config/api";

export function useSecurityHeartbeat(user, intervalMs = 5000) {
  const [lockedReason, setLockedReason] = useState(null);

  const lockSession = useCallback((reason) => {
    localStorage.removeItem("authUser");
    setLockedReason(reason || "Account deactivated by administrator.");
  }, []);

  const checkStatus = useCallback(async () => {
    if (!user?.uid && !user?.id) return;

    try {
      const query = user.id ? `id=${user.id}` : `uid=${encodeURIComponent(user.uid)}`;
      const res = await fetch(`${API_BASE_URL}/check_auth_status.php?${query}`);
      const data = await res.json();

      if (data.status === "locked") {
        lockSession(data.message);
      }
    } catch {
      // Network hiccup; keep session intact
    }
  }, [user?.id, user?.uid, lockSession]);

  useEffect(() => {
    if (!user) return;

    // Check immediately on render/window focus
    checkStatus();

    const timer = setInterval(checkStatus, intervalMs);
    const handleFocus = () => checkStatus();

    window.addEventListener("focus", handleFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [user, intervalMs, checkStatus]);

  return {
    isLocked: Boolean(lockedReason),
    lockedReason,
    handleAcknowledge: () => {
      window.location.href = "/auth";
    },
  };
}