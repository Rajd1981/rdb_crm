import React, { useState, useEffect } from "react";
import {
  GraduationCap,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Sparkles,
  BookOpen,
  Calendar,
  X
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function StudentPromotion({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [sessions, setSessions] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  // Filter & Selection Controls
  const [fromSessionId, setFromSessionId] = useState(activeSession?.id || "");
  const [toSessionId, setToSessionId] = useState("");
  const [classId, setClassId] = useState("");
  const [promotedToClassId, setPromotedToClassId] = useState("");
  
  // Renewal Date can be empty (NULL in DB)
  const [renewalDate, setRenewalDate] = useState("");

  // Students Table State
  const [students, setStudents] = useState([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // 1. Load Initial Metadata (Sessions & Classes)
  useEffect(() => {
    fetch(`${API_BASE_URL}/student_promotion.php?action=metadata&branch_id=${branchId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "success") {
          setSessions(data.sessions || []);
          setClasses(data.classes || []);

          if (!fromSessionId && data.sessions.length > 0) {
            setFromSessionId(data.sessions[0].id);
          }
          if (data.sessions.length > 1) {
            setToSessionId(data.sessions[1].id);
          }
        }
      })
      .catch(() => {
        setFeedback({ type: "error", message: "Failed to load session and class metadata." });
      })
      .finally(() => setLoadingMeta(false));
  }, [branchId]);

  // Auto-suggest next class when current class changes
  const handleClassChange = (selectedCid) => {
    setClassId(selectedCid);
    const currentIndex = classes.findIndex((c) => String(c.id) === String(selectedCid));
    if (currentIndex !== -1 && currentIndex + 1 < classes.length) {
      setPromotedToClassId(classes[currentIndex + 1].id);
    } else {
      setPromotedToClassId(selectedCid);
    }
  };

  // 2. Fetch Candidates (Excludes already promoted students for target session)
  const loadCandidates = async () => {
    if (!fromSessionId || !toSessionId || !classId) return;

    try {
      setLoadingCandidates(true);
      setFeedback({ type: "", message: "" });
      const res = await fetch(
        `${API_BASE_URL}/student_promotion.php?action=candidates&branch_id=${branchId}&from_session_id=${fromSessionId}&to_session_id=${toSessionId}&class_id=${classId}`
      );
      const data = await res.json();

      if (data.status === "success") {
        setStudents(data.data || []);
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load students." });
      }
    } catch {
      setFeedback({ type: "error", message: "Error connecting to candidate search API." });
    } finally {
      setLoadingCandidates(false);
    }
  };

  useEffect(() => {
    if (fromSessionId && toSessionId && classId) {
      loadCandidates();
    }
  }, [fromSessionId, toSessionId, classId]);

  // Bulk Actions
  const handleSelectAll = (check) => {
    setStudents((prev) => prev.map((s) => ({ ...s, selected: check })));
  };

  const handleSelectOnlyRegular = () => {
    setStudents((prev) =>
      prev.map((s) => ({ ...s, selected: !s.is_tuition }))
    );
  };

  const handleSetAllStatus = (newStatus) => {
    setStudents((prev) => prev.map((s) => ({ ...s, result_status: newStatus })));
  };

  // Individual Toggle (Passed <-> Failed)
  const toggleStudentStatus = (index) => {
    setStudents((prev) => {
      const updated = [...prev];
      updated[index].result_status =
        updated[index].result_status === "Passed" ? "Failed" : "Passed";
      return updated;
    });
  };

  const toggleStudentSelect = (index) => {
    setStudents((prev) => {
      const updated = [...prev];
      updated[index].selected = !updated[index].selected;
      return updated;
    });
  };

  // 3. Submit Promotion
  const handlePromoteSubmit = async () => {
    if (!toSessionId) {
      alert("Please select the Target Session to promote students into.");
      return;
    }
    if (!promotedToClassId) {
      alert("Please choose the Promoted Class.");
      return;
    }

    const selectedStudents = students.filter((s) => s.selected);
    if (selectedStudents.length === 0) {
      alert("Please select at least one student to promote.");
      return;
    }

    const passedCount = selectedStudents.filter((s) => s.result_status === "Passed").length;
    const failedCount = selectedStudents.filter((s) => s.result_status === "Failed").length;
    const tuitionPromotingCount = selectedStudents.filter((s) => s.is_tuition).length;

    const confirmMsg = `Confirm Promotion to Session?\n\n• Total Selected: ${selectedStudents.length}\n• Passed (Promoted to next class): ${passedCount}\n• Failed (Retained in same class): ${failedCount}\n• Tuition Students Included: ${tuitionPromotingCount}\n• Renewal Date: ${renewalDate || "NULL (No date recorded)"}`;
    if (!window.confirm(confirmMsg)) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/student_promotion.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_id: branchId,
          from_session_id: fromSessionId,
          to_session_id: toSessionId,
          class_id: classId,
          promoted_to_class_id: promotedToClassId,
          renewal_date: renewalDate.trim() || null,
          audited_by: authUser.name || "Admin",
          students: selectedStudents,
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadCandidates(); // Automatically removes promoted students from the view
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Promotion submission failed." });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCount = students.filter((s) => s.selected).length;
  const passedCount = students.filter((s) => s.selected && s.result_status === "Passed").length;
  const failedCount = students.filter((s) => s.selected && s.result_status === "Failed").length;
  const tuitionCount = students.filter((s) => s.is_tuition).length;

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans">
      {/* Top Banner Alert */}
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

      {/* Control Configuration Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap size={18} className="text-[#17264A]" />
              Annual Academic Session Progression & Promotion Ledger
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Promoted students are automatically excluded from this candidate list • Renewal date can be empty (NULL)
            </p>
          </div>

          
        </div>

        {/* Session and Class Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          {/* From Session */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              From Source Session *
            </label>
            <select
              value={fromSessionId}
              onChange={(e) => setFromSessionId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800 outline-none focus:border-[#17264A]"
            >
              <option value="">-- Choose From Session --</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.session_name} {s.is_current ? "(Current Active)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Current Enrolled Class */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Current Enrolled Class *
            </label>
            <select
              value={classId}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800 outline-none focus:border-[#17264A]"
            >
              <option value="">-- Select Class --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          {/* To Session */}
          <div>
            <label className="block text-[11px] font-bold text-indigo-900 mb-1 flex items-center gap-1">
              <span>To Target Session *</span>
              <ArrowRight size={11} />
            </label>
            <select
              value={toSessionId}
              onChange={(e) => setToSessionId(e.target.value)}
              className="w-full rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2 font-semibold text-indigo-950 outline-none focus:border-indigo-600"
            >
              <option value="">-- Choose Next Session --</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.session_name}
                </option>
              ))}
            </select>
          </div>

          {/* Promoted Class */}
          <div>
            <label className="block text-[11px] font-bold text-indigo-900 mb-1 flex items-center gap-1">
              <span>Promote to Class *</span>
              <Sparkles size={11} className="text-amber-500" />
            </label>
            <select
              value={promotedToClassId}
              onChange={(e) => setPromotedToClassId(e.target.value)}
              className="w-full rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2 font-semibold text-indigo-950 outline-none focus:border-indigo-600"
            >
              <option value="">-- Select Promoted Class --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Operation Toolbar */}
      {students.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm text-xs">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSelectAll(true)}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => handleSelectAll(false)}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Deselect All
            </button>

            {tuitionCount > 0 && (
              <button
                type="button"
                onClick={handleSelectOnlyRegular}
                className="rounded-lg border border-indigo-200 bg-indigo-50/60 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
                title="Select only regular students, uncheck all tuition students"
              >
                Only Regular Students
              </button>
            )}

            <span className="text-slate-300">|</span>

            <button
              type="button"
              onClick={() => handleSetAllStatus("Passed")}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer"
            >
              <CheckCircle2 size={12} /> Set All PASSED
            </button>
            <button
              type="button"
              onClick={() => handleSetAllStatus("Failed")}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 text-[11px] font-bold hover:bg-rose-100 cursor-pointer"
            >
              <XCircle size={12} /> Set All FAILED
            </button>
          </div>

          <div className="flex items-center gap-4 text-[11px]">
            <span className="text-slate-500">
              Selected: <b className="text-slate-900">{selectedCount}</b> / {students.length}
            </span>
            <span className="text-emerald-700 font-semibold">
              Passed: <b>{passedCount}</b>
            </span>
            <span className="text-rose-700 font-semibold">
              Failed: <b>{failedCount}</b>
            </span>
            {tuitionCount > 0 && (
              <span className="text-amber-700 font-semibold">
                Tuition Students: <b>{tuitionCount}</b>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Promotion Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[11px] font-bold text-[#17264A]">
                <th className="p-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={students.length > 0 && students.every((s) => s.selected)}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="accent-[#17264A] h-3.5 w-3.5 rounded cursor-pointer"
                  />
                </th>
                <th className="p-3">SR No.</th>
                <th className="p-3">Roll No.</th>
                <th className="p-3">Student Name</th>
                <th className="p-3">Father's Name</th>
                <th className="p-3">Student Type</th>
                <th className="p-3 text-center">Result Status</th>
                <th className="p-3">Destination Class</th>
                <th className="p-3 text-center">Quick Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loadingCandidates ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Loading pending promotion candidates...</span>
                  </td>
                </tr>
              ) : !classId ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    Please select the current enrolled class to inspect promotion candidates.
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    No pending students found (all students in this class have already been promoted into Session #{toSessionId}).
                  </td>
                </tr>
              ) : (
                students.map((r, idx) => {
                  const isPassed = r.result_status === "Passed";
                  const targetClassObj = classes.find(
                    (c) =>
                      String(c.id) ===
                      String(isPassed ? promotedToClassId : r.current_class_id)
                  );

                  return (
                    <tr
                      key={r.student_id}
                      className={`transition-colors ${
                        r.selected ? "hover:bg-slate-50" : "opacity-45 bg-slate-50/50"
                      }`}
                    >
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={r.selected}
                          onChange={() => toggleStudentSelect(idx)}
                          className="accent-[#17264A] h-3.5 w-3.5 rounded cursor-pointer"
                        />
                      </td>
                      <td className="p-3 font-mono font-bold text-[#17264A]">
                        {r.sr_no ? (
                          <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5">
                            {r.sr_no}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic font-normal text-[10.5px]">NULL (No SR)</span>
                        )}
                      </td>
                      <td className="p-3 font-mono text-slate-600">{r.roll_no}</td>
                      <td className="p-3">
                        <b className="text-slate-900 block uppercase">{r.name}</b>
                        <span className="text-[10px] text-slate-400 font-mono">UID: {r.uid}</span>
                      </td>
                      <td className="p-3 uppercase text-slate-700">{r.father_name || "—"}</td>
                      <td className="p-3">
                        {r.is_tuition ? (
                          <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 text-[10px] font-bold">
                            Tuition / Coaching
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold">
                            Regular Scholar
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                            isPassed
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {isPassed ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                          {r.result_status.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3 font-semibold text-slate-800">
                        {targetClassObj?.class_name || `Class ${promotedToClassId}`}
                        {!isPassed && (
                          <span className="text-[10px] text-rose-600 block font-normal">
                            (Retained in same class)
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleStudentStatus(idx)}
                          className={`rounded-lg px-2.5 py-1 text-[10.5px] font-bold border cursor-pointer transition-colors ${
                            isPassed
                              ? "border-rose-200 text-rose-600 hover:bg-rose-50"
                              : "border-emerald-200 text-emerald-600 hover:bg-emerald-50"
                          }`}
                        >
                          Make {isPassed ? "FAILED" : "PASSED"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Execution Submit Action */}
      {students.length > 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">
            Promoting <b className="text-slate-900">{selectedCount}</b> student(s) from{" "}
            <b>Session #{fromSessionId}</b> into <b>Session #{toSessionId}</b>.{" "}
            Renewal Date:{" "}
            <b className="font-mono text-slate-800">
              {renewalDate || "NULL (No date recorded)"}
            </b>
          </div>

          <button
            type="button"
            onClick={handlePromoteSubmit}
            disabled={submitting || selectedCount === 0}
            className="flex items-center gap-2 rounded-xl bg-[#17264A] px-7 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            <GraduationCap size={15} />
            <span>Confirm & Execute Student Promotions</span>
          </button>
        </div>
      )}
    </div>
  );
}