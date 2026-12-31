import React, { useState, useEffect } from "react";
import {
  FileDigit,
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

/**
 * Extracts the trailing numeric sequence from an admission number.
 * e.g., "2026-2027-1001" -> 1001
 *       "2026-27-1002"   -> 1002
 *       "ADM-1003"       -> 1003
 */
function parseAdmSeq(admNo) {
  if (!admNo) return 999999;
  const str = String(admNo).trim();
  const match = str.match(/-(\d+)$/);
  if (match) {
    return parseInt(match[1], 10) || 999999;
  }
  const digits = str.replace(/\D/g, "");
  return digits ? parseInt(digits, 10) || 999999 : 999999;
}

export default function UpdateSrNo({ activeSession }) {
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
          `${API_BASE_URL}/update_sr_no.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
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
      } catch {
        setFeedback({ type: "error", message: "Failed to load class metadata." });
      }
    };
    loadMeta();
  }, [branchId, sessionId]);

  // Load students and sort them by admission sequence (1001 first, 1002 second...)
  const loadStudents = async () => {
    if (!selectedClass) return;
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });
      const res = await fetch(
        `${API_BASE_URL}/update_sr_no.php?action=list&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClass}&section_id=${selectedSection}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        const rawList = data.data || [];

        // Auto-sort by admission sequence: 1001, 1002, 1003...
        rawList.sort((a, b) => parseAdmSeq(a.admission_no) - parseAdmSeq(b.admission_no));

        setStudents(rawList);
        setInitialStudents(JSON.parse(JSON.stringify(rawList)));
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

  const handleSrChange = (studentId, value) => {
    setStudents((prev) =>
      prev.map((item) =>
        item.student_id === studentId ? { ...item, sr_no_manual: value } : item
      )
    );
  };

  // Re-sequence: Orders by 1001, 1002, 1003... and gives 1, 2, 3, 4...
  const handleGenerate = (criteria = "adm_seq") => {
    setGenerateMenuOpen(false);
    let sorted = [...students];

    if (criteria === "adm_seq") {
      // 1001 is 1st -> gets 1, 1002 is 2nd -> gets 2, 1003 is 3rd -> gets 3
      sorted.sort((a, b) => parseAdmSeq(a.admission_no) - parseAdmSeq(b.admission_no));
    } else if (criteria === "alpha") {
      sorted.sort((a, b) => (a.student_name || "").localeCompare(b.student_name || ""));
    } else if (criteria === "adm_date") {
      sorted.sort((a, b) => (a.admission_date || "").localeCompare(b.admission_date || ""));
    } else if (criteria === "reg_no") {
      sorted.sort((a, b) => {
        const valA = parseInt(a.reg_no || 0, 10);
        const valB = parseInt(b.reg_no || 0, 10);
        return (isNaN(valA) ? 0 : valA) - (isNaN(valB) ? 0 : valB);
      });
    }

    // Always generates serial numbers as 1, 2, 3, 4...
    const updated = sorted.map((item, index) => ({
      ...item,
      sr_no_manual: String(index + 1),
    }));

    setStudents(updated);
    setFeedback({
      type: "success",
      message: `Generated Sr No (1 to ${updated.length}) ordered by ${
        criteria === "adm_seq"
          ? "Admission No (1001 → 1, 1002 → 2...)"
          : criteria === "alpha"
          ? "Alphabetical Name"
          : criteria === "adm_date"
          ? "Admission Date"
          : "Registration No"
      }. Click 'Save Changes' to apply.`,
    });
  };

  const handleReset = () => {
    setStudents(JSON.parse(JSON.stringify(initialStudents)));
    setFeedback({ type: "", message: "" });
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const updates = students.map((s) => ({
        student_id: s.student_id,
        sr_no_manual: s.sr_no_manual,
      }));

      const res = await fetch(`${API_BASE_URL}/update_sr_no.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "save_batch_sr_no",
          branch_id: branchId,
          session_id: sessionId,
          sr_updates: updates,
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setInitialStudents(JSON.parse(JSON.stringify(students)));
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to save Sr No." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network failure while saving Sr No records." });
    } finally {
      setSaving(false);
    }
  };

  const filteredSections = sections.filter(
    (sec) => !selectedClass || sec.class_id == selectedClass
  );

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
      {/* Feedback Banner */}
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
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {/* Class Filter */}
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

          {/* Section Filter */}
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

          {/* Live Search */}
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
          {/* Main Action Button - Direct click assigns 1, 2, 3... by 1001, 1002... */}
          <div className="inline-flex rounded-xl shadow-sm">
            <button
              type="button"
              onClick={() => handleGenerate("adm_seq")}
              disabled={students.length === 0}
              className="flex items-center gap-1.5 rounded-l-xl bg-amber-500 hover:bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer transition-colors"
              title="Assign Sr No )"
            >
              <Sparkles size={13} />
              <span>Generate Sr No</span>
            </button>

            <button
              type="button"
              onClick={() => setGenerateMenuOpen(!generateMenuOpen)}
              disabled={students.length === 0}
              className="rounded-r-xl bg-amber-600 hover:bg-amber-700 px-2 py-1.5 text-xs font-semibold text-white border-l border-amber-400/40 disabled:opacity-50 cursor-pointer"
            >
              <ChevronDown size={12} className={generateMenuOpen ? "rotate-180" : ""} />
            </button>
          </div>

          {generateMenuOpen && (
            <div className="absolute right-28 top-9 z-30 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl animate-in fade-in duration-150">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                Sr no
              </div>
              <button
                type="button"
                onClick={() => handleGenerate("adm_seq")}
                className="flex w-full items-center justify-between px-3 py-2 text-xs font-bold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 cursor-pointer text-left"
              >
                <span>By Admission No</span>
                <span className="text-[10px] text-indigo-600 font-normal">Default</span>
              </button>
              <button
                type="button"
                onClick={() => handleGenerate("adm_date")}
                className="flex w-full items-center px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                By Admission Date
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

      {/* Main Table */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3 w-28">Generated Sr No</th>
                <th className="py-2.5 px-3 w-40">Admission No</th>
                <th className="py-2.5 px-4">Student Name</th>
                <th className="py-2.5 px-4">Father Name</th>
                <th className="py-2.5 px-3">Roll No</th>
                <th className="py-2.5 px-3">Reg No</th>
                <th className="py-2.5 px-3">UID</th>
                <th className="py-2.5 px-3">Adm Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#f2a900]" />
                    <span>Loading student records...</span>
                  </td>
                </tr>
              ) : displayedStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No students found matching the selected filters.
                  </td>
                </tr>
              ) : (
                displayedStudents.map((row, idx) => {
                  const seqNum = parseAdmSeq(row.admission_no);
                  return (
                    <tr key={row.record_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2 px-3 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3">
                        <div className="relative flex items-center w-24">
                          <FileDigit size={12} className="absolute left-2 text-slate-400 pointer-events-none" />
                          <input
                            type="text"
                            value={row.sr_no_manual ?? ""}
                            onChange={(e) => handleSrChange(row.student_id, e.target.value)}
                            placeholder="—"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-6 pr-2 py-1 text-xs font-bold font-mono text-slate-900 outline-none focus:border-[#151b28] focus:bg-white"
                          />
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">
                        <div className="flex items-center gap-1.5">
                          <span>{row.admission_no || "—"}</span>
                        </div>
                      </td>
                      <td className="py-2 px-4 font-bold text-slate-900">
                        {row.student_name}
                      </td>
                      <td className="py-2 px-4 text-slate-600">
                        {row.father_name}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-700">
                        {row.roll_no ? (
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
                            #{row.roll_no}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-700">
                        {row.reg_no}
                      </td>
                      <td className="py-2 px-3 font-mono text-indigo-700">
                        {row.uid}
                      </td>
                      <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                        {row.admission_date || "—"}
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