import React from "react";
import { Navigate, useLocation } from "react-router-dom";

// Helper to check if a valid session exists
export const getAuthUser = () => {
  try {
    const user = localStorage.getItem("authUser");
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
};

// Protects private screens (Dashboard): kicks unauthenticated users to /auth
export function ProtectedRoute({ children }) {
  const user = getAuthUser();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return children;
}

// Protects auth screens (Login): prevents already-logged-in users from seeing login again
export function PublicRoute({ children }) {
  const user = getAuthUser();

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}