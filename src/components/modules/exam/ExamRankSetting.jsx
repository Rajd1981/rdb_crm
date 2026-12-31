import React, { useState, useEffect } from "react";
import {
  Trophy,
  Medal,
  Award,
  Calculator,
  Printer,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ExamRankSetting({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [allExams, setAllExams] = useState([]);
  const [configuredExamClasses, setConfiguredExamClasses] = useState([]);

  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [rankScope, setRankScope] = useState("single");
  const [selectedExamId, setSelectedExamId] = useState("");
  const [rankType, setRankType] = useState("class");

  const [ranks, setRanks] = useState([]);
  const [isCalculated, setIsCalculated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/exam_rank_setting.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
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
        setFeedback({ type: "error", message: "Failed to connect to Rank API." });
      }
    };
    fetchMetadata();
  }, [branchId, sessionId]);

  // Exams with timetables configured for the chosen class
  const classExams = allExams.filter((e) =>
    configuredExamClasses.some(
      (c) => String(c.exam_id) === String(e.id) && String(c.class_id) === String(selectedClassId)
    )
  );

  const availableSections = sections.filter(
    (s) => !selectedClassId || String(s.class_id) === String(selectedClassId)
  );

  const loadRanks = async () => {
    if (!selectedClassId) return;
    if (rankScope === "single" && !selectedExamId) return;

    setLoading(true);
    setFeedback({ type: "", message: "" });

    try {
      const secParam = selectedSectionId ? `&section_id=${selectedSectionId}` : "";
      const examParam = rankScope === "single" ? `&exam_id=${selectedExamId}` : "";
      const res = await fetch(
        `${API_BASE_URL}/exam_rank_setting.php?action=view_ranks&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClassId}&scope=${rankScope}${examParam}${secParam}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setRanks(data.data || []);
        setIsCalculated(Boolean(data.is_calculated));
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Could not load ranks." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedClassId && (rankScope === "all_exams" || selectedExamId)) {
      loadRanks();
    } else {
      setRanks([]);
      setIsCalculated(false);
    }
  }, [selectedClassId, selectedSectionId, rankScope, selectedExamId]);

  const handleCalculateRanks = async () => {
    if (!selectedClassId) {
      alert("Please choose a Class first.");
      return;
    }
    if (rankScope === "single" && !selectedExamId) {
      alert("Please choose an Exam.");
      return;
    }

    setCalculating(true);
    setFeedback({ type: "", message: "" });

    try {
      const res = await fetch(`${API_BASE_URL}/exam_rank_setting.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "generate_ranks",
          branch_id: branchId,
          session_id: sessionId,
          class_id: selectedClassId,
          section_id: selectedSectionId || null,
          scope: rankScope,
          exam_id: rankScope === "single" ? selectedExamId : null,
          rank_type: rankType,
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadRanks();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to generate ranks." });
    } finally {
      setCalculating(false);
    }
  };

  // Print Merit & Rank List
  const handlePrintRankList = () => {
    const printWindow = window.open("", "_blank");
    const activeClass = classes.find((c) => String(c.id) === String(selectedClassId));
    const activeSection = sections.find((s) => String(s.id) === String(selectedSectionId));
    const activeExam = allExams.find((e) => String(e.id) === String(selectedExamId));

    const html = `
      <html>
        <head>
          <title>Academic Merit & Rank Sheet</title>
          <style>
            @page { size: A4 portrait; margin: 12mm 10mm; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #1e293b; }
            .header { text-align: center; margin-bottom: 15px; }
            h2 { margin: 0; font-size: 16px; text-transform: uppercase; color: #0f172a; }
            h3 { margin: 3px 0; font-size: 12px; color: #475569; }
            p { margin: 2px 0; font-size: 10px; color: #64748b; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #475569; padding: 6px 8px; text-align: center; }
            th { background-color: #f1f5f9; font-weight: bold; }
            .left { text-align: left; }
            .rank-1 { background-color: #fef9c3; font-weight: bold; }
            .rank-2 { background-color: #f1f5f9; font-weight: bold; }
            .rank-3 { background-color: #ffedd5; font-weight: bold; }
            .fail { color: #dc2626; font-weight: bold; }
            .pass { color: #15803d; font-weight: bold; }
            .footer { margin-top: 40px; display: flex; justify-content: space-between; padding: 0 20px; }
            .sig { border-top: 1px solid #333; width: 180px; text-align: center; padding-top: 4px; font-weight: bold; font-size: 9.5px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>ACADEMIC MERIT & RANK LIST</h2>
            <h3>${rankScope === "all_exams" ? "OVERALL SESSION CUMULATIVE RANK (ALL EXAMS)" : (activeExam?.exam_name || "EXAMINATION RANK")}</h3>
            <p>
              Class: <b>${activeClass?.class_name || ""}</b> 
              ${activeSection ? `(Sec: ${activeSection.section_name})` : ""} 
              &bull; Session: <b>${activeSession?.session_name || ""}</b>
              &bull; Type: <b>${rankType === "class" ? "Class Rank" : "Section Rank"}</b>
            </p>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 50px;">Rank</th>
                <th style="width: 45px;">Roll</th>
                <th style="width: 80px;">Admission No</th>
                <th class="left">Student Name</th>
                <th class="left">Father's Name</th>
                <th style="width: 80px;">Total Marks</th>
                <th style="width: 70px;">Percentage</th>
                <th style="width: 60px;">Result</th>
              </tr>
            </thead>
            <tbody>
              ${ranks
                .map((r) => {
                  let rankCls = "";
                  if (r.rank_position === 1) rankCls = "rank-1";
                  else if (r.rank_position === 2) rankCls = "rank-2";
                  else if (r.rank_position === 3) rankCls = "rank-3";

                  const isPassed = Boolean(r.is_passed) && Number(r.percentage) >= 33.0;

                  return `
                  <tr class="${rankCls}">
                    <td><b>#${r.rank_position}</b></td>
                    <td>${r.roll_no || "—"}</td>
                    <td>${r.admission_no || "—"}</td>
                    <td class="left"><b>${r.student_name}</b></td>
                    <td class="left">${r.father_name || "—"}</td>
                    <td>${r.total_marks_obtained} /${r.total_max_marks}</td>
                    <td><b>${r.percentage}%</b></td>
                    <td class="${isPassed ? "pass" : "fail"}">${isPassed ? "PASSED" : "FAILED"}</td>
                  </tr>
                `;
                })
                .join("")}
            </tbody>
          </table>

          <div class="footer">
            <div class="sig">Class Teacher Signature</div>
            <div class="sig">Exam Controller Signature</div>
            <div class="sig">Principal Signature</div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
  };

  const filteredRanks = ranks.filter(
    (r) =>
      r.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.admission_no?.toLowerCase().includes(search.toLowerCase()) ||
      r.roll_no?.toString().includes(search)
  );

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

      {/* Control Configuration Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#151b28] text-white">
              <Trophy size={16} />
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Academic Rank Configuration & Calculation
              </h2>
              <p className="text-[10px] text-slate-400">
                Passing Benchmark: Minimum 33.00% &bull; Generate by Single Exam or Full Session
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintRankList}
              disabled={ranks.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40"
            >
              <Printer size={13} />
              <span>Print Merit List</span>
            </button>

            <button
              type="button"
              onClick={handleCalculateRanks}
              disabled={calculating || !selectedClassId || (rankScope === "single" && !selectedExamId)}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm transition-colors cursor-pointer disabled:opacity-40"
            >
              {calculating ? <Loader2 size={13} className="animate-spin" /> : <Calculator size={13} />}
              <span>{isCalculated ? "Recalculate Ranks" : "Calculate & Save Ranks"}</span>
            </button>
          </div>
        </div>

        {/* Dropdown Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">1. Select Class *</label>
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">2. Section (Optional)</label>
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">3. Ranking Mode *</label>
            <select
              value={rankScope}
              onChange={(e) => {
                setRankScope(e.target.value);
                if (e.target.value === "all_exams") setSelectedExamId("");
              }}
              className={`${inputClass} font-semibold text-indigo-900 bg-indigo-50/40 border-indigo-200`}
            >
              <option value="single">Single Separate Exam</option>
              <option value="all_exams">All Exams Overall (Cumulative)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>4. Target Exam</span>
              {rankScope === "all_exams" && (
                <span className="text-[9.5px] font-bold text-slate-400">All Combined</span>
              )}
            </label>
            <select
              value={selectedExamId}
              disabled={!selectedClassId || rankScope === "all_exams"}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className={`${inputClass} ${
                rankScope === "all_exams" ? "bg-slate-100 text-slate-400 cursor-not-allowed" : ""
              }`}
            >
              <option value="">
                {rankScope === "all_exams" ? "— Not Applicable (All Combined) —" : "-- Choose Exam --"}
              </option>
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">5. Position Scope</label>
            <select
              value={rankType}
              onChange={(e) => setRankType(e.target.value)}
              className={inputClass}
            >
              <option value="class">Class-Wide Rank (Across Sections)</option>
              <option value="section">Section-Wise Rank</option>
            </select>
          </div>
        </div>
      </div>

      {/* Ranks Merit Grid */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col min-h-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 bg-slate-50/70">
          <div className="relative w-72">
            <Search className="absolute left-3 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student, admission, roll..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1 text-xs outline-none focus:border-[#151b28]"
            />
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-500 font-medium">
            {!isCalculated && ranks.length > 0 && (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 border border-amber-200">
                Preview Mode &bull; Click "Calculate & Save Ranks" above
              </span>
            )}
            <span>Total: <b>{filteredRanks.length} Students</b></span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <table className="w-full border-collapse text-xs text-left">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 w-20 text-center">Rank</th>
                <th className="py-2.5 px-3 w-16 text-center">Roll</th>
                <th className="py-2.5 px-3 w-32">Admission No</th>
                <th className="py-2.5 px-3">Student Name</th>
                <th className="py-2.5 px-3">Father's Name</th>
                <th className="py-2.5 px-3 w-32 text-center">Marks Obtained</th>
                <th className="py-2.5 px-3 w-28 text-center">Percentage</th>
                <th className="py-2.5 px-3 w-24 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#151b28]" />
                    <span>Loading student rank records...</span>
                  </td>
                </tr>
              ) : !selectedClassId ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    Please choose a class to view or calculate ranks.
                  </td>
                </tr>
              ) : filteredRanks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    No marks or students found for this exam/class. Make sure marks have been saved in the Exam Mark Entry page.
                  </td>
                </tr>
              ) : (
                filteredRanks.map((row) => {
                  const isTop1 = row.rank_position === 1;
                  const isTop2 = row.rank_position === 2;
                  const isTop3 = row.rank_position === 3;

                  const isPassed = Boolean(row.is_passed) && Number(row.percentage) >= 33.0;

                  return (
                    <tr
                      key={row.student_id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        isTop1 ? "bg-amber-50/40" : isTop2 ? "bg-slate-50/40" : isTop3 ? "bg-orange-50/30" : ""
                      }`}
                    >
                      <td className="py-2.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5 font-bold font-mono">
                          {isTop1 ? (
                            <span className="flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-xs border border-amber-300">
                              <Trophy size={12} className="text-amber-600" /> #1
                            </span>
                          ) : isTop2 ? (
                            <span className="flex items-center gap-1 rounded-full bg-slate-200 text-slate-800 px-2 py-0.5 text-xs border border-slate-300">
                              <Medal size={12} className="text-slate-600" /> #2
                            </span>
                          ) : isTop3 ? (
                            <span className="flex items-center gap-1 rounded-full bg-orange-100 text-orange-800 px-2 py-0.5 text-xs border border-orange-300">
                              <Award size={12} className="text-orange-600" /> #3
                            </span>
                          ) : (
                            <span className="text-slate-700 font-semibold">{row.rank_position !== '—' ? `#${row.rank_position}` : '—'}</span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800">
                        {row.roll_no || "—"}
                      </td>

                      <td className="py-2.5 px-3 font-mono text-[11px] text-indigo-700 font-semibold">
                        {row.admission_no || "—"}
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">{row.student_name}</div>
                      </td>

                      <td className="py-2.5 px-3 text-slate-500">
                        {row.father_name || "—"}
                      </td>

                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800">
                        {row.total_marks_obtained} <span className="text-slate-400 font-normal">/ {row.total_max_marks}</span>
                      </td>

                      <td className="py-2.5 px-3 text-center font-mono font-bold text-indigo-900">
                        {row.percentage}%
                      </td>

                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold border ${
                            isPassed
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {isPassed ? "PASSED" : "FAILED"}
                        </span>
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

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";