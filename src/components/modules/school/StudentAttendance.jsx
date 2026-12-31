import React, { useState, useEffect } from "react";
import {
  CalendarCheck,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  Users,
  X,
  CreditCard,
  UserCheck,
  UserX,
  Coffee,
  Clock
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function StudentAttendance({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Dropdown states
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  // Roster state
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isAlreadyMarked, setIsAlreadyMarked] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [searchTerm, setSearchTerm] = useState("");

  // 1. Load Classes & Sections Metadata
  useEffect(() => {
    fetch(
      `${API_BASE_URL}/student_attendance.php?action=get_metadata&branch_id=${branchId}&session_id=${sessionId}`,
      { headers: { "X-Session-Id": String(sessionId) } }
    )
      .then((r) => r.json())
      .then((d) => {
        if (d.status === "success") {
          setClasses(d.classes || []);
          setSections(d.sections || []);
          if (d.classes?.length > 0 && !selectedClass) {
            setSelectedClass(d.classes[0].id);
          }
        }
      })
      .catch(() => {});
  }, [branchId, sessionId]);

  // 2. Load Class Roster with Automatic Card-Punch Recognition
  const loadRoster = async () => {
    if (!selectedClass) return;
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });

      const res = await fetch(
        `${API_BASE_URL}/student_attendance.php?action=get_class_roster&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClass}&section_id=${selectedSection}&date=${attendanceDate}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();

      if (data.status === "success") {
        setStudents(data.data || []);
        setIsAlreadyMarked(Boolean(data.is_already_marked));
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load class roster." });
        setStudents([]);
      }
    } catch {
      setFeedback({ type: "error", message: "Error contacting attendance service." });
      setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoster();
  }, [selectedClass, selectedSection, attendanceDate]);

  // Status Change Handler
  const handleStatusChange = (studentId, nextStatus) => {
    setStudents((prev) =>
      prev.map((s) => (s.student_id === studentId ? { ...s, status: nextStatus } : s))
    );
  };

  // Remarks Change Handler
  const handleRemarksChange = (studentId, text) => {
    setStudents((prev) =>
      prev.map((s) => (s.student_id === studentId ? { ...s, remarks: text } : s))
    );
  };

  // Bulk Status Mark
  const handleMarkAll = (status) => {
    setStudents((prev) => prev.map((s) => ({ ...s, status })));
  };

  // Save Attendance Register
  const handleSaveAttendance = async (e) => {
    e.preventDefault();
    if (students.length === 0) return;

    try {
      setSaving(true);
      setFeedback({ type: "", message: "" });

      const res = await fetch(`${API_BASE_URL}/student_attendance.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "save_attendance",
          branch_id: branchId,
          session_id: sessionId,
          attendance_date: attendanceDate,
          recorded_by: authUser.name || "Class Teacher",
          records: students.map((s) => ({
            student_id: s.student_id,
            class_id: s.class_id,
            section_id: s.section_id,
            status: s.status,
            remarks: s.remarks
          }))
        })
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setIsAlreadyMarked(true);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to submit attendance." });
    } finally {
      setSaving(false);
    }
  };

  const filteredSections = sections.filter(
    (s) => !selectedClass || String(s.class_id) === String(selectedClass)
  );

  const displayedStudents = students.filter(
    (s) =>
      s.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.roll_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.reg_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.uid?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const countPresent = students.filter((s) => s.status === "Present").length;
  const countAbsent = students.filter((s) => s.status === "Absent").length;
  const countLeave = students.filter((s) => s.status === "Leave").length;
  const countHalfDay = students.filter((s) => s.status === "HalfDay").length;
  const countPunched = students.filter((s) => s.has_punched).length;

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs max-w-6xl mx-auto">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span className="font-semibold">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <CalendarCheck size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Class Attendance Register — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Punched cards automatically show as Present; unpunched students default to Absent
            </p>
          </div>
        </div>

        {isAlreadyMarked && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={12} className="text-emerald-600" />
            <span>Saved in Register</span>
          </span>
        )}
      </div>

      {/* Filter Desk */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Select Class *</label>
          <select
            value={selectedClass}
            onChange={(e) => {
              setSelectedClass(e.target.value);
              setSelectedSection("");
            }}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-xs text-[#17264A] outline-none"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.class_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Select Section</label>
          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-xs outline-none"
          >
            <option value="">All Sections</option>
            {filteredSections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.section_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Date *</label>
          <input
            type="date"
            value={attendanceDate}
            onChange={(e) => setAttendanceDate(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono text-xs font-bold outline-none"
          />
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Quick Search</label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Name, Roll No, or UID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-2.5 py-2 text-xs outline-none"
            />
          </div>
        </div>
      </div>

      {students.length > 0 && (
        <div className="space-y-3">
          {/* Summary and Bulk Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                Total: {students.length}
              </span>
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                Present: {countPresent}
              </span>
              <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800 border border-rose-200">
                Absent: {countAbsent}
              </span>
              {countLeave > 0 && (
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 border border-amber-200">
                  Leave: {countLeave}
                </span>
              )}
              {countHalfDay > 0 && (
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-800 border border-indigo-200">
                  Half Day: {countHalfDay}
                </span>
              )}
              <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800 border border-teal-200">
                Card Punched: {countPunched}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Override All:</span>
              <button
                type="button"
                onClick={() => handleMarkAll("Present")}
                className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200 cursor-pointer"
              >
                All Present
              </button>
              <button
                type="button"
                onClick={() => handleMarkAll("Absent")}
                className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-bold hover:bg-rose-200 cursor-pointer"
              >
                All Absent
              </button>
            </div>
          </div>

          {/* Roster Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[10.5px] font-bold text-[#17264A]">
                    <th className="p-3 text-center w-12">Roll</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Father's Name</th>
                    <th className="p-3">Reg No / UID</th>
                    <th className="p-3 text-center w-64">Attendance Status</th>
                    <th className="p-3">Remarks / Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {displayedStudents.map((row) => (
                    <tr key={row.student_id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 text-center font-mono font-bold text-slate-800">
                        {row.roll_no}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <b className="font-bold text-slate-900 uppercase">{row.name}</b>
                          {row.has_punched && (
                            <span
                              title={`Punched at ${row.punch_time}`}
                              className="inline-flex items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 text-[9.5px] font-bold text-teal-800 border border-teal-200"
                            >
                              <CreditCard size={10} />
                              <span>Card {row.punch_time?.substring(0, 5)}</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 uppercase text-slate-600">
                        {row.father_name}
                      </td>
                      <td className="p-3 font-mono text-slate-500">
                        {row.reg_no} <small className="text-slate-400">({row.uid})</small>
                      </td>
                      <td className="p-3 text-center">
                        <div className="inline-flex rounded-xl p-0.5 border border-slate-200 bg-slate-100 gap-1">
                          {[
                            { key: "Present", label: "P", color: "bg-emerald-600 text-white" },
                            { key: "Absent", label: "A", color: "bg-rose-600 text-white" },
                            { key: "Leave", label: "L", color: "bg-amber-600 text-white" },
                            { key: "HalfDay", label: "HD", color: "bg-indigo-600 text-white" }
                          ].map((btn) => {
                            const isSelected = row.status === btn.key;
                            return (
                              <button
                                key={btn.key}
                                type="button"
                                onClick={() => handleStatusChange(row.student_id, btn.key)}
                                className={`px-2.5 py-1 text-[10px] font-bold rounded-lg cursor-pointer transition-colors ${
                                  isSelected
                                    ? `${btn.color} shadow-xs`
                                    : "text-slate-600 hover:bg-slate-200"
                                }`}
                              >
                                {btn.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={row.remarks || ""}
                          onChange={(e) => handleRemarksChange(row.student_id, e.target.value)}
                          placeholder="e.g. Card check-in, Sick..."
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs outline-none focus:bg-white"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Submit Action */}
          <div className="flex justify-end p-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAttendance}
              className="flex items-center gap-2 rounded-xl bg-[#17264A] text-white px-6 py-2.5 text-xs font-bold shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer transition-all"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>Save &amp; Lock Attendance ({students.length} Students)</span>
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="p-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
          <span>Synchronizing student punch records and class roster...</span>
        </div>
      )}

      {!loading && students.length === 0 && selectedClass && (
        <div className="p-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <Users size={32} className="mx-auto text-slate-300 mb-2" />
          <b className="text-xs text-slate-700 block">No Enrolled Students Found</b>
          <p className="text-[11px] text-slate-400 mt-0.5">
            There are no active enrolled students in this class for the selected session.
          </p>
        </div>
      )}
    </div>
  );
}