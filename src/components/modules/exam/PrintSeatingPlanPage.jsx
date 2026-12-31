import React, { useState, useEffect, useMemo } from "react";
import {
  Printer,
  Armchair,
  FileCheck2,
  ListOrdered,
  Scissors,
  DoorOpen,
  Layers,
  Users
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function PrintSeatingPlanPage({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Master Data
  const [exams, setExams] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [classes, setClasses] = useState([]);

  // Selections
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  // Statistics Breakdown
  const [seatingSummary, setSeatingSummary] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadMetadata = async () => {
      try {
        setLoading(true);
        const res = await fetch(
          `${API_BASE_URL}/exam_seating_plan.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setExams(data.exams || []);
          setRooms(data.rooms || []);
          setClasses(data.classes || []);
        }
      } catch (err) {
        console.error("Metadata load error", err);
      } finally {
        setLoading(false);
      }
    };
    loadMetadata();
  }, [branchId, sessionId]);

  // Load Seating Details
  useEffect(() => {
    const loadSummary = async () => {
      if (!selectedExamId) {
        setSeatingSummary([]);
        return;
      }
      try {
        const res = await fetch(
          `${API_BASE_URL}/exam_seating_plan.php?action=get_seating_plan&branch_id=${branchId}&session_id=${sessionId}&exam_id=${selectedExamId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setSeatingSummary(data.data || []);
        }
      } catch (err) {
        console.error("Failed to load seating statistics", err);
      }
    };
    loadSummary();
  }, [selectedExamId, branchId, sessionId]);

  // Compute Room -> Class -> Stream Count Breakdown
  const roomClassBreakdown = useMemo(() => {
    const summary = {};

    seatingSummary.forEach((item) => {
      const rId = item.room_id;
      const rName = item.room_name || `Room ${rId}`;
      const cId = item.class_id;
      const cName = item.class_name || `Class ${cId}`;
      const streamName = item.stream_name ? String(item.stream_name).trim() : null;

      if (!summary[rId]) {
        summary[rId] = {
          room_id: rId,
          room_name: rName,
          total: 0,
          classes: {},
        };
      }

      summary[rId].total += 1;

      if (!summary[rId].classes[cId]) {
        summary[rId].classes[cId] = {
          class_id: cId,
          class_name: cName,
          total: 0,
          has_streams: false,
          streams: {},
        };
      }

      summary[rId].classes[cId].total += 1;

      if (streamName && streamName !== "General" && streamName !== "—") {
        summary[rId].classes[cId].has_streams = true;
        summary[rId].classes[cId].streams[streamName] =
          (summary[rId].classes[cId].streams[streamName] || 0) + 1;
      }
    });

    return summary;
  }, [seatingSummary]);

  // Print Handler
  const handlePrint = (docType) => {
    if (!selectedExamId) {
      alert("Please select an Exam.");
      return;
    }

    const params = new URLSearchParams({
      auth_token: authUser.token || "session_authenticated",
      user_id: authUser.id || 0,
      session_id: sessionId,
      branch_id: branchId,
      exam_id: selectedExamId,
      room_id: selectedRoomId || "",
      class_id: selectedClassId || "",
      type: docType,
    });

    const pdfUrl = `${API_BASE_URL}/print_exam_seating_docs.php?${params.toString()}`;
    window.open(pdfUrl, "_blank");
  };

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 font-sans text-slate-800">
      {/* Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#151b28] text-white">
            <Armchair size={16} />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Exam Seating Plan Printing & Attendance Sheets
            </h2>
            <p className="text-[10px] text-slate-400">
              Print Room-wise Attendance Registers, Candidate Desk Slips, and Door Master Lists
            </p>
          </div>
        </div>

        {/* Filter Selection Panel */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">1. Select Target Exam *</label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className={inputClass}
            >
              <option value="">-- Choose Exam --</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.exam_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">2. Filter by Room (Optional)</label>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className={inputClass}
            >
              <option value="">All Rooms</option>
              {rooms.map((rm) => (
                <option key={rm.id} value={rm.id}>
                  {rm.room_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">3. Filter by Class (Optional)</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className={inputClass}
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Print Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => handlePrint("desk_slips")}
            disabled={!selectedExamId || seatingSummary.length === 0}
            className="flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all cursor-pointer disabled:opacity-40"
          >
            <Scissors size={14} className="text-amber-400" />
            <span>Print Desk Slips</span>
          </button>

          <button
            type="button"
            onClick={() => handlePrint("attendance_sheet")}
            disabled={!selectedExamId || seatingSummary.length === 0}
            className="flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all cursor-pointer disabled:opacity-40"
          >
            <FileCheck2 size={14} />
            <span>Print Attendance Sheet</span>
          </button>

          <button
            type="button"
            onClick={() => handlePrint("student_list")}
            disabled={!selectedExamId || seatingSummary.length === 0}
            className="flex items-center gap-2 rounded-xl bg-[#151b28] hover:bg-black px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all cursor-pointer disabled:opacity-40"
          >
            <ListOrdered size={14} />
            <span>Print Seating Master List</span>
          </button>
        </div>
      </div>

      {/* Real-time Room Breakdown Statistics */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col min-h-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <DoorOpen size={16} className="text-slate-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Allocated Room Distribution Breakdown
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            Total Allocated Candidates: <b>{seatingSummary.length}</b>
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!selectedExamId ? (
            <div className="py-16 text-center text-xs text-slate-400">
              Please choose an Exam above to view its room distribution.
            </div>
          ) : Object.keys(roomClassBreakdown).length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              No seating arrangement found for this exam. Please shuffle students in the Seating Plan page.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.entries(roomClassBreakdown).map(([rId, rData]) => (
                <div
                  key={rId}
                  className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-3 hover:border-indigo-300 transition-colors"
                >
                  {/* Room Header with Total */}
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900">
                      <DoorOpen size={14} className="text-indigo-600" />
                      <span>{rData.room_name}</span>
                    </div>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 border border-indigo-200">
                      {rData.total} Total Students
                    </span>
                  </div>

                  {/* Class & Stream Distribution */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Seated Classes & Streams:
                    </div>
                    <div className="flex flex-col gap-2">
                      {Object.values(rData.classes).map((cls) => (
                        <div
                          key={cls.class_id}
                          className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs space-y-1.5"
                        >
                          {/* Class Name & Total for this Room */}
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800">{cls.class_name}</span>
                            <span className="font-bold font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md text-[11px] border border-slate-200">
                              Total: {cls.total}
                            </span>
                          </div>

                          {/* Stream-specific Counts */}
                          {cls.has_streams ? (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {Object.entries(cls.streams).map(([stName, count]) => (
                                <span
                                  key={stName}
                                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50/80 border border-indigo-200 px-2 py-0.5 text-[10.5px] font-medium text-indigo-900"
                                >
                                  <Layers size={11} className="text-indigo-600" />
                                  <span>{stName}:</span>
                                  <b className="font-mono font-bold text-indigo-950">{count}</b>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="text-[10px] text-slate-400 italic">
                              General (No Stream)
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";