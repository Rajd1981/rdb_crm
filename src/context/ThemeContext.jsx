import React, { createContext, useContext, useState, useEffect } from "react";
import { API_BASE_URL } from "../config/api";
import { getAuthUser } from "../components/RouteGuards";

const ThemeContext = createContext();

export const PRESET_THEMES = [
  {
    name: "Navy Classic",
    sidebar_bg: "#17264A",
    sidebar_text: "#F1F5F9",
    accent_color: "#F2A900",
    header_bg: "#FFFFFF",
    app_bg: "#F8FAFC",
    card_border_radius: "1rem"
  },
  {
    name: "Emerald Executive",
    sidebar_bg: "#064E3B",
    sidebar_text: "#ECFDF5",
    accent_color: "#10B981",
    header_bg: "#FFFFFF",
    app_bg: "#F0FDF4",
    card_border_radius: "0.75rem"
  },
  {
    name: "Royal Crimson",
    sidebar_bg: "#4C0519",
    sidebar_text: "#FFF1F2",
    accent_color: "#E11D48",
    header_bg: "#FFFFFF",
    app_bg: "#FFF5F5",
    card_border_radius: "1rem"
  },
  {
    name: "Midnight Obsidian",
    sidebar_bg: "#0F172A",
    sidebar_text: "#E2E8F0",
    accent_color: "#38BDF8",
    header_bg: "#1E293B",
    app_bg: "#0B0F19",
    card_border_radius: "0.5rem"
  },
  {
    name: "Slate Minimal",
    sidebar_bg: "#1E293B",
    sidebar_text: "#F8FAFC",
    accent_color: "#6366F1",
    header_bg: "#FFFFFF",
    app_bg: "#F1F5F9",
    card_border_radius: "1.25rem"
  }
];

export function ThemeProvider({ children }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [theme, setTheme] = useState(PRESET_THEMES[0]);
  const [loading, setLoading] = useState(true);

  // Apply CSS custom variables to root
  const applyCssVariables = (t) => {
    const root = document.documentElement;
    root.style.setProperty("--sidebar-bg", t.sidebar_bg);
    root.style.setProperty("--sidebar-text", t.sidebar_text);
    root.style.setProperty("--accent-color", t.accent_color);
    root.style.setProperty("--header-bg", t.header_bg);
    root.style.setProperty("--app-bg", t.app_bg);
    root.style.setProperty("--card-radius", t.card_border_radius);
  };

  const loadTheme = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/theme_settings.php?branch_id=${branchId}`);
      const d = await res.json();
      if (d.status === "success" && d.data) {
        setTheme(d.data);
        applyCssVariables(d.data);
      } else {
        applyCssVariables(PRESET_THEMES[0]);
      }
    } catch {
      applyCssVariables(PRESET_THEMES[0]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTheme();
  }, [branchId]);

  const updateLiveTheme = (newSettings) => {
    setTheme(newSettings);
    applyCssVariables(newSettings);
  };

  return (
    <ThemeContext.Provider value={{ theme, updateLiveTheme, loadTheme, loading, PRESET_THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}