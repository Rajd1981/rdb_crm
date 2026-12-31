import { API_BASE_URL } from "../../config/api";

export const DASHBOARD_ENDPOINT = "/get_dashboard_data.php";

function getAuthHeaders() {
  let token = null;
  try {
    token = localStorage.getItem("token");
  } catch {
    /* storage unavailable */
  }
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchDashboard(options = {}) {
  const signal = options instanceof AbortSignal ? options : options?.signal;
  const passedSessionId = options?.sessionId;

  let uid = "";
  try {
    const authUser = JSON.parse(localStorage.getItem("authUser") || "{}");
    uid = authUser.uid || "";
  } catch {}

  const params = new URLSearchParams();
  if (uid) params.append("uid", uid);
  if (passedSessionId) params.append("session_id", String(passedSessionId));

  const url = `${API_BASE_URL}${DASHBOARD_ENDPOINT}?${params.toString()}`;

  const res = await fetch(url, {
    signal,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...getAuthHeaders(),
      ...(passedSessionId ? { "X-Session-Id": String(passedSessionId) } : {}),
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error("Your session has expired. Please sign in again.");
  }
  if (!res.ok) {
    throw new Error(`Dashboard request failed (${res.status})`);
  }
  const json = await res.json();
  if (json.status !== "success") {
    throw new Error(json.message || "Failed to load dashboard data");
  }
  return json.data;
}