import React, { useState, useEffect } from "react";
import {
  Award,
  Printer,
  ShieldCheck,
  Calendar,
  MessageSquare
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const MONTHS = [
  { key: "apr", label: "April" },
  { key: "may", label: "May" },
  { key: "jun", label: "June" },
  { key: "jul", label: "July" },
  { key: "aug", label: "August" },
  { key: "sep", label: "September" },
  { key: "oct", label: "October" },
  { key: "nov", label: "November" },
  { key: "dec", label: "December" },
  { key: "jan", label: "January" },
  { key: "feb", label: "February" },
  { key: "mar", label: "March" },
];

export default function PrintExamResultPage({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Dropdown Master Data
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [allStreams, setAllStreams] = useState([]);
  const [timetables, setTimetables] = useState([]);

  // Form Selections
  const [resultType, setResultType] = useState("single"); // 'single' | 'final'
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedStreamId, setSelectedStreamId] = useState("");
  const [selectedExamId, setSelectedExamId] = useState("");
  const [targetFeeMonth, setTargetFeeMonth] = useState("mar");
  const [serialFilter, setSerialFilter] = useState("");

  // Reopening Narration input
  const [reopenNarration, setReopenNarration] = useState("25-Oct-2026");

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadMetadata = async () => {
      try {
        setLoading(true);
        const [studentMetaRes, examMetaRes] = await Promise.all([
          fetch(
            `${API_BASE_URL}/student_admission.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
            { headers: { "X-Session-Id": sessionId } }
          ),
          fetch(
            `${API_BASE_URL}/session_exam_entry.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
            { headers: { "X-Session-Id": sessionId } }
          )
        ]);

        const studentMeta = await studentMetaRes.json();
        const examMeta = await examMetaRes.json();

        if (studentMeta.status === "success") {
          setClasses(studentMeta.classes || examMeta.classes || []);
          setSections(studentMeta.sections || []);
          setAllStreams(studentMeta.streams || examMeta.streams || []);
        } else if (examMeta.status === "success") {
          setClasses(examMeta.classes || []);
          setAllStreams(examMeta.streams || []);
        }

        if (examMeta.status === "success") {
          setTimetables(examMeta.timetables || []);
        }
      } catch (err) {
        console.error("Failed to load metadata", err);
      } finally {
        setLoading(false);
      }
    };
    loadMetadata();
  }, [branchId, sessionId]);

  // Exams with timetables configured for the chosen class
  const classExams = timetables
    .filter((t) => String(t.class_id) === String(selectedClassId))
    .map((t) => ({
      id: t.exam_id,
      exam_name: t.exam_name,
      total_subjects: t.total_subjects,
    }));

  const availableStreams = allStreams.filter(
    (st) => String(st.class_id) === String(selectedClassId)
  );
  const hasStreams = availableStreams.length > 0;

  const availableSections = sections.filter(
    (s) => !selectedClassId || String(s.class_id) === String(selectedClassId)
  );

  const handlePrintResults = () => {
    if (!selectedClassId) {
      alert("Please select a Class.");
      return;
    }
    if (resultType === "single" && !selectedExamId) {
      alert("Please select an Exam for single exam result printing.");
      return;
    }

    const params = new URLSearchParams({
      auth_token: authUser.token || "session_authenticated",
      user_id: authUser.id || 0,
      session_id: sessionId,
      branch_id: branchId,
      result_type: resultType,
      class_id: selectedClassId,
      section_id: selectedSectionId,
      stream_id: selectedStreamId,
      exam_id: resultType === "single" ? selectedExamId : "",
      fee_up_to_month: targetFeeMonth,
      serials: serialFilter,
      reopen_narration: reopenNarration.trim(),
    });

    const pdfUrl = `${API_BASE_URL}/print_exam_results.php?${params.toString()}`;
    window.open(pdfUrl, "_blank");
  };

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 font-sans text-slate-800">
      {/* Strict Fee Notice Banner */}
      <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-sm text-rose-900">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Strict Fee Verification Enforced
            </h3>
            <p className="text-[11px] opacity-80">
              Only students with zero fee dues up to the verification month will be printed. Unpaid results are strictly blocked.
            </p>
          </div>
        </div>
        <span className="rounded-lg bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-800 border border-rose-200">
          Zero Dues Mandatory
        </span>
      </div>

      {/* Main Configuration Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Award size={18} className="text-[#151b28]" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
            Report Card & Result Printing Criteria
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Result Mode */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">1. Report Card Type *</label>
            <select
              value={resultType}
              onChange={(e) => {
                setResultType(e.target.value);
                if (e.target.value === "final") setSelectedExamId("");
              }}
              className={`${inputClass} font-semibold text-indigo-900 bg-indigo-50/40 border-indigo-200`}
            >
              <option value="single">Individual Exam Report Card</option>
              <option value="final">Final Composite Result (All Exams)</option>
            </select>
          </div>

          {/* Class */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">2. Select Class *</label>
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                setSelectedSectionId("");
                setSelectedStreamId("");
                setSelectedExamId("");
              }}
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

          {/* Exam (Conditional) */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>3. Target Exam</span>
              {resultType === "final" && (
                <span className="text-[9.5px] font-bold text-slate-400">All Combined</span>
              )}
            </label>
            <select
              value={selectedExamId}
              disabled={!selectedClassId || resultType === "final"}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className={`${inputClass} ${
                resultType === "final" ? "bg-slate-100 text-slate-400 cursor-not-allowed" : ""
              }`}
            >
              <option value="">
                {resultType === "final"
                  ? "— Not Applicable (All Exams Matrix) —"
                  : classExams.length === 0
                  ? "-- No Exams Scheduled for this Class --"
                  : "-- Choose Exam --"}
              </option>
              {classExams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.exam_name} ({ex.total_subjects} subjects)
                </option>
              ))}
            </select>
          </div>

          {/* Section */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">4. Section (Optional)</label>
            <select
              value={selectedSectionId}
              disabled={!selectedClassId}
              onChange={(e) => setSelectedSectionId(e.target.value)}
              className={inputClass}
            >
              <option value="">All Sections</option>
              {availableSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.section_name}
                </option>
              ))}
            </select>
          </div>

          {/* Stream */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>5. Stream</span>
              {hasStreams && (
                <span className="text-[9.5px] font-bold text-indigo-600 bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">
                  Applicable
                </span>
              )}
            </label>
            <select
              value={selectedStreamId}
              disabled={!hasStreams}
              onChange={(e) => setSelectedStreamId(e.target.value)}
              className={`${inputClass} ${
                !hasStreams ? "bg-slate-100 text-slate-400 cursor-not-allowed" : "border-indigo-300"
              }`}
            >
              <option value="">{hasStreams ? "All Streams" : "No Streams for this Class"}</option>
              {availableStreams.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.stream_name}
                </option>
              ))}
            </select>
          </div>

          {/* Fee Verification Month */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              6. Fee Cleared Up To Month *
            </label>
            <select
              value={targetFeeMonth}
              onChange={(e) => setTargetFeeMonth(e.target.value)}
              className={inputClass}
            >
              {MONTHS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Reopening Date / Narration */}
          <div className="sm:col-span-2">
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>7. School Reopening Narration</span>
              <span className="text-[10px] text-slate-400 font-normal">Prints at footer</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={reopenNarration}
                onChange={(e) => setReopenNarration(e.target.value)}
                placeholder="e.g. 25-Oct-2026 or Monday, 2nd November"
                className={inputClass}
              />
            </div>
            <p className="mt-1 text-[10px] text-slate-400 italic">
              Preview: "The school will be Re-open on {reopenNarration || "..."}"
            </p>
          </div>

          {/* Serial Number Filter */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Admission / Roll Numbers</span>
              <span className="text-[10px] text-slate-400 font-normal">e.g. 1001, 1002</span>
            </label>
            <input
              type="text"
              value={serialFilter}
              onChange={(e) => setSerialFilter(e.target.value)}
              placeholder="Leave blank for entire class"
              className={inputClass}
            />
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handlePrintResults}
            disabled={!selectedClassId || (resultType === "single" && !selectedExamId)}
            className="flex items-center gap-2 rounded-xl bg-[#151b28] hover:bg-slate-900 px-6 py-2.5 text-xs font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-40"
          >
            <Printer size={15} />
            <span>
              {resultType === "single" ? "Generate Exam Report Cards" : "Generate Final Composite Results"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";