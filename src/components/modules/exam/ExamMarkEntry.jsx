import React, { useState, useEffect, useRef } from "react";
import {
  FileSpreadsheet,
  Save,
  Printer,
  FileText,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowUpDown,
  Search,
  Filter,
  Ban
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ExamMarkEntry({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Dropdown Master Data
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [allExams, setAllExams] = useState([]);
  const [configuredExamClasses, setConfiguredExamClasses] = useState([]);

  // Selection states
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedExamId, setSelectedExamId] = useState("");
  const [sortBy, setSortBy] = useState("roll_no");
  const [filterSubjectId, setFilterSubjectId] = useState("all");

  // Sheet Data
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [marksGrid, setMarksGrid] = useState({});

  // UI state
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [searchFilter, setSearchFilter] = useState("");

  const inputRefs = useRef({});

  // 1. Initial Metadata Load
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/exam_mark_entry.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setClasses(data.classes || []);
          setSections(data.sections || []);
          setAllExams(data.exams || []);
          setConfiguredExamClasses(data.configured_exam_classes || []);
        }
      } catch {
        setFeedback({ type: "error", message: "Failed to connect to mark entry API." });
      }
    };
    fetchMetadata();
  }, [branchId, sessionId]);

  // Only show exams configured for the selected class
  const classExams = allExams.filter((e) =>
    configuredExamClasses.some(
      (c) => String(c.exam_id) === String(e.id) && String(c.class_id) === String(selectedClassId)
    )
  );

  const availableSections = sections.filter(
    (s) => !selectedClassId || String(s.class_id) === String(selectedClassId)
  );

  // Helper: Verify if student's stream allows this subject
  const isSubjectAllowed = (stu, sub) => {
    if (!sub.stream_id || Number(sub.stream_id) === 0) return true;
    return String(stu.stream_id) === String(sub.stream_id);
  };

  // 2. Fetch Students & Marks Matrix
  const loadMarkSheet = async () => {
    if (!selectedClassId || !selectedExamId) return;

    setLoading(true);
    setFeedback({ type: "", message: "" });

    try {
      const secParam = selectedSectionId ? `&section_id=${selectedSectionId}` : "";
      const res = await fetch(
        `${API_BASE_URL}/exam_mark_entry.php?action=load_mark_sheet&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClassId}&exam_id=${selectedExamId}&sort_by=${sortBy}${secParam}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();

      if (data.status === "success") {
        setSubjects(data.subjects || []);
        setStudents(data.students || []);

        const initialGrid = {};
        (data.students || []).forEach((stu) => {
          (data.subjects || []).forEach((sub) => {
            const key = `${stu.student_id}_${sub.subject_id}`;
            const existing = data.marks_map?.[stu.student_id]?.[sub.subject_id];

            initialGrid[key] = {
              marks: existing ? (existing.is_absent ? "" : existing.marks) : "",
              is_absent: existing ? existing.is_absent : false,
            };
          });
        });
        setMarksGrid(initialGrid);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Could not load marksheet." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedClassId && selectedExamId) {
      loadMarkSheet();
    } else {
      setSubjects([]);
      setStudents([]);
      setMarksGrid({});
    }
  }, [selectedClassId, selectedSectionId, selectedExamId, sortBy]);

  const handleMarkChange = (studentId, subjectId, val, maxMarks) => {
    const key = `${studentId}_${subjectId}`;
    if (Number(val) > Number(maxMarks)) {
      alert(`Marks cannot exceed maximum marks (${maxMarks})!`);
      return;
    }
    setMarksGrid((prev) => ({
      ...prev,
      [key]: { ...prev[key], marks: val, is_absent: false },
    }));
  };

  const toggleAbsent = (studentId, subjectId) => {
    const key = `${studentId}_${subjectId}`;
    setMarksGrid((prev) => {
      const current = prev[key] || { marks: "", is_absent: false };
      return {
        ...prev,
        [key]: {
          marks: "",
          is_absent: !current.is_absent,
        },
      };
    });
  };

  const filteredStudents = students.filter(
    (stu) =>
      stu.name?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      stu.roll_no?.toString().includes(searchFilter) ||
      stu.sr_no_manual?.toLowerCase().includes(searchFilter.toLowerCase())
  );

  const visibleSubjects =
    filterSubjectId === "all"
      ? subjects
      : subjects.filter((s) => String(s.subject_id) === String(filterSubjectId));

  // Smart Matrix Navigation (skips over blocked N/A cells)
  const handleKeyDown = (e, sIndex, subIndex, studentId, subjectId) => {
    if (e.key === "a" || e.key === "A") {
      e.preventDefault();
      toggleAbsent(studentId, subjectId);
      return;
    }

    let targetSIndex = sIndex;
    let targetSubIndex = subIndex;

    const findNextFocusable = (startS, startSub, stepS, stepSub) => {
      let curS = startS + stepS;
      let curSub = startSub + stepSub;

      while (
        curS >= 0 &&
        curS < filteredStudents.length &&
        curSub >= 0 &&
        curSub < visibleSubjects.length
      ) {
        const candidateStu = filteredStudents[curS];
        const candidateSub = visibleSubjects[curSub];
        if (isSubjectAllowed(candidateStu, candidateSub)) {
          return { s: curS, sub: curSub };
        }
        curS += stepS;
        curSub += stepSub;
      }
      return null;
    };

    if (e.key === "ArrowDown" || e.key === "Enter") {
      e.preventDefault();
      const next = findNextFocusable(sIndex, subIndex, 1, 0);
      if (next) {
        targetSIndex = next.s;
        targetSubIndex = next.sub;
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = findNextFocusable(sIndex, subIndex, -1, 0);
      if (prev) {
        targetSIndex = prev.s;
        targetSubIndex = prev.sub;
      }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = findNextFocusable(sIndex, subIndex, 0, 1);
      if (next) {
        targetSIndex = next.s;
        targetSubIndex = next.sub;
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = findNextFocusable(sIndex, subIndex, 0, -1);
      if (prev) {
        targetSIndex = prev.s;
        targetSubIndex = prev.sub;
      }
    }

    if (targetSIndex !== sIndex || targetSubIndex !== subIndex) {
      const targetInput = inputRefs.current[`${targetSIndex}_${targetSubIndex}`];
      if (targetInput) targetInput.focus();
    }
  };

  // Save Batch Marks
  const handleSaveMarks = async () => {
    setSaving(true);
    setFeedback({ type: "", message: "" });

    try {
      const entries = [];
      const studentMap = {};
      students.forEach((st) => {
        studentMap[st.student_id] = st;
      });

      const subjectMap = {};
      subjects.forEach((sb) => {
        subjectMap[sb.subject_id] = sb;
      });

      Object.keys(marksGrid).forEach((k) => {
        const [student_id, subject_id] = k.split("_");
        const stu = studentMap[student_id];
        const sub = subjectMap[subject_id];

        // Filter out non-matching stream subjects
        if (!stu || !sub || !isSubjectAllowed(stu, sub)) return;

        entries.push({
          student_id: Number(student_id),
          subject_id: Number(subject_id),
          marks: marksGrid[k].marks,
          is_absent: marksGrid[k].is_absent ? 1 : 0,
        });
      });

      const res = await fetch(`${API_BASE_URL}/exam_mark_entry.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "save_marks",
          exam_id: selectedExamId,
          class_id: selectedClassId,
          branch_id: branchId,
          session_id: sessionId,
          entries,
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to save marks." });
    } finally {
      setSaving(false);
    }
  };

  // Print Preview
  const handlePrint = (mode = "filled") => {
    const isLandscape = filterSubjectId === "all" || visibleSubjects.length > 5;
    const printWindow = window.open("", "_blank");
    const activeExam = allExams.find((e) => String(e.id) === String(selectedExamId));
    const activeClass = classes.find((c) => String(c.id) === String(selectedClassId));
    const activeSection = sections.find((s) => String(s.id) === String(selectedSectionId));

    const html = `
      <html>
        <head>
          <title>${mode === "blank" ? "Blank Marksheet" : "Exam Marks List"}</title>
          <style>
            @page { size: A4 ${isLandscape ? "landscape" : "portrait"}; margin: 8mm 6mm; }
            body { font-family: Arial, sans-serif; margin: 0; padding: 0; font-size: ${isLandscape ? "9.5px" : "11px"}; color: #1e293b; }
            .header { text-align: center; margin-bottom: 8px; }
            h2 { margin: 0; font-size: ${isLandscape ? "15px" : "17px"}; font-weight: bold; text-transform: uppercase; color: #0f172a; }
            h3 { margin: 2px 0; font-size: ${isLandscape ? "11px" : "13px"}; color: #475569; }
            p { margin: 2px 0; font-size: 10px; color: #64748b; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
            th, td { border: 1px solid #475569; padding: ${isLandscape ? "3.5px 4px" : "6px 8px"}; text-align: center; }
            th { background-color: #f1f5f9; font-weight: bold; font-size: ${isLandscape ? "8.5px" : "10px"}; color: #0f172a; }
            .left { text-align: left; }
            .abs { color: #dc2626; font-weight: bold; }
            .na { color: #94a3b8; background-color: #f8fafc; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>${activeExam?.exam_name || "EXAMINATION"}</h2>
            <h3>Mark Entry LIST</h3>
            <p>
              Class: <b>${activeClass?.class_name || ""}</b> 
              ${activeSection ? `(Sec: ${activeSection.section_name})` : ""} 
              &bull; Session: <b>${activeSession?.session_name || ""}</b>
              ${filterSubjectId !== "all" ? ` &bull; Subject: <b>${visibleSubjects[0]?.subject_name}</b> (Max:${visibleSubjects[0]?.max_marks})` : ""}
            </p>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: ${isLandscape ? "32px" : "40px"};">Roll</th>
                <th style="width: ${isLandscape ? "52px" : "65px"};">Reg/SR</th>
                <th class="left" style="min-width: ${isLandscape ? "110px" : "140px"};">Student Name</th>
                ${visibleSubjects
                  .map(
                    (s) =>
                      `<th style="min-width: ${isLandscape ? "48px" : "65px"};">
                        ${s.subject_name}<br>
                        <small style="color: #64748b;">(Max: ${s.max_marks})</small>
                      </th>`
                  )
                  .join("")}
              </tr>
            </thead>
            <tbody>
              ${filteredStudents
                .map(
                  (st) => `
                <tr>
                  <td><b>${st.roll_no || "—"}</b></td>
                  <td style="font-family: monospace;">${st.sr_no_manual || st.reg_no || "—"}</td>
                  <td class="left"><b>${st.name}</b></td>${visibleSubjects
                    .map((s) => {
                      if (!isSubjectAllowed(st, s)) {
                        return '<td class="na">N/A</td>';
                      }
                      if (mode === "blank") return "<td></td>";
                      const item = marksGrid[`${st.student_id}_${s.subject_id}`];
                      if (item?.is_absent) return '<td class="abs">ABS</td>';
                      return `<td><b>${item?.marks !== "" && item?.marks !== undefined ? item.marks : "—"}</b></td>`;
                    })
                    .join("")}
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 350);
  };

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 font-sans text-slate-800">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs shadow-xs ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Top Filter Selection Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#151b28] text-white">
              <FileSpreadsheet size={16} />
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Examination Mark Entry Sheet
              </h2>
              <p className="text-[10px] text-slate-400">
                Stream Enforcement Active &bull; Non-matching subjects automatically blocked &bull; Press 'A' for Absent
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handlePrint("blank")}
              disabled={students.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40"
            >
              <FileText size={13} />
              <span>Print Blank Sheet</span>
            </button>

            <button
              type="button"
              onClick={() => handlePrint("filled")}
              disabled={students.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40"
            >
              <Printer size={13} />
              <span>{filterSubjectId === "all" ? "Print List (Landscape)" : "Print Subject List"}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveMarks}
              disabled={saving || students.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm transition-colors cursor-pointer disabled:opacity-40"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              <span>Save Marks</span>
            </button>
          </div>
        </div>

        {/* Dropdown Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {/* Class */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">1. Class *</label>
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                setSelectedSectionId("");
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

          {/* Section */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">2. Section</label>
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

          {/* Exam */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">3. Exam *</label>
            <select
              value={selectedExamId}
              disabled={!selectedClassId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className={`${inputClass} ${!selectedClassId ? "bg-slate-100 cursor-not-allowed" : ""}`}
            >
              <option value="">-- Choose Exam --</option>
              {classExams.length > 0 ? (
                classExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.exam_name}
                  </option>
                ))
              ) : (
                allExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.exam_name}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Order By */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Sort Order</span>
              <ArrowUpDown size={11} className="text-slate-400" />
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={inputClass}
            >
              <option value="roll_no">By Roll No (Ascending)</option>
              <option value="serial_no">By Serial / SR No</option>
            </select>
          </div>

          {/* Filter Subject */}
          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Filter Subject</span>
              <Filter size={11} className="text-slate-400" />
            </label>
            <select
              value={filterSubjectId}
              disabled={subjects.length === 0}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className={inputClass}
            >
              <option value="all">All Subjects View ({subjects.length})</option>
              {subjects.map((sub) => (
                <option key={sub.subject_id} value={sub.subject_id}>
                  {sub.subject_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Spreadsheet Marks Matrix */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col min-h-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 bg-slate-50/70 shrink-0">
          <div className="relative w-72">
            <Search className="absolute left-3 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search by student name or roll..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1 text-xs outline-none focus:border-[#151b28]"
            />
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-500 font-medium">
            <span>Students: <b>{filteredStudents.length}</b></span>
            <span>&bull;</span>
            <span>Active Columns: <b>{visibleSubjects.length} Subjects</b></span>
            {visibleSubjects.length > 6 && (
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700 border border-indigo-200">
                Wide Mode: Scroll &rarr;
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-x-auto overflow-y-auto">
          <table className="border-collapse text-xs text-left min-w-full">
            <thead className="sticky top-0 z-30 bg-slate-100 shadow-xs">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="sticky left-0 z-40 bg-slate-100 py-2.5 px-3 w-16 text-center border-r border-b border-slate-200">
                  Roll
                </th>
                <th className="sticky left-16 z-40 bg-slate-100 py-2.5 px-3 w-28 border-r border-b border-slate-200">
                  Reg / SR
                </th>
                <th className="sticky left-44 z-40 bg-slate-100 py-2.5 px-4 min-w-[200px] border-r-2 border-b border-slate-300 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                  Student Info
                </th>

                {visibleSubjects.map((sub) => (
                  <th
                    key={sub.subject_id}
                    className="py-2.5 px-3 min-w-[155px] text-center border-r border-b border-slate-200 bg-slate-50/90"
                  >
                    <div className="font-bold text-slate-800 truncate" title={sub.subject_name}>
                      {sub.subject_name}
                    </div>
                    <div className="text-[9.5px] text-slate-400 font-normal">
                      Max: <b className="text-slate-700">{sub.max_marks}</b> &bull; Pass:{" "}
                      <b className="text-emerald-700">{sub.pass_marks}</b>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={visibleSubjects.length + 3} className="py-20 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#151b28]" />
                    <span>Loading student marks matrix...</span>
                  </td>
                </tr>
              ) : !selectedClassId || !selectedExamId ? (
                <tr>
                  <td colSpan={visibleSubjects.length + 3} className="py-20 text-center text-slate-400">
                    Please select a Class and Exam above to open the mark entry grid.
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={visibleSubjects.length + 3} className="py-20 text-center text-slate-400">
                    No students found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((stu, sIndex) => (
                  <tr key={stu.student_id} className="hover:bg-slate-50/80 transition-colors group">
                    <td className="sticky left-0 z-20 bg-white group-hover:bg-slate-50/90 py-2 px-3 text-center border-r border-slate-100 font-mono font-bold text-indigo-900">
                      {stu.roll_no || "—"}
                    </td>

                    <td className="sticky left-16 z-20 bg-white group-hover:bg-slate-50/90 py-2 px-3 border-r border-slate-100 font-mono text-[11px] text-slate-500">
                      {stu.sr_no_manual || stu.reg_no || "—"}
                    </td>

                    <td className="sticky left-44 z-20 bg-white group-hover:bg-slate-50/90 py-2 px-4 border-r-2 border-slate-300 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <div className="font-bold text-slate-800 truncate" title={stu.name}>
                        {stu.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate flex items-center justify-between">
                        <span>F: {stu.father_name || "—"}</span>
                        {stu.stream_name && (
                          <span className="text-[9px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-semibold">
                            {stu.stream_name}
                          </span>
                        )}
                      </div>
                    </td>

                    {visibleSubjects.map((sub, subIndex) => {
                      const isAllowed = isSubjectAllowed(stu, sub);
                      const key = `${stu.student_id}_${sub.subject_id}`;
                      const cell = marksGrid[key] || { marks: "", is_absent: false };

                      if (!isAllowed) {
                        return (
                          <td
                            key={sub.subject_id}
                            className="p-1.5 text-center border-r border-slate-100 bg-slate-100/60 select-none"
                            title="Subject not applicable for student's stream"
                          >
                            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 bg-slate-200/60 px-2.5 py-1 rounded-lg">
                              <Ban size={11} className="text-slate-400" />
                              <span>N/A</span>
                            </div>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={sub.subject_id}
                          className={`p-1.5 text-center border-r border-slate-100 transition-colors ${
                            cell.is_absent ? "bg-rose-50/60" : ""
                          }`}
                        >
                          <div className="inline-flex items-center gap-1.5 justify-center">
                            {cell.is_absent ? (
                              <div className="w-20 py-1 text-center font-bold text-rose-600 bg-rose-100 rounded-lg text-xs tracking-wider border border-rose-300">
                                ABSENT
                              </div>
                            ) : (
                              <input
                                ref={(el) => (inputRefs.current[`${sIndex}_${subIndex}`] = el)}
                                type="number"
                                step="0.5"
                                min="0"
                                max={sub.max_marks}
                                value={cell.marks}
                                onChange={(e) =>
                                  handleMarkChange(
                                    stu.student_id,
                                    sub.subject_id,
                                    e.target.value,
                                    sub.max_marks
                                  )
                                }
                                onKeyDown={(e) =>
                                  handleKeyDown(
                                    e,
                                    sIndex,
                                    subIndex,
                                    stu.student_id,
                                    sub.subject_id
                                  )
                                }
                                placeholder="Marks"
                                className="w-20 text-center font-mono font-bold rounded-lg border border-slate-200 bg-white py-1 text-xs outline-none focus:border-[#151b28] focus:ring-1 focus:ring-[#151b28]"
                              />
                            )}

                            <button
                              type="button"
                              onClick={() => toggleAbsent(stu.student_id, sub.subject_id)}
                              className={`px-1.5 py-1 text-[10px] font-bold rounded-md border transition-colors cursor-pointer ${
                                cell.is_absent
                                  ? "bg-rose-600 text-white border-rose-600 hover:bg-rose-700"
                                  : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200 hover:text-slate-700"
                              }`}
                              title="Toggle Absent Status"
                            >
                              ABS
                            </button>
                          </div>
                        </td>
                      );
                    })}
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

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";