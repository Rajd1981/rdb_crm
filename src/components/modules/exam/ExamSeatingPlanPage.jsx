import React, { useState, useEffect } from "react";
import {
  Shuffle,
  DoorOpen,
  Armchair,
  Printer,
  ShieldCheck,
  Plus,
  Trash2,
  Users,
  Layers,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ExamSeatingPlanPage({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Master Data
  const [exams, setExams] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [configuredExamClasses, setConfiguredExamClasses] = useState([]);

  // Selections
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [selectedRooms, setSelectedRooms] = useState([]);

  // New Room Form Modal
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [newRoom, setNewRoom] = useState({ room_name: "", bench_count: 20, students_per_bench: 2 });

  // Grid Results
  const [seatingPlan, setSeatingPlan] = useState([]);
  const [viewRoomFilter, setViewRoomFilter] = useState("all");
  const [search, setSearch] = useState("");

  // States
  const [loading, setLoading] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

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
        setConfiguredExamClasses(data.configured_exam_classes || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to connect to Seating Plan API." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetadata();
  }, [branchId, sessionId]);

  // Auto-select classes configured for the chosen exam
  useEffect(() => {
    if (!selectedExamId) {
      setSelectedClasses([]);
      return;
    }
    const matchingClassIds = configuredExamClasses
      .filter((item) => String(item.exam_id) === String(selectedExamId))
      .map((item) => item.class_id);

    if (matchingClassIds.length > 0) {
      setSelectedClasses(matchingClassIds);
    } else {
      // If none explicitly tagged, select all available
      setSelectedClasses(classes.map((c) => c.id));
    }
  }, [selectedExamId, configuredExamClasses, classes]);

  const loadSeatingPlan = async () => {
    if (!selectedExamId) return;
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/exam_seating_plan.php?action=get_seating_plan&branch_id=${branchId}&session_id=${sessionId}&exam_id=${selectedExamId}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setSeatingPlan(data.data || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load generated plan." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedExamId) {
      loadSeatingPlan();
    } else {
      setSeatingPlan([]);
    }
  }, [selectedExamId]);

  // Anti-Cheating Shuffle Execution
  const handleShuffle = async () => {
    if (!selectedExamId) {
      alert("Please select an Exam.");
      return;
    }
    if (selectedClasses.length === 0) {
      alert("Please check at least one Class to seat.");
      return;
    }
    if (selectedRooms.length === 0) {
      alert("Please check at least one Room to allocate.");
      return;
    }

    setShuffling(true);
    setFeedback({ type: "", message: "" });

    try {
      const res = await fetch(`${API_BASE_URL}/exam_seating_plan.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "shuffle_students",
          branch_id: branchId,
          session_id: sessionId,
          exam_id: selectedExamId,
          class_ids: selectedClasses,
          room_ids: selectedRooms,
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadSeatingPlan();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Shuffling process failed." });
    } finally {
      setShuffling(false);
    }
  };

  // Add Room
  const handleSaveRoom = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE_URL}/exam_seating_plan.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "save_room",
          branch_id: branchId,
          session_id: sessionId,
          ...newRoom,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setShowRoomModal(false);
        setNewRoom({ room_name: "", bench_count: 20, students_per_bench: 2 });
        loadMetadata();
      } else {
        alert(data.message);
      }
    } catch {
      alert("Failed to save room.");
    }
  };

  // Print Seating Chart
  const handlePrintChart = () => {
    const printWindow = window.open("", "_blank");
    const activeExam = exams.find((e) => String(e.id) === String(selectedExamId));

    const groupedByRoom = {};
    seatingPlan.forEach((row) => {
      if (viewRoomFilter === "all" || String(row.room_id) === String(viewRoomFilter)) {
        groupedByRoom[row.room_name] = groupedByRoom[row.room_name] || [];
        groupedByRoom[row.room_name].push(row);
      }
    });

    const html = `
      <html>
        <head>
          <title>Exam Seating Plan Chart</title>
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #1e293b; }
            .header { text-align: center; margin-bottom: 12px; }
            h2 { margin: 0; font-size: 16px; text-transform: uppercase; }
            h3 { margin: 3px 0; color: #475569; font-size: 12px; }
            .room-card { margin-bottom: 24px; page-break-after: always; }
            .room-title { font-size: 13px; font-weight: bold; background: #e2e8f0; padding: 6px 10px; border-radius: 4px; margin-bottom: 6px; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
            th, td { border: 1px solid #475569; padding: 5px 8px; text-align: center; }
            th { background: #f1f5f9; font-weight: bold; }
            .left { text-align: left; }
            .bench-cell { background: #f8fafc; font-weight: bold; }
          </style>
        </head>
        <body>
          ${Object.keys(groupedByRoom).map((rName) => `
            <div class="room-card">
              <div class="header">
                <h2>${activeExam?.exam_name || "EXAMINATION"}</h2>
                <h3>ANTI-CHEATING SEATING ARRANGEMENT</h3>
                <p>Session: <b>${activeSession?.session_name || ""}</b> &bull; Door Notice Chart</p>
              </div>
              <div class="room-title">ROOM: ${rName} (Total Candidates:${groupedByRoom[rName].length})</div>
              <table>
                <thead>
                  <tr>
                    <th style="width: 55px;">Bench</th>
                    <th style="width: 45px;">Seat</th>
                    <th style="width: 60px;">Roll No</th>
                    <th class="left">Student Name</th>
                    <th>Class</th>
                    <th>Reg No</th>
                  </tr>
                </thead>
                <tbody>
                  ${groupedByRoom[rName].map((item) => `
                    <tr>
                      <td class="bench-cell">Bench #${item.bench_number}</td>
                      <td>Seat ${item.seat_position}</td>
                      <td><b>${item.roll_no || "—"}</b></td>
                      <td class="left"><b>${item.student_name}</b></td>
                      <td><b>${item.class_name}</b></td>
                      <td>${item.reg_no || "—"}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          `).join("")}
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 350);
  };

  const filteredSeats = seatingPlan.filter((s) => {
    const matchRoom = viewRoomFilter === "all" || String(s.room_id) === String(viewRoomFilter);
    const matchSearch =
      s.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      s.roll_no?.toString().includes(search) ||
      s.class_name?.toLowerCase().includes(search.toLowerCase()) ||
      s.room_name?.toLowerCase().includes(search.toLowerCase());
    return matchRoom && matchSearch;
  });

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 font-sans text-slate-800">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs shadow-xs ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Control Setup Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#151b28] text-white">
              <Armchair size={16} />
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Exam Seating Plan & Anti-Cheating Allocator
              </h2>
              <p className="text-[10px] text-slate-400">
                Interleaves students from different classes across adjacent seats to eliminate cheating
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRoomModal(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Plus size={13} />
              <span>Add / Configure Room</span>
            </button>

            {/* <button
              type="button"
              onClick={handlePrintChart}
              disabled={seatingPlan.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40"
            >
              <Printer size={13} />
              <span>Print Door Notice</span>
            </button> */}

            <button
              type="button"
              onClick={handleShuffle}
              disabled={shuffling || !selectedExamId || selectedClasses.length === 0 || selectedRooms.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 shadow-sm transition-colors cursor-pointer disabled:opacity-40"
            >
              {shuffling ? <Loader2 size={14} className="animate-spin" /> : <Shuffle size={14} />}
              <span>Shuffle Students (Anti-Cheating)</span>
            </button>
          </div>
        </div>

        {/* Form Criteria */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* 1. Exam Selection */}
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

          {/* 2. Multi-Class Checklist */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">2. Include Classes *</label>
              <button
                type="button"
                onClick={() =>
                  setSelectedClasses(
                    selectedClasses.length === classes.length ? [] : classes.map((c) => c.id)
                  )
                }
                className="text-[10px] text-indigo-600 font-bold hover:underline"
              >
                {selectedClasses.length === classes.length ? "Deselect All" : "Select All"}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 border border-slate-200 rounded-xl bg-slate-50/50">
              {classes.map((cls) => {
                const checked = selectedClasses.includes(cls.id);
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() =>
                      setSelectedClasses((prev) =>
                        checked ? prev.filter((id) => id !== cls.id) : [...prev, cls.id]
                      )
                    }
                    className={`px-2 py-0.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      checked
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {cls.class_name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Rooms Checklist */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">3. Allocate Rooms *</label>
              <button
                type="button"
                onClick={() =>
                  setSelectedRooms(
                    selectedRooms.length === rooms.length ? [] : rooms.map((r) => r.id)
                  )
                }
                className="text-[10px] text-indigo-600 font-bold hover:underline"
              >
                {selectedRooms.length === rooms.length ? "Deselect All" : "Select All"}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 border border-slate-200 rounded-xl bg-slate-50/50">
              {rooms.map((rm) => {
                const checked = selectedRooms.includes(rm.id);
                const capacity = Number(rm.bench_count) * Number(rm.students_per_bench);
                return (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() =>
                      setSelectedRooms((prev) =>
                        checked ? prev.filter((id) => id !== rm.id) : [...prev, rm.id]
                      )
                    }
                    className={`px-2 py-0.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      checked
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {rm.room_name} ({capacity} seats)
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Seating Matrix Sheet */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col min-h-0">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 px-4 py-2 bg-slate-50/70 gap-2">
          <div className="flex items-center gap-3">
            <div className="relative w-64">
              <Search className="absolute left-3 top-2 text-slate-400" size={13} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, roll, room..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1 text-xs outline-none focus:border-[#151b28]"
              />
            </div>

            <select
              value={viewRoomFilter}
              onChange={(e) => setViewRoomFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="all">All Rooms View</option>
              {rooms.map((rm) => (
                <option key={rm.id} value={rm.id}>
                  {rm.room_name}
                </option>
              ))}
            </select>
          </div>

          <div className="text-[11px] text-slate-500 font-medium">
            Seated: <b>{filteredSeats.length} Students</b> &bull; Rooms: <b>{rooms.length}</b>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <table className="w-full border-collapse text-xs text-left">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 w-28">Room</th>
                <th className="py-2.5 px-3 w-28 text-center">Bench #</th>
                <th className="py-2.5 px-3 w-24 text-center">Seat Pos</th>
                <th className="py-2.5 px-3 w-20 text-center">Roll No</th>
                <th className="py-2.5 px-4">Student Name</th>
                <th className="py-2.5 px-3 w-28">Class</th>
                <th className="py-2.5 px-3 w-32 font-mono">Reg / SR No</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#151b28]" />
                    <span>Loading seating arrangements...</span>
                  </td>
                </tr>
              ) : !selectedExamId ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    Please select an Exam above to view or generate its seating plan.
                  </td>
                </tr>
              ) : filteredSeats.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    No seating plan generated yet. Select your classes and rooms, then click <b>"Shuffle Students (Anti-Cheating)"</b>.
                  </td>
                </tr>
              ) : (
                filteredSeats.map((seat, i) => (
                  <tr key={seat.id || i} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2 px-4 font-bold text-slate-900 bg-slate-50/40">
                      {seat.room_name}
                    </td>
                    <td className="py-2 px-3 text-center font-mono font-bold text-indigo-700">
                      Bench #{seat.bench_number}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-200">
                        Seat {seat.seat_position}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center font-mono font-bold text-slate-800">
                      {seat.roll_no || "—"}
                    </td>
                    <td className="py-2 px-4 font-bold text-slate-800">
                      {seat.student_name}
                    </td>
                    <td className="py-2 px-3">
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10.5px] font-bold text-indigo-700 border border-indigo-200">
                        {seat.class_name}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                      {seat.sr_no || seat.reg_no}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add Room */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Add Exam Room
              </h3>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveRoom} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Room Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hall 1, Room 102"
                  value={newRoom.room_name}
                  onChange={(e) => setNewRoom({ ...newRoom, room_name: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Number of Benches *</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  value={newRoom.bench_count}
                  onChange={(e) => setNewRoom({ ...newRoom, bench_count: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Students per Bench *</label>
                <input
                  type="number"
                  min="1"
                  max="4"
                  required
                  value={newRoom.students_per_bench}
                  onChange={(e) => setNewRoom({ ...newRoom, students_per_bench: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRoomModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Save Room
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";