import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Plus,
  Trash2,
  Save,
  Layers,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function SessionSubjectEntry({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [classes, setClasses] = useState([]);
  const [allStreams, setAllStreams] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [rows, setRows] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // 1. Fetch metadata on load
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/session_subject_entry.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setClasses(data.classes || []);
          setAllStreams(data.streams || []);
          if (data.classes?.length > 0) {
            setSelectedClassId(String(data.classes[0].id));
          }
        }
      } catch {
        setFeedback({ type: "error", message: "Failed to load class & stream metadata." });
      }
    };
    fetchMetadata();
  }, [branchId, sessionId]);

  // 2. Fetch subjects whenever selected class changes
  useEffect(() => {
    if (!selectedClassId) {
      setRows([]);
      return;
    }

    const fetchClassSubjects = async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `${API_BASE_URL}/session_subject_entry.php?action=list_subjects&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClassId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setRows(data.data || []);
        }
      } catch {
        setFeedback({ type: "error", message: "Failed to fetch subjects for selected class." });
      } finally {
        setLoading(false);
      }
    };

    fetchClassSubjects();
  }, [selectedClassId, branchId, sessionId]);

  // Available streams for currently selected class
  const classStreams = allStreams.filter(
    (st) => String(st.class_id) === String(selectedClassId)
  );
  const hasStreams = classStreams.length > 0;

  // Add General Subject row
  const handleAddGeneralSubject = () => {
    setRows((prev) => [
      ...prev,
      {
        id: null,
        stream_id: null,
        subject_name: "",
        subject_code: "",
        subject_type: "Theory",
        is_optional: 0,
      },
    ]);
  };

  // Add Stream Subject row (defaults to the first stream)
  const handleAddStreamSubject = () => {
    setRows((prev) => [
      ...prev,
      {
        id: null,
        stream_id: classStreams[0]?.id || null,
        subject_name: "",
        subject_code: "",
        subject_type: "Theory",
        is_optional: 0,
      },
    ]);
  };

  const handleRowChange = (index, field, value) => {
    setRows((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleDeleteRow = async (index) => {
    const target = rows[index];
    if (!target.id) {
      setRows((prev) => prev.filter((_, i) => i !== index));
      return;
    }

    if (!window.confirm(`Delete "${target.subject_name || "this subject"}"?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/session_subject_entry.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "delete_subject",
          subject_id: target.id,
          branch_id: branchId,
          session_id: sessionId,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setRows((prev) => prev.filter((_, i) => i !== index));
        setFeedback({ type: "success", message: data.message });
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete subject." });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedClassId) return;

    for (let i = 0; i < rows.length; i++) {
      if (!rows[i].subject_name.trim()) {
        setFeedback({ type: "error", message: `Row #${i + 1} has an empty subject name.` });
        return;
      }
      if (hasStreams && rows[i].stream_id && !classStreams.some((s) => String(s.id) === String(rows[i].stream_id))) {
        setFeedback({ type: "error", message: `Row #${i + 1} has an invalid stream selected.` });
        return;
      }
    }

    try {
      setSaving(true);
      const res = await fetch(`${API_BASE_URL}/session_subject_entry.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "save_subjects",
          class_id: selectedClassId,
          subjects: rows,
          branch_id: branchId,
          session_id: sessionId,
        }),
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        // Refresh rows
        const refresh = await fetch(
          `${API_BASE_URL}/session_subject_entry.php?action=list_subjects&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClassId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const refreshData = await refresh.json();
        if (refreshData.status === "success") {
          setRows(refreshData.data || []);
        }
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to save subject list." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 text-slate-800 font-sans">
      {/* Alert Banner */}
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

      {/* Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#151b28] text-white">
            <BookOpen size={16} />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Session Subject Setup
            </h2>
            <p className="text-[10px] text-slate-400">
              Active Session: <b className="text-slate-700">{activeSession?.session_name || "Current"}</b>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Class Select */}
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-slate-600">Select Class:</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#151b28]"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          {/* Action 1: Standard Subject */}
          <button
            type="button"
            onClick={handleAddGeneralSubject}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
          >
            <Plus size={14} />
            <span>Add General Subject</span>
          </button>

          {/* Action 2: Stream Subject (Only displayed if class has streams) */}
          {hasStreams && (
            <button
              type="button"
              onClick={handleAddStreamSubject}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors shadow-sm cursor-pointer"
            >
              <Sparkles size={13} className="text-indigo-600" />
              <span>Add Stream Subject</span>
            </button>
          )}

          {/* Save All */}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Save Subjects</span>
          </button>
        </div>
      </div>

      {/* Grid Table */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3">Subject Name *</th>
                <th className="py-2.5 px-3 w-36">Code</th>
                <th className="py-2.5 px-3 w-48">Scope / Stream</th>
                {/* <th className="py-2.5 px-3 w-36">Exam Type</th>
                <th className="py-2.5 px-3 w-28 text-center">Optional</th> */}
                <th className="py-2.5 px-3 w-16 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#151b28]" />
                    <span>Loading class subjects...</span>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No subjects defined for this class in this session yet. Click an add button above.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => {
                  const isStreamBound = Boolean(row.stream_id);

                  return (
                    <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 text-center font-mono text-slate-400">
                        {index + 1}
                      </td>

                      {/* Subject Name */}
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          required
                          value={row.subject_name}
                          onChange={(e) => handleRowChange(index, "subject_name", e.target.value)}
                          placeholder="e.g. Mathematics, Physics..."
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs outline-none focus:border-[#151b28]"
                        />
                      </td>

                      {/* Subject Code */}
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={row.subject_code || ""}
                          onChange={(e) => handleRowChange(index, "subject_code", e.target.value)}
                          placeholder="e.g. MATH-01"
                          className="w-full font-mono rounded-lg border border-slate-200 px-2.5 py-1 text-xs outline-none focus:border-[#151b28]"
                        />
                      </td>

                      {/* Stream Binding Selection */}
                      <td className="py-2.5 px-3">
                        {isStreamBound ? (
                          <div className="flex items-center gap-1.5">
                            <Layers size={13} className="text-indigo-600 shrink-0" />
                            <select
                              value={row.stream_id || ""}
                              onChange={(e) =>
                                handleRowChange(
                                  index,
                                  "stream_id",
                                  e.target.value ? Number(e.target.value) : null
                                )
                              }
                              className="w-full rounded-lg border border-indigo-200 bg-indigo-50/50 px-2 py-1 text-xs font-semibold text-indigo-900 outline-none focus:border-indigo-500"
                            >
                              {classStreams.map((st) => (
                                <option key={st.id} value={st.id}>
                                  {st.stream_name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                            General (All Students)
                          </span>
                        )}
                      </td>

                      {/* Subject Type */}
                      {/* <td className="py-2.5 px-3">
                        <select
                          value={row.subject_type || "Theory"}
                          onChange={(e) => handleRowChange(index, "subject_type", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-[#151b28]"
                        >
                          <option value="Theory">Theory</option>
                          <option value="Practical">Practical</option>
                          <option value="Both">Theory + Practical</option>
                        </select>
                      </td> */}

                      {/* Optional Checkbox */}
                      {/* <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(row.is_optional)}
                          onChange={(e) =>
                            handleRowChange(index, "is_optional", e.target.checked ? 1 : 0)
                          }
                          className="h-4 w-4 rounded text-slate-900 focus:ring-0 cursor-pointer"
                        />
                      </td> */}

                      {/* Action */}
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(index)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                          title="Remove Row"
                        >
                          <Trash2 size={14} />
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
    </div>
  );
}