import React, { useState, useEffect } from "react";
import {
  Printer,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Lock,
  CheckCircle2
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

export default function PrintAdmitCardPage({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Dropdown Master Data
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [allStreams, setAllStreams] = useState([]);
  const [timetables, setTimetables] = useState([]);

  // Form Selections
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedStreamId, setSelectedStreamId] = useState("");
  const [targetFeeMonth, setTargetFeeMonth] = useState("aug");
  const [serialFilter, setSerialFilter] = useState("");

  // SQL-governed director flag (1 = Strict fee rule, 0 = Director bypass active)
  const [enforceFeeRule, setEnforceFeeRule] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadInit = async () => {
      try {
        setLoading(true);
        const [studentMetaRes, examMetaRes, dirRes] = await Promise.all([
          fetch(
            `${API_BASE_URL}/student_admission.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
            { headers: { "X-Session-Id": sessionId } }
          ),
          fetch(
            `${API_BASE_URL}/session_exam_entry.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
            { headers: { "X-Session-Id": sessionId } }
          ),
          fetch(
            `${API_BASE_URL}/director_exam_settings.php?branch_id=${branchId}`,
            { headers: { "X-Session-Id": sessionId } }
          ),
        ]);

        const studentMeta = await studentMetaRes.json();
        const examMeta = await examMetaRes.json();
        const dir = await dirRes.json();

        // Populate Classes, Sections, Streams
        if (studentMeta.status === "success") {
          setClasses(studentMeta.classes || examMeta.classes || []);
          setSections(studentMeta.sections || []);
          setAllStreams(studentMeta.streams || examMeta.streams || []);
        } else if (examMeta.status === "success") {
          setClasses(examMeta.classes || []);
          setAllStreams(examMeta.streams || []);
        }

        // Populate Timetables from session_exam_entry.php
        if (examMeta.status === "success") {
          setTimetables(examMeta.timetables || []);
        }

        if (dir.status === "success") {
          setEnforceFeeRule(Number(dir.enforce_fee_check));
        }
      } catch (err) {
        console.error("Failed to load metadata", err);
      } finally {
        setLoading(false);
      }
    };
    loadInit();
  }, [branchId, sessionId]);

  // Handle Class Switch - resets exam, stream, and section dependencies
  const handleClassChange = (newClassId) => {
    setSelectedClassId(newClassId);
    setSelectedExamId("");
    setSelectedStreamId("");
    setSelectedSectionId("");
  };

  // Filter exams that have schedules configured for this class
  const classExams = timetables
    .filter((t) => String(t.class_id) === String(selectedClassId))
    .map((t) => ({
      id: t.exam_id,
      exam_name: t.exam_name,
      total_subjects: t.total_subjects,
    }));

  // Available streams for chosen class
  const availableStreams = allStreams.filter(
    (st) => String(st.class_id) === String(selectedClassId)
  );
  const hasStreams = availableStreams.length > 0;

  // Filter sections for chosen class
  const availableSections = sections.filter(
    (s) => !selectedClassId || String(s.class_id) === String(selectedClassId)
  );

  // Trigger Print with Mode ('paid' | 'unpaid')
  const handlePrint = (printMode = "paid") => {
    if (!selectedClassId || !selectedExamId) {
      alert("Please select both Class and Exam.");
      return;
    }

    const params = new URLSearchParams({
      auth_token: authUser.token || "session_authenticated",
      user_id: authUser.id || 0,
      session_id: sessionId,
      branch_id: branchId,
      exam_id: selectedExamId,
      class_id: selectedClassId,
      section_id: selectedSectionId,
      stream_id: selectedStreamId,
      fee_up_to_month: targetFeeMonth,
      serials: serialFilter,
      print_mode: printMode,
    });

    const pdfUrl = `${API_BASE_URL}/print_admit_cards.php?${params.toString()}`;
    window.open(pdfUrl, "_blank");
  };

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 font-sans text-slate-800">
      {/* Banner: Current Active Print Rule */}
      <div
        className={`flex items-center justify-between rounded-2xl border p-4 shadow-sm ${
          enforceFeeRule === 1
            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${
              enforceFeeRule === 1 ? "bg-emerald-600" : "bg-amber-600"
            }`}
          >
            {enforceFeeRule === 1 ? <ShieldCheck size={18} /> : <AlertTriangle size={18} />}
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider">
              {enforceFeeRule === 1
                ? "Active Policy: Strict Fee Clearance Enforced"
                : "Active Policy: Director Bypass Active (Dual Print Allowed)"}
            </h3>
            <p className="text-[11px] opacity-80">
              {enforceFeeRule === 1
                ? "Only students whose total fees are 100% cleared up to the exam month can be printed."
                : "You can print cleared students normally OR print fee-due students with a 1-day provisional pass stamp."}
            </p>
          </div>
        </div>
        <span className="flex items-center gap-1 rounded-lg bg-white/70 px-2.5 py-1 text-[10px] font-bold uppercase">
          <Lock size={11} /> Locked by Director Setting
        </span>
      </div>

      {/* Main Filter Setup Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Printer size={16} className="text-[#151b28]" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
            Admit Card Generation Criteria
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Step 1: Class Selection */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">1. Select Class *</label>
            <select
              value={selectedClassId}
              onChange={(e) => handleClassChange(e.target.value)}
              className={inputClass}
            >
              <option value="">-- Choose Class First --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          {/* Step 2: Exam Selection */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>2. Select Exam *</span>
              {selectedClassId && (
                <span className="text-[10px] text-slate-400 font-normal">
                  {classExams.length} found
                </span>
              )}
            </label>
            <select
              value={selectedExamId}
              disabled={!selectedClassId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className={`${inputClass} ${
                !selectedClassId ? "bg-slate-100 text-slate-400 cursor-not-allowed" : "border-slate-300"
              }`}
            >
              <option value="">
                {!selectedClassId
                  ? "-- Choose Class First --"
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

          {/* Step 3: Section Selection */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">3. Section (Optional)</label>
            <select
              value={selectedSectionId}
              disabled={!selectedClassId}
              onChange={(e) => setSelectedSectionId(e.target.value)}
              className={`${inputClass} ${
                !selectedClassId ? "bg-slate-100 text-slate-400 cursor-not-allowed" : ""
              }`}
            >
              <option value="">All Sections</option>
              {availableSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.section_name}
                </option>
              ))}
            </select>
          </div>

          {/* Step 4: Stream Selection */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>4. Stream</span>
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

          {/* Step 5: Fee Verification Up To Month */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              5. Fee Cleared Up To Month *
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

          {/* Step 6: Serial Numbers Filter */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>6. Roll / SR Numbers</span>
              <span className="text-[10px] text-slate-400 font-normal">e.g. 1, 2, 5, 8</span>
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

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
          {enforceFeeRule === 1 ? (
            <button
              type="button"
              onClick={() => handlePrint("paid")}
              disabled={!selectedClassId || !selectedExamId}
              className="flex items-center gap-2 rounded-xl bg-[#151b28] hover:bg-slate-900 px-6 py-2.5 text-xs font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-40"
            >
              <Printer size={15} />
              <span>Generate Cleared Admit Cards</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handlePrint("paid")}
                disabled={!selectedClassId || !selectedExamId}
                className="flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-40"
              >
                <CheckCircle2 size={15} />
                <span>Print Paid Students (Cleared)</span>
              </button>

              <button
                type="button"
                onClick={() => handlePrint("unpaid")}
                disabled={!selectedClassId || !selectedExamId}
                className="flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-40"
              >
                <AlertTriangle size={15} />
                <span>Print Unpaid Students (1-Day Pass)</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";