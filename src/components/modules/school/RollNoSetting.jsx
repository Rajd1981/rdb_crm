import React, { useState, useEffect } from "react";
import {
  Hash,
  Search,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function RollNoSetting({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");

  const [students, setStudents] = useState([]);
  const [initialStudents, setInitialStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [search, setSearch] = useState("");
  const [generateMenuOpen, setGenerateMenuOpen] = useState(false);

  // Load classes and sections
  useEffect(() => {
    const loadMeta = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/roll_no_setting.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setClasses(data.classes || []);
          setSections(data.sections || []);
          if (data.classes.length > 0) {
            setSelectedClass(data.classes[0].id);
          }
        }
      } catch (err) {
        setFeedback({ type: "error", message: "Failed to load class metadata." });
      }
    };
    loadMeta();
  }, [branchId, sessionId]);

  // Load students on class/section change
  const loadStudents = async () => {
    if (!selectedClass) return;
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });
      const res = await fetch(
        `${API_BASE_URL}/roll_no_setting.php?action=list&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClass}&section_id=${selectedSection}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setStudents(data.data || []);
        setInitialStudents(JSON.parse(JSON.stringify(data.data || [])));
      } else {
        setFeedback({ type: "error", message: data.message || "Error fetching records." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error loading student list." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [selectedClass, selectedSection]);

  const handleRollChange = (recordId, value) => {
    setStudents((prev) =>
      prev.map((item) =>
        item.record_id === recordId ? { ...item, roll_no: value } : item
      )
    );
  };

  // Central Generator Dispatcher
  const handleGenerate = (criteria) => {
    setGenerateMenuOpen(false);
    let sorted = [...students];

    if (criteria === "alpha") {
      sorted.sort((a, b) =>
        (a.student_name || "").localeCompare(b.student_name || "")
      );
    } else if (criteria === "sr_no") {
      sorted.sort((a, b) => {
        const valA = parseInt(a.sr_no_manual || 0, 10);
        const valB = parseInt(b.sr_no_manual || 0, 10);
        return (isNaN(valA) ? 0 : valA) - (isNaN(valB) ? 0 : valB);
      });
    } else if (criteria === "adm_no") {
      sorted.sort((a, b) => {
        const valA = parseInt(a.admission_no || 0, 10);
        const valB = parseInt(b.admission_no || 0, 10);
        return (isNaN(valA) ? 0 : valA) - (isNaN(valB) ? 0 : valB);
      });
    } else if (criteria === "reg_no") {
      sorted.sort((a, b) => {
        const valA = parseInt(a.reg_no || 0, 10);
        const valB = parseInt(b.reg_no || 0, 10);
        return (isNaN(valA) ? 0 : valA) - (isNaN(valB) ? 0 : valB);
      });
    }

    const updated = sorted.map((item, index) => ({
      ...item,
      roll_no: index + 1,
    }));

    setStudents(updated);
    setFeedback({
      type: "success",
      message: `Assigned sequential roll numbers (1 to ${updated.length}) ordered by ${
        criteria === "alpha"
          ? "Alphabetical Name"
          : criteria === "sr_no"
          ? "Sr No (Manual)"
          : criteria === "adm_no"
          ? "Admission No"
          : "Registration No"
      }. Click 'Save Changes' to persist.`,
    });
  };

  const handleReset = () => {
    setStudents(JSON.parse(JSON.stringify(initialStudents)));
    setFeedback({ type: "", message: "" });
  };

  const handleSave = async () => {
    const assignedRolls = students
      .map((s) => (s.roll_no !== "" && s.roll_no !== null ? parseInt(s.roll_no, 10) : null))
      .filter((r) => r !== null);

    const duplicates = assignedRolls.filter(
      (item, index) => assignedRolls.indexOf(item) !== index
    );

    if (duplicates.length > 0) {
      setFeedback({
        type: "error",
        message: `Duplicate Roll Number(s) detected: ${[...new Set(duplicates)].join(", ")}. Each student requires a unique roll number.`,
      });
      return;
    }

    try {
      setSaving(true);
      const updates = students.map((s) => ({
        record_id: s.record_id,
        roll_no: s.roll_no === "" ? null : s.roll_no,
      }));

      const res = await fetch(`${API_BASE_URL}/roll_no_setting.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "save_batch_roll_no",
          branch_id: branchId,
          session_id: sessionId,
          roll_updates: updates,
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setInitialStudents(JSON.parse(JSON.stringify(students)));
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to save roll numbers." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network failure while saving roll numbers." });
    } finally {
      setSaving(false);
    }
  };

  const filteredSections = sections.filter(
    (sec) => !selectedClass || sec.class_id == selectedClass
  );

  // Search filter across student name, reg_no, uid, sr_no_manual, and admission_no
  const displayedStudents = students.filter((s) => {
    const q = search.toLowerCase();
    return (
      s.student_name?.toLowerCase().includes(q) ||
      s.reg_no?.toLowerCase().includes(q) ||
      s.uid?.toLowerCase().includes(q) ||
      s.sr_no_manual?.toLowerCase().includes(q) ||
      s.admission_no?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex h-full flex-col space-y-3 p-1 text-slate-800">
      {/* Feedback Alert */}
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

      {/* Filter & Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {/* Class Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Class:</span>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedSection("");
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#151b28]"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          {/* Section Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Section:</span>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#151b28]"
            >
              <option value="">All Sections</option>
              {filteredSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.section_name}
                </option>
              ))}
            </select>
          </div>

          {/* Live Search (Name, Reg, Sr No, Adm No) */}
          <div className="relative ml-2 w-56">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Name, Sr No, Adm No..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-7 pr-2.5 py-1 text-xs outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 relative">
          {/* Generate Roll No Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setGenerateMenuOpen(!generateMenuOpen)}
              disabled={students.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer shadow-sm transition-colors"
              title="Generate Roll Numbers Automatically"
            >
              <Sparkles size={13} />
              <span>Generate Roll No</span>
              <ChevronDown size={12} className={generateMenuOpen ? "rotate-180" : ""} />
            </button>

            {generateMenuOpen && (
              <div className="absolute right-0 top-9 z-30 w-52 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl animate-in fade-in duration-150">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Generate Sequence By
                </div>
                <button
                  type="button"
                  onClick={() => handleGenerate("sr_no")}
                  className="flex w-full items-center px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  By Sr No
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerate("adm_no")}
                  className="flex w-full items-center px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  By Admission No
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerate("reg_no")}
                  className="flex w-full items-center px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  By Registration No
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerate("alpha")}
                  className="flex w-full items-center px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Alphabetical Order (A-Z)
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={students.length === 0}
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            title="Reset to database state"
          >
            <RotateCcw size={13} />
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || students.length === 0}
            className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 shadow-sm cursor-pointer transition-colors"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      {/* Main Student List Table */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3 w-28">Roll No</th>
                <th className="py-2.5 px-3 w-24">Sr No</th>
                <th className="py-2.5 px-3 w-24">Adm No</th>
                <th className="py-2.5 px-4">Student Name</th>
                <th className="py-2.5 px-4">Father Name</th>
                <th className="py-2.5 px-3">Reg No</th>
                <th className="py-2.5 px-3">Generated UID</th>
                <th className="py-2.5 px-3">Gender</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#f2a900]" />
                    <span>Loading class student records...</span>
                  </td>
                </tr>
              ) : displayedStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No students found matching the selected filters.
                  </td>
                </tr>
              ) : (
                displayedStudents.map((row, idx) => (
                  <tr key={row.record_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2 px-3 text-center font-mono text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3">
                      <div className="relative flex items-center w-24">
                        <Hash size={12} className="absolute left-2 text-slate-400 pointer-events-none" />
                        <input
                          type="number"
                          min="1"
                          max="999"
                          value={row.roll_no ?? ""}
                          onChange={(e) => handleRollChange(row.record_id, e.target.value)}
                          placeholder="—"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-5 pr-2 py-1 text-xs font-bold font-mono text-slate-900 outline-none focus:border-[#151b28] focus:bg-white"
                        />
                      </div>
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700">
                      {row.sr_no_manual || "—"}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700">
                      {row.admission_no || "—"}
                    </td>
                    <td className="py-2 px-4 font-bold text-slate-900">
                      {row.student_name}
                    </td>
                    <td className="py-2 px-4 text-slate-600">
                      {row.father_name}
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-slate-700">
                      {row.reg_no}
                    </td>
                    <td className="py-2 px-3 font-mono text-indigo-700">
                      {row.uid}
                    </td>
                    <td className="py-2 px-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                        {row.gender}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}