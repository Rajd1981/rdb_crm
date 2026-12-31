import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import { ProtectedRoute, PublicRoute } from "./components/RouteGuards";
import { PhoneOff, Monitor } from "lucide-react";

export default function App() {
  return (
    <>
      {/* 1. Mobile Blocker (Shown on phones/small screens, hidden on desktop: md:hidden) */}
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 px-6 py-12 text-center md:hidden">
        {/* Glowing Icon Card */}
        <div className="relative mb-6 flex items-center justify-center">
          <div className="absolute -inset-2 rounded-full bg-rose-500/20 blur-xl animate-pulse" />
          <div className="relative rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-2xl backdrop-blur-md">
            <PhoneOff className="h-12 w-12 text-rose-400" strokeWidth={1.75} />
          </div>
        </div>

        {/* Message */}
        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          This app is not for smartphones
        </h1>
        <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">
          This platform is optimized for larger screens. Please open this link on a desktop or laptop to continue.
        </p>

        {/* Info Badge */}
        <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-400 shadow-inner">
          <Monitor className="h-4 w-4 text-emerald-400" />
          <span>Requires Desktop Browser</span>
        </div>
      </div>

      {/* 2. Main App Content (Hidden on mobile devices, visible on desktop: hidden md:block) */}
      <div className="hidden md:block min-h-screen">
        <Router>
          <Routes>
            {/* Root path: auto-redirects to dashboard (which guards will filter) */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            {/* Public-only: inaccessible once logged in */}
            <Route
              path="/auth"
              element={
                <PublicRoute>
                  <AuthPage />
                </PublicRoute>
              }
            />

            {/* Protected-only: requires active session */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />

            {/* Catch-all fallback */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Router>
      </div>
    </>
  );
}