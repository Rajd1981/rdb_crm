import React, { useState, useEffect } from "react";
import {
  RotateCcw,
  Search,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Calendar,
  UserX,
  Clock,
  Coins
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function RecycleStudentEnquiry({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [deletedList, setDeletedList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'restore' | 'purge', row }

  const [permissions, setPermissions] = useState({
    can_restore: 0,
    can_delete: 0
  });

  const loadDeletedEnquiries = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/recycle_student_enquiry.php?branch_id=${branchId}&session_id=${sessionId}&user_id=${authUser.id || 0}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const result = await res.json();
      if (result.status === "success") {
        setDeletedList(result.data || []);
        if (result.permissions) setPermissions(result.permissions);
      } else {
        setFeedback({ type: "error", message: result.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to connect to Recycle Bin backend." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeletedEnquiries();
  }, [branchId, sessionId]);

  const handleExecuteAction = async () => {
    if (!confirmAction) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", confirmAction.type === "restore" ? "restore_enquiry" : "purge_enquiry");
      formData.append("enquiry_id", confirmAction.row.id);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);

      const res = await fetch(`${API_BASE_URL}/recycle_student_enquiry.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData
      });
      const result = await res.json();

      if (result.status === "success") {
        setFeedback({ type: "success", message: result.message });
        setConfirmAction(null);
        loadDeletedEnquiries();
        setTimeout(() => setFeedback({ type: "", message: "" }), 4000);
      } else {
        setFeedback({ type: "error", message: result.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Action execution failed." });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = deletedList.filter(
    (item) =>
      item.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      item.enquiry_no?.toLowerCase().includes(search.toLowerCase()) ||
      item.mobile_no?.includes(search)
  );

  return (
    <div className="flex h-full flex-col space-y-3 p-1">
      {/* Notification Banner */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.type === "error" ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Top Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deleted enquiry or student..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 py-1.5 text-xs text-slate-800 outline-none focus:border-slate-800"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>Deleted Records: {filtered.length}</span>
        </div>
      </div>

      {/* Recycle Bin Grid */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3">Enquiry No</th>
                <th className="py-2.5 px-3">Student & Parent</th>
                <th className="py-2.5 px-3">Class</th>
                <th className="py-2.5 px-3">Mobile</th>
                <th className="py-2.5 px-3">Deleted Date & User</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#f2a900]" />
                    <span>Loading Recycle Bin...</span>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Recycle Bin is empty. No deleted student enquiries found.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 line-through opacity-70">
                      {row.enquiry_no}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-800">{row.student_name}</div>
                      <div className="text-[10.5px] text-slate-400">Parent: {row.father_name || "N/A"}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {row.class_name}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {row.mobile_no}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                      <div>{row.deleted_at || "Recently"}</div>
                      <div className="text-[10px] text-slate-400">By {row.deleted_by || "Admin"}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {/* Restore Button (Guarded by can_restore) */}
                        {Boolean(permissions.can_restore) && (
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: "restore", row })}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 shadow-sm transition-colors cursor-pointer"
                            title="Restore back to Active Enquiries"
                          >
                            <RotateCcw size={11} />
                            <span>Restore</span>
                          </button>
                        )}

                        {/* Permanent Delete Button (Guarded by can_delete) */}
                        {Boolean(permissions.can_delete) && (
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: "purge", row })}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                            title="Purge Permanently"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl text-center space-y-3.5">
            <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${confirmAction.type === "restore" ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-600"}`}>
              {confirmAction.type === "restore" ? <RotateCcw size={22} /> : <Trash2 size={22} />}
            </div>

            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {confirmAction.type === "restore" ? "Restore Student Enquiry?" : "Permanently Delete?"}
              </h4>
              <p className="text-xs text-slate-500">
                {confirmAction.type === "restore"
                  ? `Bring enquiry ${confirmAction.row.enquiry_no} (${confirmAction.row.student_name}) back to the active enquiries register?`
                  : `Are you sure? This will erase ${confirmAction.row.enquiry_no} completely from the session database.`}
              </p>
            </div>

            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteAction}
                disabled={submitting}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold text-white shadow-sm disabled:opacity-50 ${
                  confirmAction.type === "restore" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {submitting && <Loader2 size={13} className="animate-spin" />}
                <span>{confirmAction.type === "restore" ? "Yes, Restore" : "Yes, Purge"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}