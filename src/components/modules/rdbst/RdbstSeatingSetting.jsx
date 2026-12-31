import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  DoorOpen, Shuffle, Search, RefreshCw, Printer, CheckCircle2, Clock,
  Users, Building2, Loader2, Save, RotateCcw, X, AlertCircle, Download,
  Plus, Trash2, LayoutGrid, Table as TableIcon, ShieldCheck, StickyNote
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const CLASS_BADGE_COLORS = [
  'bg-blue-50 text-blue-700 border-blue-200',
  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'bg-purple-50 text-purple-700 border-purple-200',
  'bg-amber-50 text-amber-800 border-amber-200',
  'bg-rose-50 text-rose-700 border-rose-200',
  'bg-cyan-50 text-cyan-700 border-cyan-200',
  'bg-indigo-50 text-indigo-700 border-indigo-200',
  'bg-teal-50 text-teal-700 border-teal-200'
];

export default function RdbstSeatingPlan({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [candidates, setCandidates] = useState([]);
  const [branchInfo, setBranchInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [bannerMsg, setBannerMsg] = useState(null);

  // Room Configuration
  const [rooms, setRooms] = useState([
    { id: 1, room_name: 'Room-1', capacity: 30 },
    { id: 2, room_name: 'Room-2', capacity: 30 },
    { id: 3, room_name: 'Room-3', capacity: 30 }
  ]);
  const [seatsPerBench, setSeatsPerBench] = useState(2);
  const [seatFormat, setSeatFormat] = useState('BENCH_POS');
  const [onlyWithRoll, setOnlyWithRoll] = useState(true);

  // View & Filters
  const [viewMode, setViewMode] = useState('GRID'); // GRID | TABLE
  const [selectedRoomTab, setSelectedRoomTab] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');

  // Inline Edits
  const [rowEdits, setRowEdits] = useState({});
  const [savingRowId, setSavingRowId] = useState(null);

  // 1. Fetch Candidates & Current Seating
  const fetchSeating = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_seating_action.php?action=get_seating&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const list = json.data || [];
        setCandidates(list);
        if (json.branch_info) setBranchInfo(json.branch_info);

        const edits = {};
        list.forEach((c) => {
          edits[c.id] = {
            room_no: c.room_no || '',
            seat_no: c.seat_no || ''
          };
        });
        setRowEdits(edits);
      }
    } catch (err) {
      console.error('Failed to fetch seating plan:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchSeating();
  }, [fetchSeating]);

  // Room List Helpers
  const addRoom = () => {
    const nextIdx = rooms.length + 1;
    setRooms((prev) => [
      ...prev,
      { id: Date.now(), room_name: `Room-${nextIdx}`, capacity: 30 }
    ]);
  };

  const updateRoom = (id, field, value) => {
    setRooms((prev) =>
      prev.map((rm) => (rm.id === id ? { ...rm, [field]: value } : rm))
    );
  };

  const removeRoom = (id) => {
    setRooms((prev) => prev.filter((rm) => rm.id !== id));
  };

  const totalRoomCapacity = useMemo(
    () => rooms.reduce((sum, r) => sum + (Number(r.capacity) || 0), 0),
    [rooms]
  );

  // 2. Generate Anti-Cheating Shuffled Seating
  const handleGenerateSeating = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_seating_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'generate_seating',
          branch_id: branchId,
          session_id: sessionId,
          rooms,
          seats_per_bench: Number(seatsPerBench) || 2,
          seat_format: seatFormat,
          only_with_roll: onlyWithRoll
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        setSelectedRoomTab('ALL');
        await fetchSeating();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to generate seating plan.' });
      }
    } catch (err) {
      setBannerMsg({ type: 'error', text: 'Network error while generating seating.' });
    } finally {
      setProcessing(false);
    }
  };

  // 3. Manual Single Seat Save
  const handleSaveSingleSeat = async (studentId) => {
    const edit = rowEdits[studentId];
    if (!edit) return;

    setSavingRowId(studentId);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_seating_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'update_single_seat',
          branch_id: branchId,
          session_id: sessionId,
          student_id: studentId,
          room_no: edit.room_no,
          seat_no: edit.seat_no
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchSeating();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to update seat.' });
      }
    } catch (err) {
      setBannerMsg({ type: 'error', text: 'Network error saving seat.' });
    } finally {
      setSavingRowId(null);
    }
  };

  // 4. Clear All Seating
  const handleClearSeating = async () => {
    if (!window.confirm('Clear all room and seat allotments for this branch?')) return;
    setProcessing(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_seating_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'clear_seating',
          branch_id: branchId,
          session_id: sessionId
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchSeating();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to clear seating.' });
      }
    } catch (err) {
      setBannerMsg({ type: 'error', text: 'Network error clearing seating.' });
    } finally {
      setProcessing(false);
    }
  };

  // Class color mapping helper
  const classColorMap = useMemo(() => {
    const map = {};
    let idx = 0;
    candidates.forEach((c) => {
      const cid = String(c.class_id ?? '0');
      if (!map[cid]) {
        map[cid] = CLASS_BADGE_COLORS[idx % CLASS_BADGE_COLORS.length];
        idx++;
      }
    });
    return map;
  }, [candidates]);

  const uniqueClasses = useMemo(() => {
    const map = new Map();
    candidates.forEach((c) => {
      if (c.class_id !== null && c.class_id !== undefined) {
        map.set(String(c.class_id), c.class_name || `Class #${c.class_id}`);
      }
    });
    return Array.from(map.entries());
  }, [candidates]);

  const allottedRooms = useMemo(() => {
    const set = new Set();
    candidates.forEach((c) => {
      if (c.room_no && String(c.room_no).trim() !== '') {
        set.add(String(c.room_no).trim());
      }
    });
    return Array.from(set);
  }, [candidates]);

  const filteredCandidates = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return candidates.filter((c) => {
      const matchRoom =
        selectedRoomTab === 'ALL' ||
        (selectedRoomTab === 'UNASSIGNED' && !c.room_no) ||
        String(c.room_no || '').trim() === selectedRoomTab;

      const matchClass = classFilter === 'ALL' || String(c.class_id) === String(classFilter);

      const matchSearch =
        !q ||
        c.roll_no?.toLowerCase().includes(q) ||
        c.registration_no?.toLowerCase().includes(q) ||
        c.student_name?.toLowerCase().includes(q) ||
        c.father_name?.toLowerCase().includes(q) ||
        String(c.room_no || '').toLowerCase().includes(q) ||
        String(c.seat_no || '').toLowerCase().includes(q);

      return matchRoom && matchClass && matchSearch;
    });
  }, [candidates, selectedRoomTab, classFilter, searchTerm]);

  // Group allotted candidates by Room for Grid View & Printing
  const groupedByRoom = useMemo(() => {
    const groups = {};
    filteredCandidates.forEach((c) => {
      if (!c.room_no) return;
      const rKey = String(c.room_no).trim();
      if (!groups[rKey]) groups[rKey] = [];
      groups[rKey].push(c);
    });
    return groups;
  }, [filteredCandidates]);

  const stats = useMemo(() => {
    const total = candidates.length;
    const withRoll = candidates.filter((c) => c.roll_no && String(c.roll_no).trim() !== '').length;
    const seated = candidates.filter((c) => c.room_no && String(c.room_no).trim() !== '').length;
    const unseated = total - seated;
    return { total, withRoll, seated, unseated };
  }, [candidates]);

  // 5. Export Seating CSV
  const handleExportCsv = () => {
    if (filteredCandidates.length === 0) return;
    const headers = ['Room No', 'Seat No', 'Roll No', 'Registration No', 'Student Name', 'Father Name', 'Class', 'WhatsApp'];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredCandidates.map((c) => [
      c.room_no || 'Unassigned',
      c.seat_no || '',
      c.roll_no || 'Pending',
      c.registration_no,
      c.student_name,
      c.father_name || '',
      c.class_name,
      c.whatsapp_no || ''
    ].map(escapeCsv).join(','));

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `RDBST_AntiCheating_Seating_Branch_${branchId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 6. Print Room-Wise Seating & Attendance Chart
  const handlePrintRoomChart = () => {
    const roomKeys = Object.keys(groupedByRoom);
    if (roomKeys.length === 0) {
      alert('No seated candidates available to print.');
      return;
    }

    const win = window.open('', '_blank', 'width=950,height=850');
    if (!win) {
      alert('Please allow pop-ups to print.');
      return;
    }

    const branchTitle = branchInfo?.branch_name || `RDB Educational Group (Branch #${branchId})`;
    const sessionLabel = activeSession?.session_name || '';

    const pagesHtml = roomKeys
      .map((rName) => {
        const list = groupedByRoom[rName];
        const rows = list
          .map(
            (c, i) => `
            <tr>
              <td style="text-align:center;">${i + 1}</td>
              <td style="font-family:monospace; font-weight:800; text-align:center;">${c.seat_no || '—'}</td>
              <td style="font-family:monospace; font-weight:800;">${c.roll_no || '—'}</td>
              <td style="font-family:monospace;">${c.registration_no}</td>
              <td style="font-weight:700;">${c.student_name}</td>
              <td>${c.father_name || '—'}</td>
              <td>${c.class_name}</td>
              <td style="height:26px;"></td>
            </tr>
          `
          )
          .join('');

        return `
          <div class="room-page">
            <div class="hdr">
              <h2>${branchTitle}</h2>
              <p>RDB Scholarship Test (RDBST) ${sessionLabel ? `• Session ${sessionLabel}` : ''}</p>
              <div class="room-tag">ROOM: ${rName}  |  TOTAL CANDIDATES: ${list.length}</div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width:28px; text-align:center;">#</th>
                  <th style="text-align:center;">Seat No</th>
                  <th>Roll No</th>
                  <th>Reg No</th>
                  <th>Candidate Name</th>
                  <th>Father's Name</th>
                  <th>Class</th>
                  <th style="width:110px;">Candidate Sign</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="invig">
              <div>Invigilator 1 Signature</div>
              <div>Invigilator 2 Signature</div>
              <div>Exam Controller</div>
            </div>
          </div>
        `;
      })
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Room-Wise Seating & Attendance</title>
          <style>
            @page { size: A4; margin: 12mm; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; }
            .room-page { page-break-after: always; }
            .room-page:last-child { page-break-after: auto; }
            .hdr { text-align: center; border-bottom: 2px solid #17264A; padding-bottom: 8px; margin-bottom: 10px; }
            .hdr h2 { margin: 0; color: #17264A; text-transform: uppercase; font-size: 16px; }
            .hdr p { margin: 3px 0; color: #475569; font-weight: 600; }
            .room-tag { display: inline-block; margin-top: 4px; padding: 4px 14px; background: #17264A; color: #f2a900; font-weight: 800; border-radius: 999px; font-size: 11px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #94a3b8; padding: 5px 7px; text-align: left; }
            th { background: #17264A; color: #ffffff; font-size: 10px; text-transform: uppercase; }
            .invig { display: flex; justify-content: space-between; margin-top: 38px; font-weight: 700; color: #334155; }
          </style>
        </head>
        <body>${pagesHtml}<script>window.onload = function() { window.print(); };</script></body>
      </html>
    `);
    win.document.close();
  };

  // 7. Print Cuttable Desk Stickers
  const handlePrintDeskSlips = () => {
    const seatedList = filteredCandidates.filter((c) => c.room_no && c.seat_no);
    if (seatedList.length === 0) {
      alert('No seated candidates available to print desk slips.');
      return;
    }

    const win = window.open('', '_blank', 'width=950,height=850');
    if (!win) {
      alert('Please allow pop-ups to print desk slips.');
      return;
    }

    const stickersHtml = seatedList
      .map(
        (c) => `
        <div class="slip">
          <div class="slip-top">
            <span class="room">${c.room_no}</span>
            <span class="seat">SEAT: ${c.seat_no}</span>
          </div>
          <div class="roll">${c.roll_no || c.registration_no}</div>
          <div class="name">${c.student_name}</div>
          <div class="meta">${c.class_name} • Reg: ${c.registration_no}</div>
        </div>
      `
      )
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Desk Slips</title>
          <style>
            @page { size: A4; margin: 10mm; }
            body { font-family: Arial, sans-serif; margin: 0; }
            .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
            .slip { border: 1.5px dashed #475569; border-radius: 8px; padding: 10px; page-break-inside: avoid; }
            .slip-top { display: flex; justify-content: space-between; font-size: 11px; font-weight: 800; color: #17264A; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 6px; }
            .seat { background: #17264A; color: #f2a900; padding: 1px 6px; border-radius: 4px; }
            .roll { font-family: monospace; font-size: 15px; font-weight: 900; color: #0f172a; }
            .name { font-size: 12px; font-weight: 800; text-transform: uppercase; margin: 2px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .meta { font-size: 10px; color: #475569; font-weight: 600; }
          </style>
        </head>
        <body><div class="grid">${stickersHtml}</div><script>window.onload = function() { window.print(); };</script></body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Anti-Cheating Seating Plan</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Randomly shuffles candidates and interleaves classes so adjacent seats never share the same class
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredCandidates.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintDeskSlips}
            disabled={stats.seated === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold transition cursor-pointer disabled:opacity-50"
          >
            <StickyNote size={13} />
            <span>Print Desk Slips</span>
          </button>

          <button
            type="button"
            onClick={handlePrintRoomChart}
            disabled={stats.seated === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] hover:bg-slate-800 text-white font-bold transition cursor-pointer disabled:opacity-50"
          >
            <Printer size={13} />
            <span>Print Room Charts</span>
          </button>

          <button
            type="button"
            onClick={fetchSeating}
            disabled={loading}
            className="p-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{bannerMsg.text}</span>
          </div>
          <button onClick={() => setBannerMsg(null)} className="opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Total Applicants</span>
            <span className="text-lg font-bold text-slate-800">{stats.total}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
            <Users size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-blue-600 block">Configured Seat Capacity</span>
            <span className="text-lg font-bold font-mono text-blue-700">{totalRoomCapacity}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
            <DoorOpen size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-emerald-600 block">Seated Candidates</span>
            <span className="text-lg font-bold font-mono text-emerald-700">{stats.seated}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-amber-600 block">Unassigned Seats</span>
            <span className="text-lg font-bold font-mono text-amber-700">{stats.unseated}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
            <Clock size={18} />
          </div>
        </div>
      </div>

      {/* Rooms & Anti-Cheating Shuffle Generator Panel */}
      <form
        onSubmit={handleGenerateSeating}
        className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xs font-bold text-slate-900">Exam Rooms & Anti-Cheating Shuffler</h3>
            <p className="text-[10.5px] text-slate-500">
              Define exam rooms and capacities—candidates are shuffled within each class and interleaved across classes
            </p>
          </div>
          <button
            type="button"
            onClick={addRoom}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
          >
            <Plus size={13} /> Add Exam Room
          </button>
        </div>

        {/* Room Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {rooms.map((rm) => (
            <div key={rm.id} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/70 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <input
                  type="text"
                  value={rm.room_name}
                  onChange={(e) => updateRoom(rm.id, 'room_name', e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 outline-none"
                  placeholder="Room Name"
                />
                {rooms.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRoom(rm.id)}
                    className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                    title="Remove Room"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold text-slate-500 uppercase">Seats:</span>
                <input
                  type="number"
                  min="1"
                  value={rm.capacity}
                  onChange={(e) => updateRoom(rm.id, 'capacity', e.target.value)}
                  className="w-20 bg-white border border-slate-200 rounded-lg px-2 py-1 font-mono font-bold text-right text-slate-900 outline-none"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Shuffle Options & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="text-[10.5px] font-bold text-slate-600 uppercase">Seat Number Style:</span>
              <select
                value={seatFormat}
                onChange={(e) => setSeatFormat(e.target.value)}
                className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-slate-50 outline-none cursor-pointer"
              >
                <option value="BENCH_POS">Bench & Side (B01-L, B01-R)</option>
                <option value="SEQUENTIAL_S">Sequential Seat (S-01, S-02)</option>
              </select>
            </div>

            {seatFormat === 'BENCH_POS' && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] font-bold text-slate-600 uppercase">Students / Bench:</span>
                <select
                  value={seatsPerBench}
                  onChange={(e) => setSeatsPerBench(Number(e.target.value))}
                  className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-slate-50 outline-none cursor-pointer"
                >
                  <option value={1}>1 per Bench (B01)</option>
                  <option value={2}>2 per Bench (B01-L, B01-R)</option>
                  <option value={3}>3 per Bench (B01-L, M, R)</option>
                </select>
              </div>
            )}

            <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
              <input
                type="checkbox"
                checked={onlyWithRoll}
                onChange={(e) => setOnlyWithRoll(e.target.checked)}
                className="rounded border-slate-300 text-[#17264A]"
              />
              <span>Only Seat Candidates with Allotted Roll Numbers ({stats.withRoll})</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearSeating}
              disabled={processing || stats.seated === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition cursor-pointer disabled:opacity-40"
            >
              <RotateCcw size={13} />
              <span>Clear Seating</span>
            </button>

            <button
              type="submit"
              disabled={processing || stats.total === 0}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              {processing ? <Loader2 size={14} className="animate-spin" /> : <Shuffle size={14} />}
              <span>Shuffle & Generate Seating</span>
            </button>
          </div>
        </div>
      </form>

      {/* Room Tabs, Search & View Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Room Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedRoomTab('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                selectedRoomTab === 'ALL'
                  ? 'bg-[#17264A] text-[#f2a900]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Rooms ({stats.seated})
            </button>

            {allottedRooms.map((rName) => (
              <button
                key={rName}
                type="button"
                onClick={() => setSelectedRoomTab(rName)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedRoomTab === rName
                    ? 'bg-[#17264A] text-[#f2a900]'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {rName}
              </button>
            ))}

            {stats.unseated > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedRoomTab('UNASSIGNED');
                  setViewMode('TABLE');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedRoomTab === 'UNASSIGNED'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                Unassigned ({stats.unseated})
              </button>
            )}
          </div>

          {/* Search, Class Filter & View Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 w-56">
              <Search size={13} className="text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Search roll, name, seat..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold outline-none"
              />
              {searchTerm && (
                <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600">
                  <X size={12} />
                </button>
              )}
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
            >
              <option value="ALL">All Classes</option>
              {uniqueClasses.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('GRID')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'GRID' ? 'bg-white text-[#17264A] shadow-2xs' : 'text-slate-500'
                }`}
              >
                <LayoutGrid size={13} />
                <span>Room Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('TABLE')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'TABLE' ? 'bg-white text-[#17264A] shadow-2xs' : 'text-slate-500'
                }`}
              >
                <TableIcon size={13} />
                <span>Edit Table</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CONTENT AREA: VISUAL ROOM GRID OR EDITABLE TABLE */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-20 text-center text-slate-400 shadow-xs">
          <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
          <p>Loading seating arrangement...</p>
        </div>
      ) : viewMode === 'GRID' && selectedRoomTab !== 'UNASSIGNED' ? (
        Object.keys(groupedByRoom).length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl py-20 text-center text-slate-400 shadow-xs">
            <DoorOpen size={32} className="mx-auto mb-2 opacity-40" />
            <p>No rooms assigned yet. Configure your rooms above and click “Shuffle & Generate Seating”.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(groupedByRoom).map(([rName, roomStudents]) => (
              <div key={rName} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-xl bg-[#17264A] text-[#f2a900] font-extrabold text-xs">
                      {rName}
                    </span>
                    <span className="text-xs font-bold text-slate-600">
                      {roomStudents.length} Candidates Seated
                    </span>
                  </div>
                  <span className="text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    Anti-Cheating Interleaved
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
                  {roomStudents.map((stu) => {
                    const badgeStyle = classColorMap[String(stu.class_id ?? '0')] || CLASS_BADGE_COLORS[0];
                    return (
                      <div
                        key={stu.id}
                        className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/60 hover:bg-white hover:shadow-xs transition space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-md bg-[#17264A] text-white font-mono font-bold text-[10.5px]">
                            {stu.seat_no}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}>
                            {stu.class_name}
                          </span>
                        </div>
                        <div className="font-mono font-extrabold text-slate-900 text-xs pt-0.5">
                          {stu.roll_no || stu.registration_no}
                        </div>
                        <div className="font-bold text-slate-800 truncate" title={stu.student_name}>
                          {stu.student_name}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          F: {stu.father_name || '—'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* EDITABLE TABLE VIEW */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
          {filteredCandidates.length === 0 ? (
            <div className="py-20 text-center text-slate-400">
              <DoorOpen size={32} className="mx-auto mb-2 opacity-40" />
              <p>No candidates match your filter criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                  <th className="py-3 px-3.5 w-10 text-center">#</th>
                  <th className="py-3 px-3.5">Roll & Reg No</th>
                  <th className="py-3 px-3.5">Candidate</th>
                  <th className="py-3 px-3.5">Class</th>
                  <th className="py-3 px-3.5 w-36">Room No</th>
                  <th className="py-3 px-3.5 w-36">Seat No</th>
                  <th className="py-3 px-3.5 text-center w-24">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCandidates.map((c, idx) => {
                  const edit = rowEdits[c.id] || { room_no: '', seat_no: '' };
                  const isDirty =
                    edit.room_no !== (c.room_no || '') ||
                    edit.seat_no !== (c.seat_no || '');
                  const badgeStyle = classColorMap[String(c.class_id ?? '0')] || CLASS_BADGE_COLORS[0];

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">
                          {c.roll_no || <span className="text-amber-600">Roll Pending</span>}
                        </div>
                        <div className="text-[10.5px] font-mono text-slate-500">{c.registration_no}</div>
                      </td>

                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <div className="font-bold text-slate-900">{c.student_name}</div>
                        <div className="text-[10.5px] text-slate-500">F: {c.father_name || '—'}</div>
                      </td>

                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${badgeStyle}`}>
                          {c.class_name}
                        </span>
                      </td>

                      <td className="py-2.5 px-3.5">
                        <input
                          type="text"
                          placeholder="Unassigned"
                          value={edit.room_no}
                          onChange={(e) =>
                            setRowEdits((prev) => ({
                              ...prev,
                              [c.id]: { ...edit, room_no: e.target.value }
                            }))
                          }
                          className="w-32 border border-slate-200 rounded-lg px-2.5 py-1 font-mono font-bold text-slate-800 bg-white outline-none"
                        />
                      </td>

                      <td className="py-2.5 px-3.5">
                        <input
                          type="text"
                          placeholder="Seat"
                          value={edit.seat_no}
                          onChange={(e) =>
                            setRowEdits((prev) => ({
                              ...prev,
                              [c.id]: { ...edit, seat_no: e.target.value }
                            }))
                          }
                          className="w-32 border border-slate-200 rounded-lg px-2.5 py-1 font-mono font-bold text-slate-800 bg-white outline-none"
                        />
                      </td>

                      <td className="py-2.5 px-3.5 text-center">
                        <button
                          type="button"
                          disabled={!isDirty || savingRowId === c.id}
                          onClick={() => handleSaveSingleSeat(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#17264A] text-white text-[11px] font-bold hover:bg-slate-800 transition cursor-pointer disabled:opacity-30"
                        >
                          {savingRowId === c.id ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Save size={12} />
                          )}
                          <span>Save</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}