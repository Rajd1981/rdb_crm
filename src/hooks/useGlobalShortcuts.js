import { useEffect, useState, useCallback } from "react";
import { API_BASE_URL } from "../config/api";

export function useGlobalShortcuts({ user, onLaunchWindow, onCloseAllWindows }) {
  const [shortcutsMap, setShortcutsMap] = useState({});

  const fetchShortcuts = useCallback(async () => {
    if (!user?.id && !user?.uid) return;
    try {
      const res = await fetch(`${API_BASE_URL}/user_shortcuts.php?user_id=${user.id || 1}`);
      const data = await res.json();
      if (data.status === "success" && data.data) {
        const mapping = {};
        data.data.forEach((s) => {
          mapping[s.shortcut_key.toUpperCase()] = s.action_key;
        });
        setShortcutsMap(mapping);
      }
    } catch {
      // Keep defaults
    }
  }, [user?.id, user?.uid]);

  useEffect(() => {
    fetchShortcuts();
    window.addEventListener("shortcuts_updated", fetchShortcuts);
    return () => window.removeEventListener("shortcuts_updated", fetchShortcuts);
  }, [fetchShortcuts]);

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      // Don't trigger if user is actively writing inside an input or textarea
      const tag = e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target.isContentEditable) {
        return;
      }

      const keys = [];
      if (e.ctrlKey) keys.push("CTRL");
      if (e.altKey) keys.push("ALT");
      if (e.shiftKey) keys.push("SHIFT");
      if (e.metaKey) keys.push("CMD");

      const keyName = e.key.length === 1 ? e.key.toUpperCase() : e.key.toUpperCase();
      keys.push(keyName);

      const pressedCombo = keys.join("+");

      if (shortcutsMap[pressedCombo]) {
        e.preventDefault();
        const actionKey = shortcutsMap[pressedCombo];

        if (actionKey === "close_all_windows") {
          if (onCloseAllWindows) onCloseAllWindows();
          return;
        }

        const titleMapping = {
          fee_head: "Fee Head",
          fee_plan: "Fee Plan",
          manage_user: "Manage Users",
          user_type: "User Roles & Privileges",
          qr_attendance: "QR Attendance Kiosk",
          profile_details: "Profile Details",
          settings: "System Settings",
        };

        if (onLaunchWindow) {
          onLaunchWindow(actionKey, titleMapping[actionKey] || actionKey);
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [shortcutsMap, onLaunchWindow, onCloseAllWindows]);
}