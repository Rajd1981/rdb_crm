import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Search,
  UserPlus,
  Edit,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Lock
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(dStr) {
  if (!dStr) return "—";
  const d = new Date(dStr);
  if (isNaN(d.getTime())) return dStr;
  return `${String(d.getDate()).padStart(2, "0")}-${MONTH_ABBR[d.getMonth()]}-${d.getFullYear()}`;
}

export default function MaintainScholarRegister({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Modals
  const [admitStudent, setAdmitStudent] = useState(null);
  const [editStudent, setEditStudent] = useState(null);

  // Admit Form
  const [admitForm, setAdmitForm] = useState({
    sr_no: "",
    pen_number: "",
    admission_date: "",
    admission_class_id: "",
    previous_school: "",
    previous_school_tc_no: "",
    previous_school_tc_date: "",
    character_remarks: "Good",
    remark: "",
  });

  // Edit Form
  const [editForm, setEditForm] = useState({
    scholar_id: null,
    sr_no: "",
    pen_number: "",
    admission_date: "",
    previous_school: "",
    previous_school_tc_no: "",
    previous_school_tc_date: "",
    character_remarks: "Good",
    remark: "",
  });

  // Load session students
  const loadData = async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/maintain_scholar_register.php?action=list&branch_id=${branchId}&session_id=${sessionId}&search=${encodeURIComponent(
          search
        )}&status=${statusFilter}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setStudents(data.data || []);
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load students." });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to connect to maintain scholar register service." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchId, sessionId, search, statusFilter]);

  // Handler: Mark student as Tuition / Coaching (Disappears from list)
  const handleMarkTuition = async (row) => {
    const ok = window.confirm(
      `Mark "${row.student_name}" as a Tuition / Coaching Student?\n\nTuition students are strictly excluded from the Scholar Register and will disappear from this page immediately.`
    );
    if (!ok) return;

    try {
      const formData = new FormData();
      formData.append("action", "mark_tuition");
      formData.append("session_record_id", row.session_record_id);
      formData.append("student_id", row.student_id);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);

      const res = await fetch(`${API_BASE_URL}/maintain_scholar_register.php`, {
        method: "POST",
        headers: { "X-Session-Id": String(sessionId) },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setStudents((prev) => prev.filter((s) => s.session_record_id !== row.session_record_id));
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to mark as tuition student." });
    }
  };

  // Open Admit Dialog (Auto-fetches and locks next unique SR number)
  const handleOpenAdmit = async (stu) => {
    setAdmitStudent(stu);
    try {
      const res = await fetch(
        `${API_BASE_URL}/maintain_scholar_register.php?action=next_sr&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      const nextSr = data.next_sr_no || "Sr-1001";

      setAdmitForm({
        sr_no: nextSr,
        pen_number: stu.pen_number || "",
        admission_date: stu.admission_date || "",
        admission_class_id: stu.class_id,
        previous_school: "",
        previous_school_tc_no: "",
        previous_school_tc_date: "",
        character_remarks: "Good",
        remark: "",
      });
    } catch {
      setAdmitForm({
        sr_no: "Sr-1001",
        pen_number: stu.pen_number || "",
        admission_date: stu.admission_date || "",
        admission_class_id: stu.class_id,
        previous_school: "",
        previous_school_tc_no: "",
        previous_school_tc_date: "",
        character_remarks: "Good",
        remark: "",
      });
    }
  };

  // Open Edit Dialog
  const handleOpenEdit = (stu) => {
    setEditStudent(stu);
    setEditForm({
      scholar_id: stu.scholar_id,
      sr_no: stu.sr_no,
      pen_number: stu.pen_number || "",
      admission_date: stu.admission_date || "",
      previous_school: stu.previous_school || "",
      previous_school_tc_no: stu.previous_school_tc_no || "",
      previous_school_tc_date: stu.previous_school_tc_date || "",
      character_remarks: stu.character_remarks || "Good",
      remark: stu.remark || "",
    });
  };

  // Submit Admit
  const handleAdmitSubmit = async (e) => {
    e.preventDefault();

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "admit");
      formData.append("student_id", admitStudent.student_id);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("pen_number", admitForm.pen_number);
      formData.append("admission_class_id", admitForm.admission_class_id);
      formData.append("previous_school", admitForm.previous_school);
      formData.append("previous_school_tc_no", admitForm.previous_school_tc_no);
      formData.append("previous_school_tc_date", admitForm.previous_school_tc_date);
      formData.append("character_remarks", admitForm.character_remarks);
      formData.append("remark", admitForm.remark);
      formData.append("created_by", authUser.name || "Admin");

      const res = await fetch(`${API_BASE_URL}/maintain_scholar_register.php`, {
        method: "POST",
        headers: { "X-Session-Id": String(sessionId) },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setAdmitStudent(null);
        loadData();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to admit student." });
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Edit
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "edit");
      formData.append("scholar_id", editForm.scholar_id);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("pen_number", editForm.pen_number);
      formData.append("previous_school", editForm.previous_school);
      formData.append("previous_school_tc_no", editForm.previous_school_tc_no);
      formData.append("previous_school_tc_date", editForm.previous_school_tc_date);
      formData.append("character_remarks", editForm.character_remarks);
      formData.append("remark", editForm.remark);

      const res = await fetch(`${API_BASE_URL}/maintain_scholar_register.php`, {
        method: "POST",
        headers: { "X-Session-Id": String(sessionId) },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setEditStudent(null);
        loadData();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to update scholar details." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen size={18} className="text-[#17264A]" />
            Maintain Scholar Register (सत्र छात्र पंजिका प्रबंधन)
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Working Session: <b className="text-slate-800">{activeSession?.session_name || "Active Session"}</b> • Tuition students are excluded
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="absolute left-3.5 top-2.5 text-slate-400" size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Student, SR, PEN..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Students</option>
            <option value="pending">Pending Admission</option>
            <option value="admitted">Admitted in Register</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[11px] font-bold text-[#17264A]">
                <th className="p-3">SR No.</th>
                <th className="p-3">Student Name</th>
                <th className="p-3">Father's Name</th>
                <th className="p-3">Class & Section</th>
                <th className="p-3">PEN Number</th>
                <th className="p-3">Admission Date</th>
                <th className="p-3">Previous School / TC</th>
                <th className="p-3">Register Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Loading session students...</span>
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    No matching non-tuition students found in this working session.
                  </td>
                </tr>
              ) : (
                students.map((r) => (
                  <tr key={r.session_record_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3 font-mono font-bold text-[#17264A]">
                      {r.sr_no ? (
                        <span className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5">
                          {r.sr_no}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Not Assigned</span>
                      )}
                    </td>
                    <td className="p-3">
                      <b className="text-slate-900 block uppercase">{r.student_name}</b>
                      <span className="text-[10px] text-slate-400 font-mono">UID: {r.uid}</span>
                    </td>
                    <td className="p-3 uppercase text-slate-700">{r.father_name || "—"}</td>
                    <td className="p-3">
                      <span className="font-semibold text-slate-800 block">{r.class_name}</span>
                      <span className="text-[10px] text-slate-400">
                        {r.section_name ? `Sec: ${r.section_name}` : ""} {r.roll_no ? `• Roll: ${r.roll_no}` : ""}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-700">{r.pen_number || "—"}</td>
                    <td className="p-3 font-mono text-slate-600">{formatDate(r.admission_date)}</td>
                    <td className="p-3">
                      <span className="truncate max-w-[140px] block text-slate-700">
                        {r.previous_school || "First Admission"}
                      </span>
                      {r.previous_school_tc_no && (
                        <span className="text-[10px] text-slate-400 font-mono block">
                          TC: {r.previous_school_tc_no}
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      {r.is_admitted ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                          Admitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {!r.is_admitted ? (
                        <div className="inline-flex items-center gap-3">
                          <label
                            className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 hover:text-rose-600 cursor-pointer select-none bg-slate-50 border border-slate-200 hover:border-rose-300 px-2 py-1 rounded-lg transition-colors"
                            title="Check if this is a tuition/coaching-only student to exclude permanently"
                          >
                            <input
                              type="checkbox"
                              onChange={() => handleMarkTuition(r)}
                              className="accent-rose-600 h-3.5 w-3.5 rounded cursor-pointer"
                            />
                            <span>Tuition Student</span>
                          </label>

                          <button
                            type="button"
                            onClick={() => handleOpenAdmit(r)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:bg-emerald-700 cursor-pointer"
                          >
                            <UserPlus size={13} />
                            <span>Admit</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(r)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit size={13} />
                          <span>Edit</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 1. Modal: Admit Student into Scholar Register             */}
      {/* ========================================================= */}
      {admitStudent &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <UserPlus size={16} className="text-emerald-600" />
                  Admit Student to Scholar Register ({admitStudent.student_name})
                </span>
                <button
                  type="button"
                  onClick={() => setAdmitStudent(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleAdmitSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* Auto SR No (Locked) & Govt PEN */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1 flex items-center gap-1">
                      <span>Scholar SR No. (Auto Generated)</span>
                      <Lock size={10} className="text-rose-600" />
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={admitForm.sr_no}
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 font-mono font-bold text-[#17264A] cursor-not-allowed outline-none"
                    />
                    <span className="text-[9.5px] text-slate-400 mt-0.5 block">
                      Assigned automatically by register sequence
                    </span>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Government PEN Number
                    </label>
                    <input
                      type="text"
                      value={admitForm.pen_number}
                      onChange={(e) => setAdmitForm({ ...admitForm, pen_number: e.target.value })}
                      placeholder="e.g. 2109508502"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono outline-none"
                    />
                  </div>
                </div>

                {/* Admission Date (Locked) & Class */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1 flex items-center gap-1">
                      <span>Admission Date</span>
                      <Lock size={10} className="text-rose-600" />
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={formatDate(admitForm.admission_date)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 font-mono font-bold text-slate-700 cursor-not-allowed"
                    />
                    <span className="text-[9.5px] text-slate-400 mt-0.5 block">
                      Inherited from students table (not editable)
                    </span>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Admission Class
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={admitStudent.class_name}
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 font-bold text-slate-700 cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* Previous Schooling */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3 bg-slate-50/50">
                  <span className="font-bold text-slate-800 text-[11px] block">
                    Previous School & Transfer Certificate (TC) Details
                  </span>
                  <div>
                    <label className="text-[10.5px] text-slate-600 block mb-0.5">Previous School Name</label>
                    <input
                      type="text"
                      value={admitForm.previous_school}
                      onChange={(e) => setAdmitForm({ ...admitForm, previous_school: e.target.value })}
                      placeholder="Leave blank if first admission"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10.5px] text-slate-600 block mb-0.5">Previous TC No.</label>
                      <input
                        type="text"
                        value={admitForm.previous_school_tc_no}
                        onChange={(e) => setAdmitForm({ ...admitForm, previous_school_tc_no: e.target.value })}
                        placeholder="TC/2025/..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10.5px] text-slate-600 block mb-0.5">Previous TC Date</label>
                      <input
                        type="date"
                        value={admitForm.previous_school_tc_date}
                        onChange={(e) => setAdmitForm({ ...admitForm, previous_school_tc_date: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 outline-none font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Character Conduct</label>
                    <input
                      type="text"
                      value={admitForm.character_remarks}
                      onChange={(e) => setAdmitForm({ ...admitForm, character_remarks: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">General Remark</label>
                    <input
                      type="text"
                      value={admitForm.remark}
                      onChange={(e) => setAdmitForm({ ...admitForm, remark: e.target.value })}
                      placeholder="Optional notes"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setAdmitStudent(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <Loader2 size={13} className="animate-spin" />}
                    <span>Confirm & Admit Student</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ========================================================= */}
      {/* 2. Modal: Edit Existing Scholar Register Details          */}
      {/* ========================================================= */}
      {editStudent &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <Edit size={16} className="text-[#17264A]" />
                  Edit Scholar Register Details ({editStudent.student_name} • {editStudent.sr_no})
                </span>
                <button
                  type="button"
                  onClick={() => setEditStudent(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* Read Only SR & Admission Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1 flex items-center gap-1">
                      <span>Scholar SR No.</span>
                      <Lock size={10} className="text-rose-600" />
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={editForm.sr_no}
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 font-mono font-bold text-[#17264A] cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1 flex items-center gap-1">
                      <span>Admission Date</span>
                      <Lock size={10} className="text-rose-600" />
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={formatDate(editForm.admission_date)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 font-mono font-bold text-slate-600 cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* PEN Number */}
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Government PEN Number
                  </label>
                  <input
                    type="text"
                    value={editForm.pen_number}
                    onChange={(e) => setEditForm({ ...editForm, pen_number: e.target.value })}
                    placeholder="Enter permanent education number"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono outline-none"
                  />
                </div>

                {/* Previous Schooling */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3 bg-slate-50/50">
                  <span className="font-bold text-slate-800 text-[11px] block">
                    Previous School & Transfer Certificate (TC) Details
                  </span>
                  <div>
                    <label className="text-[10.5px] text-slate-600 block mb-0.5">Previous School Name</label>
                    <input
                      type="text"
                      value={editForm.previous_school}
                      onChange={(e) => setEditForm({ ...editForm, previous_school: e.target.value })}
                      placeholder="School name"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10.5px] text-slate-600 block mb-0.5">Previous TC No.</label>
                      <input
                        type="text"
                        value={editForm.previous_school_tc_no}
                        onChange={(e) => setEditForm({ ...editForm, previous_school_tc_no: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10.5px] text-slate-600 block mb-0.5">Previous TC Date</label>
                      <input
                        type="date"
                        value={editForm.previous_school_tc_date}
                        onChange={(e) => setEditForm({ ...editForm, previous_school_tc_date: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 outline-none font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Character Conduct</label>
                    <input
                      type="text"
                      value={editForm.character_remarks}
                      onChange={(e) => setEditForm({ ...editForm, character_remarks: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">General Remark</label>
                    <input
                      type="text"
                      value={editForm.remark}
                      onChange={(e) => setEditForm({ ...editForm, remark: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditStudent(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-1.5 rounded-xl bg-[#17264A] px-5 py-2 font-bold text-white shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <Loader2 size={13} className="animate-spin" />}
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}