import React, { useState, useEffect, useMemo } from "react";
import {
  FileSpreadsheet,
  ChevronUp,
  ChevronDown,
  Trash2,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  SlidersHorizontal,
  Clock,
  Layers,
  PlusCircle,
  X
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ExamEntryPage({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Dropdowns data
  const [classes, setClasses] = useState([]);
  const [allStreams, setAllStreams] = useState([]);
  const [examNames, setExamNames] = useState([]);
  const [savedTimetables, setSavedTimetables] = useState([]);

  // Form selections
  const [selectedExamName, setSelectedExamName] = useState("");
  const [isCustomExam, setIsCustomExam] = useState(false);
  const [customExamName, setCustomExamName] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [description, setDescription] = useState("");

  // Quick Apply
  const [quickMax, setQuickMax] = useState("100");
  const [quickPass, setQuickPass] = useState("33");
  const [quickStartTime, setQuickStartTime] = useState("09:00");
  const [quickEndTime, setQuickEndTime] = useState("12:00");

  // Grid
  const [scheduleRows, setScheduleRows] = useState([]);
  const [isConfigured, setIsConfigured] = useState(false);

  // Status
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const streamMap = useMemo(() => {
    const map = {};
    allStreams.forEach((st) => {
      map[st.id] = st.stream_name;
    });
    return map;
  }, [allStreams]);

  const activeExamName = isCustomExam ? customExamName : selectedExamName;

  const fetchMetadata = async () => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/session_exam_entry.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setClasses(data.classes || []);
        setAllStreams(data.streams || []);
        setExamNames(data.exam_names || []);
        setSavedTimetables(data.timetables || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load metadata." });
    }
  };

  useEffect(() => {
    fetchMetadata();
  }, [branchId, sessionId]);

  // Load timetable when both Exam Name and Class are specified
  useEffect(() => {
    if (!selectedClassId) {
      setScheduleRows([]);
      setIsConfigured(false);
      return;
    }

    const loadTimetable = async () => {
      setLoadingSchedule(true);
      try {
        const res = await fetch(
          `${API_BASE_URL}/session_exam_entry.php?action=load_timetable&branch_id=${branchId}&session_id=${sessionId}&exam_name=${encodeURIComponent(
            activeExamName
          )}&class_id=${selectedClassId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setIsConfigured(data.is_configured);
          if (data.description) setDescription(data.description);
          setScheduleRows(
            (data.subjects || []).map((sub) => ({
              ...sub,
              stream_name: sub.stream_id ? streamMap[sub.stream_id] || "Stream" : "General",
            }))
          );
        }
      } catch {
        setFeedback({ type: "error", message: "Failed to load subjects." });
      } finally {
        setLoadingSchedule(false);
      }
    };

    loadTimetable();
  }, [activeExamName, selectedClassId, streamMap]);

  const moveRow = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= scheduleRows.length) return;

    setScheduleRows((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy;
    });
  };

  const handleRowChange = (index, field, value) => {
    setScheduleRows((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleToggleRow = (index) => {
    setScheduleRows((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], selected: !updated[index].selected };
      return updated;
    });
  };

  const handleApplyMarksToAll = () => {
    if (!quickMax || !quickPass) return;
    setScheduleRows((prev) =>
      prev.map((r) => ({ ...r, max_marks: quickMax, pass_marks: quickPass }))
    );
    setFeedback({ type: "success", message: "Marks applied to all rows!" });
  };

  const handleApplyTimingsToAll = () => {
    if (!quickStartTime || !quickEndTime) return;
    setScheduleRows((prev) =>
      prev.map((r) => ({ ...r, start_time: quickStartTime, end_time: quickEndTime }))
    );
    setFeedback({ type: "success", message: "Timings applied to all rows!" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeExamName.trim()) {
      setFeedback({ type: "error", message: "Please specify or choose an Exam Name." });
      return;
    }
    if (!selectedClassId) {
      setFeedback({ type: "error", message: "Please select a Class." });
      return;
    }

    const activeRows = scheduleRows.filter((r) => r.selected);
    if (activeRows.length === 0) {
      setFeedback({ type: "error", message: "Please select at least one subject." });
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(`${API_BASE_URL}/session_exam_entry.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Session-Id": sessionId },
        body: JSON.stringify({
          action: "save_timetable",
          exam_name: activeExamName.trim(),
          class_id: selectedClassId,
          description: description.trim(),
          schedules: activeRows,
          branch_id: branchId,
          session_id: sessionId,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setIsConfigured(true);
        if (isCustomExam) {
          setIsCustomExam(false);
          setSelectedExamName(customExamName.trim());
          setCustomExamName("");
        }
        fetchMetadata();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to save timetable." });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTimetable = async (examId) => {
    if (!window.confirm("Are you sure you want to delete this timetable?")) return;
    try {
      const res = await fetch(`${API_BASE_URL}/session_exam_entry.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Session-Id": sessionId },
        body: JSON.stringify({
          action: "delete_timetable",
          exam_id: examId,
          branch_id: branchId,
          session_id: sessionId,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setSavedTimetables((prev) => prev.filter((t) => t.exam_id !== examId));
        setScheduleRows([]);
        setSelectedClassId("");
        setFeedback({ type: "success", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete timetable." });
    }
  };

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 text-slate-800 font-sans">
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

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="flex flex-col space-y-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl text-white bg-[#151b28]">
                <FileSpreadsheet size={16} />
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Exam Timetable Setup
                </h2>
                <p className="text-[10px] text-slate-400">
                  Session: <b className="text-slate-700">{activeSession?.session_name || "Current"}</b>
                  {isConfigured && (
                    <span className="ml-2 font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      Timetable Configured
                    </span>
                  )}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !activeExamName || !selectedClassId || scheduleRows.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-40 transition-colors cursor-pointer"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{isConfigured ? "Update Timetable" : "Save Timetable"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Exam Name Dropdown / Input Switch */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">Exam Name *</label>
                <button
                  type="button"
                  onClick={() => setIsCustomExam(!isCustomExam)}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  {isCustomExam ? "← Pick Existing" : "+ New Exam Name"}
                </button>
              </div>

              {isCustomExam ? (
                <input
                  type="text"
                  required
                  placeholder="e.g. Half Yearly 2026"
                  value={customExamName}
                  onChange={(e) => setCustomExamName(e.target.value)}
                  className={inputClass}
                />
              ) : (
                <select
                  required
                  value={selectedExamName}
                  onChange={(e) => setSelectedExamName(e.target.value)}
                  className={inputClass}
                >
                  <option value="">-- Select Exam Name --</option>
                  {examNames.map((ename, i) => (
                    <option key={i} value={ename}>
                      {ename}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Class *</label>
              <select
                required
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className={inputClass}
              >
                <option value="">-- Choose Class --</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.class_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Description / Note</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional exam notice"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Quick Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
            <SlidersHorizontal size={14} className="text-indigo-600" />
            <span>Apply to All Subjects:</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-2 py-1 rounded-xl shadow-xs">
              <span className="text-slate-500 font-semibold text-[11px]">Max:</span>
              <input
                type="number"
                value={quickMax}
                onChange={(e) => setQuickMax(e.target.value)}
                className="w-14 font-mono font-bold text-slate-800 outline-none text-xs"
              />
              <span className="text-slate-500 font-semibold text-[11px]">Pass:</span>
              <input
                type="number"
                value={quickPass}
                onChange={(e) => setQuickPass(e.target.value)}
                className="w-14 font-mono font-bold text-emerald-700 outline-none text-xs"
              />
              <button
                type="button"
                onClick={handleApplyMarksToAll}
                className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Apply Marks
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-2 py-1 rounded-xl shadow-xs">
              <Clock size={13} className="text-slate-400" />
              <input
                type="time"
                value={quickStartTime}
                onChange={(e) => setQuickStartTime(e.target.value)}
                className="font-mono text-xs text-slate-800 outline-none"
              />
              <span className="text-slate-400">to</span>
              <input
                type="time"
                value={quickEndTime}
                onChange={(e) => setQuickEndTime(e.target.value)}
                className="font-mono text-xs text-slate-800 outline-none"
              />
              <button
                type="button"
                onClick={handleApplyTimingsToAll}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-900 cursor-pointer"
              >
                Apply Timings
              </button>
            </div>
          </div>
        </div>

        {/* Subjects Table */}
        <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 bg-slate-50/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Exam Subjects & Marks Matrix ({scheduleRows.filter((r) => r.selected).length} selected)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2 px-2.5 w-16 text-center">Order</th>
                  <th className="py-2 px-2.5 w-10 text-center">Inc</th>
                  <th className="py-2 px-3">Subject Name</th>
                  <th className="py-2 px-3 w-32">Scope / Stream</th>
                  <th className="py-2 px-3 w-28">Type</th>
                  <th className="py-2 px-3 w-36">Exam Date *</th>
                  <th className="py-2 px-3 w-32">Start Time *</th>
                  <th className="py-2 px-3 w-32">End Time *</th>
                  <th className="py-2 px-3 w-28">Max Marks *</th>
                  <th className="py-2 px-3 w-28">Pass Marks *</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {loadingSchedule ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#151b28]" />
                      <span>Loading class subjects...</span>
                    </td>
                  </tr>
                ) : !selectedClassId ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-400">
                      Choose an Exam Name and a Class above.
                    </td>
                  </tr>
                ) : scheduleRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-400">
                      No subjects found for this class.
                    </td>
                  </tr>
                ) : (
                  scheduleRows.map((row, index) => (
                    <tr
                      key={row.subject_id}
                      className={`transition-colors ${
                        row.selected ? "hover:bg-slate-50/70" : "bg-slate-50/40 opacity-40"
                      }`}
                    >
                      <td className="py-2 px-1 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveRow(index, -1)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronUp size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={index === scheduleRows.length - 1}
                            onClick={() => moveRow(index, 1)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronDown size={14} />
                          </button>
                        </div>
                      </td>

                      <td className="py-2 px-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={() => handleToggleRow(index)}
                          className="h-4 w-4 rounded text-slate-900 cursor-pointer"
                        />
                      </td>

                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-800">{row.subject_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{row.subject_code}</div>
                      </td>

                      <td className="py-2 px-3">
                        {row.stream_id ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700 border border-indigo-200">
                            <Layers size={11} />
                            <span>{row.stream_name}</span>
                          </span>
                        ) : (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                            General
                          </span>
                        )}
                      </td>

                      <td className="py-2 px-3">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                          {row.subject_type}
                        </span>
                      </td>

                      <td className="py-2 px-3">
                        <input
                          type="date"
                          disabled={!row.selected}
                          value={row.exam_date}
                          onChange={(e) => handleRowChange(index, "exam_date", e.target.value)}
                          className={tableInputClass}
                        />
                      </td>

                      <td className="py-2 px-3">
                        <input
                          type="time"
                          disabled={!row.selected}
                          value={row.start_time}
                          onChange={(e) => handleRowChange(index, "start_time", e.target.value)}
                          className={tableInputClass}
                        />
                      </td>

                      <td className="py-2 px-3">
                        <input
                          type="time"
                          disabled={!row.selected}
                          value={row.end_time}
                          onChange={(e) => handleRowChange(index, "end_time", e.target.value)}
                          className={tableInputClass}
                        />
                      </td>

                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          disabled={!row.selected}
                          value={row.max_marks}
                          onChange={(e) => handleRowChange(index, "max_marks", e.target.value)}
                          className={`${tableInputClass} font-mono font-bold text-slate-800`}
                        />
                      </td>

                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          disabled={!row.selected}
                          value={row.pass_marks}
                          onChange={(e) => handleRowChange(index, "pass_marks", e.target.value)}
                          className={`${tableInputClass} font-mono font-bold text-emerald-700`}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </form>

      {/* Saved Timetables Overview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
          Saved Timetables
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {savedTimetables.length === 0 ? (
            <p className="col-span-3 text-[11px] text-slate-400 italic">
              No timetables created yet.
            </p>
          ) : (
            savedTimetables.map((item) => (
              <div
                key={item.exam_id}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors"
              >
                <div
                  className="cursor-pointer flex-1"
                  onClick={() => {
                    setIsCustomExam(false);
                    setSelectedExamName(item.exam_name);
                    setSelectedClassId(String(item.class_id));
                  }}
                >
                  <h4 className="font-bold text-slate-800 text-xs">{item.exam_name}</h4>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-medium">
                    <span className="font-bold text-slate-700">{item.class_name}</span>
                    <span>• {item.total_subjects} Subjects</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteTimetable(item.exam_id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                  title="Delete Timetable"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";

const tableInputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-[#151b28]";