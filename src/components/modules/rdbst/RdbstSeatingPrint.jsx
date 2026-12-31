import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Printer, RefreshCw, DoorOpen, Users, ClipboardCheck,
  StickyNote, FileSpreadsheet, Building2, Loader2, Search, X
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function RdbstSeatingPrint({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [seatedStudents, setSeatedStudents] = useState([]);
  const [branchInfo, setBranchInfo] = useState(null);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  // Print & Preview Controls
  const [selectedRoom, setSelectedRoom] = useState('ALL');
  const [previewTab, setPreviewTab] = useState('DOOR_LIST'); // DOOR_LIST | ATTENDANCE | DESK_SLIPS
  const [includePhotosInAttendance, setIncludePhotosInAttendance] = useState(true);
  const [examDateLabel, setExamDateLabel] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Resolve Photo URL safely
  const getPhotoUrl = useCallback((photoPath) => {
    if (!photoPath) return null;
    if (
      photoPath.startsWith('http://') ||
      photoPath.startsWith('https://') ||
      photoPath.startsWith('data:')
    ) {
      return photoPath;
    }
    const cleanBase = API_BASE_URL.replace(/\/+$/, '');
    const cleanPath = photoPath.replace(/^\/+/, '');
    try {
      return new URL(`../../${cleanPath}`, `${cleanBase}/`).href;
    } catch {
      return `${cleanBase}/../../${cleanPath}`;
    }
  }, []);

  // Fetch Seated Data
  const fetchPrintData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_seating_print_action.php?action=get_print_data&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setSeatedStudents(json.data || []);
        if (json.branch_info) setBranchInfo(json.branch_info);
        if (json.session_info) setSessionInfo(json.session_info);
      }
    } catch (err) {
      console.error('Failed to fetch seating print data:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchPrintData();
  }, [fetchPrintData]);

  // Distinct Rooms
  const roomNames = useMemo(() => {
    const set = new Set();
    seatedStudents.forEach((s) => {
      if (s.room_no && String(s.room_no).trim() !== '') {
        set.add(String(s.room_no).trim());
      }
    });
    return Array.from(set);
  }, [seatedStudents]);

  // Filtered Students
  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return seatedStudents.filter((s) => {
      const matchRoom =
        selectedRoom === 'ALL' || String(s.room_no || '').trim() === selectedRoom;
      const matchSearch =
        !q ||
        s.roll_no?.toLowerCase().includes(q) ||
        s.registration_no?.toLowerCase().includes(q) ||
        s.student_name?.toLowerCase().includes(q) ||
        s.father_name?.toLowerCase().includes(q) ||
        String(s.seat_no || '').toLowerCase().includes(q);
      return matchRoom && matchSearch;
    });
  }, [seatedStudents, selectedRoom, searchTerm]);

  // Group by Room
  const roomsGrouped = useMemo(() => {
    const map = {};
    filteredStudents.forEach((s) => {
      const rKey = String(s.room_no).trim();
      if (!map[rKey]) map[rKey] = [];
      map[rKey].push(s);
    });
    return map;
  }, [filteredStudents]);

  const branchTitle = branchInfo?.branch_name || `RDB Educational Group (Branch #${branchId})`;
  const sessionLabel = activeSession?.session_name || sessionInfo?.session_name || '';

  // Helper: Class-wise summary string for a room
  const getRoomClassSummary = (list) => {
    const counts = {};
    list.forEach((s) => {
      const cls = s.class_name || 'N/A';
      counts[cls] = (counts[cls] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([cls, cnt]) => `${cls}: ${cnt}`)
      .join('  |  ');
  };

  // =========================================================================
  // 1. PRINT ROOM-WISE DOOR / CLASS LIST
  // =========================================================================
  const handlePrintDoorList = (onlyRoom = null) => {
    const targetRooms = onlyRoom
      ? { [onlyRoom]: roomsGrouped[onlyRoom] || [] }
      : roomsGrouped;
    const keys = Object.keys(targetRooms).filter((k) => targetRooms[k].length > 0);

    if (keys.length === 0) {
      alert('No seated candidates available to print.');
      return;
    }

    const win = window.open('', '_blank', 'width=950,height=850');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print.');
      return;
    }

    const pagesHtml = keys
      .map((rName) => {
        const list = targetRooms[rName];
        const rows = list
          .map(
            (c, i) => `
            <tr>
              <td style="text-align:center;">${i + 1}</td>
              <td style="font-family:monospace; font-weight:800; text-align:center; background:#f8fafc;">${c.seat_no || '—'}</td>
              <td style="font-family:monospace; font-weight:800;">${c.roll_no || '—'}</td>
              <td style="font-family:monospace;">${c.registration_no}</td>
              <td style="font-weight:700; text-transform:uppercase;">${c.student_name}</td>
              <td>${c.father_name || '—'}</td>
              <td style="font-weight:700;">${c.class_name}</td>
            </tr>
          `
          )
          .join('');

        return `
          <div class="room-page">
            <div class="hdr">
              <h1>${branchTitle}</h1>
              <div class="sub">RDB Scholarship Test (RDBST) ${sessionLabel ? `• Session ${sessionLabel}` : ''} ${examDateLabel ? `• ${examDateLabel}` : ''}</div>
              <div class="pill">ROOM SEATING & CLASS LIST  —  ${rName} (Total: ${list.length})</div>
              <div class="cls-bar">${getRoomClassSummary(list)}</div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width:32px; text-align:center;">#</th>
                  <th style="width:82px; text-align:center;">Seat No</th>
                  <th style="width:110px;">Roll No</th>
                  <th style="width:110px;">Reg No</th>
                  <th>Student Name</th>
                  <th>Father's Name</th>
                  <th style="width:105px;">Class</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="ftr">
              <div>Paste Outside ${rName}</div>
              <div>Authorized RDBST Exam Controller</div>
            </div>
          </div>
        `;
      })
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Room-Wise Seating & Class List</title>
          <style>
            @page { size: A4 portrait; margin: 12mm; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; }
            .room-page { page-break-after: always; }
            .room-page:last-child { page-break-after: auto; }
            .hdr { text-align: center; border-bottom: 2px solid #17264A; padding-bottom: 8px; margin-bottom: 10px; }
            .hdr h1 { margin: 0; font-size: 17px; color: #17264A; text-transform: uppercase; }
            .sub { font-size: 11px; color: #475569; font-weight: 600; margin-top: 3px; }
            .pill { display: inline-block; margin-top: 6px; padding: 4px 16px; background: #17264A; color: #f2a900; font-weight: 800; border-radius: 999px; font-size: 12px; letter-spacing: 0.04em; }
            .cls-bar { margin-top: 6px; font-size: 10.5px; font-weight: 700; color: #1e293b; background: #f1f5f9; padding: 4px 8px; border-radius: 6px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #94a3b8; padding: 6px 7px; text-align: left; }
            th { background: #17264A; color: #ffffff; font-size: 10px; text-transform: uppercase; }
            .ftr { display: flex; justify-content: space-between; margin-top: 24px; font-size: 10.5px; font-weight: 700; color: #475569; }
          </style>
        </head>
        <body>${pagesHtml}<script>window.onload = function() { window.print(); };</script></body>
      </html>
    `);
    win.document.close();
  };

  // =========================================================================
  // 2. PRINT ROOM-WISE INVIGILATOR ATTENDANCE SHEET
  // =========================================================================
  const handlePrintAttendanceSheet = (onlyRoom = null) => {
    const targetRooms = onlyRoom
      ? { [onlyRoom]: roomsGrouped[onlyRoom] || [] }
      : roomsGrouped;
    const keys = Object.keys(targetRooms).filter((k) => targetRooms[k].length > 0);

    if (keys.length === 0) {
      alert('No seated candidates available to print.');
      return;
    }

    const win = window.open('', '_blank', 'width=1000,height=850');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print.');
      return;
    }

    const pagesHtml = keys
      .map((rName) => {
        const list = targetRooms[rName];
        const rows = list
          .map((c, i) => {
            const pUrl = includePhotosInAttendance ? getPhotoUrl(c.student_photo) : null;
            const photoCell = includePhotosInAttendance
              ? `<td style="text-align:center; padding:3px;">
                   ${
                     pUrl
                       ? `<img src="${pUrl}" style="width:28px; height:32px; object-fit:cover; border-radius:4px; border:1px solid #cbd5e1;" onerror="this.style.display='none'" />`
                       : `<div style="width:28px; height:32px; margin:auto; border:1px dashed #cbd5e1; border-radius:4px; font-size:8px; color:#94a3b8; display:flex; align-items:center; justify-content:center;">Photo</div>`
                   }
                 </td>`
              : '';

            return `
              <tr>
                <td style="text-align:center;">${i + 1}</td>
                <td style="font-family:monospace; font-weight:800; text-align:center;">${c.seat_no || '—'}</td>
                ${photoCell}
                <td style="font-family:monospace; font-weight:800;">${c.roll_no || '—'}</td>
                <td>
                  <div style="font-weight:700; text-transform:uppercase;">${c.student_name}</div>
                  <div style="font-size:9.5px; color:#475569;">F: ${c.father_name || '—'} • Reg: ${c.registration_no}</div>
                </td>
                <td style="font-weight:700;">${c.class_name}</td>
                <td style="text-align:center; font-size:9.5px; color:#64748b;">[   ] P   [   ] A</td>
                <td style="height:34px;"></td>
              </tr>
            `;
          })
          .join('');

        return `
          <div class="room-page">
            <div class="hdr">
              <h1>${branchTitle}</h1>
              <div class="sub">RDB Scholarship Test (RDBST) • Invigilator Attendance Register ${sessionLabel ? `(${sessionLabel})` : ''} ${examDateLabel ? `• ${examDateLabel}` : ''}</div>
              <div class="pill">EXAM ROOM: ${rName}  |  ALLOTTED CANDIDATES: ${list.length}</div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width:28px; text-align:center;">#</th>
                  <th style="width:68px; text-align:center;">Seat No</th>
                  ${includePhotosInAttendance ? '<th style="width:42px; text-align:center;">Photo</th>' : ''}
                  <th style="width:98px;">Roll No</th>
                  <th>Candidate & Father's Name</th>
                  <th style="width:85px;">Class</th>
                  <th style="width:74px; text-align:center;">Status</th>
                  <th style="width:125px; text-align:center;">Candidate Signature</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="summary-box">
              <div>Total Allotted: <strong>${list.length}</strong></div>
              <div>Total Present: ____________</div>
              <div>Total Absent: ____________</div>
            </div>
            <div class="sigs">
              <div>Invigilator 1 Name & Sign</div>
              <div>Invigilator 2 Name & Sign</div>
              <div>Exam Controller Sign</div>
            </div>
          </div>
        `;
      })
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Room-Wise Attendance Register</title>
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            body { font-family: Arial, sans-serif; font-size: 10.5px; color: #0f172a; margin: 0; }
            .room-page { page-break-after: always; }
            .room-page:last-child { page-break-after: auto; }
            .hdr { text-align: center; border-bottom: 2px solid #17264A; padding-bottom: 7px; margin-bottom: 9px; }
            .hdr h1 { margin: 0; font-size: 16px; color: #17264A; text-transform: uppercase; }
            .sub { font-size: 10.5px; color: #475569; font-weight: 600; margin-top: 2px; }
            .pill { display: inline-block; margin-top: 5px; padding: 3px 14px; background: #17264A; color: #f2a900; font-weight: 800; border-radius: 999px; font-size: 11px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #94a3b8; padding: 4px 6px; text-align: left; }
            th { background: #17264A; color: #ffffff; font-size: 9.5px; text-transform: uppercase; }
            .summary-box { display: flex; justify-content: space-between; margin-top: 12px; padding: 7px 12px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 11px; }
            .sigs { display: flex; justify-content: space-between; margin-top: 38px; font-size: 10.5px; font-weight: 700; color: #334155; }
          </style>
        </head>
        <body>${pagesHtml}<script>window.onload = function() { window.print(); };</script></body>
      </html>
    `);
    win.document.close();
  };

  // =========================================================================
  // 3. PRINT ROOM-WISE CUTTABLE DESK SLIPS
  // =========================================================================
  const handlePrintDeskSlips = (onlyRoom = null) => {
    const targetRooms = onlyRoom
      ? { [onlyRoom]: roomsGrouped[onlyRoom] || [] }
      : roomsGrouped;
    const keys = Object.keys(targetRooms).filter((k) => targetRooms[k].length > 0);

    if (keys.length === 0) {
      alert('No seated candidates available to print desk slips.');
      return;
    }

    const win = window.open('', '_blank', 'width=950,height=850');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print.');
      return;
    }

    const pagesHtml = keys
      .map((rName) => {
        const list = targetRooms[rName];
        const slips = list
          .map(
            (c) => `
            <div class="slip">
              <div class="slip-hdr">
                <span class="org">RDBST • ${rName}</span>
                <span class="seat">SEAT: ${c.seat_no || '—'}</span>
              </div>
              <div class="roll">${c.roll_no || c.registration_no}</div>
              <div class="name">${c.student_name}</div>
              <div class="father">F: ${c.father_name || '—'}</div>
              <div class="foot">
                <span>${c.class_name}</span>
                <span>Reg: ${c.registration_no}</span>
              </div>
            </div>
          `
          )
          .join('');

        return `
          <div class="room-page">
            <div class="room-banner">${branchTitle} — Desk Slips (${rName} • ${list.length} Seats)</div>
            <div class="grid">${slips}</div>
          </div>
        `;
      })
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Room-Wise Desk Slips</title>
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            body { font-family: Arial, sans-serif; margin: 0; color: #0f172a; }
            .room-page { page-break-after: always; }
            .room-page:last-child { page-break-after: auto; }
            .room-banner { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #17264A; border-bottom: 1.5px solid #17264A; padding-bottom: 4px; margin-bottom: 8px; }
            .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
            .slip { border: 1.5px dashed #475569; border-radius: 8px; padding: 9px 10px; page-break-inside: avoid; background: #ffffff; }
            .slip-hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 5px; }
            .org { font-size: 10px; font-weight: 800; color: #17264A; text-transform: uppercase; }
            .seat { background: #17264A; color: #f2a900; font-family: monospace; font-size: 11px; font-weight: 800; padding: 1px 6px; border-radius: 4px; }
            .roll { font-family: monospace; font-size: 15px; font-weight: 900; color: #0f172a; }
            .name { font-size: 11.5px; font-weight: 800; text-transform: uppercase; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .father { font-size: 10px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 4px; }
            .foot { display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 700; color: #1e293b; border-top: 1px solid #f1f5f9; padding-top: 3px; }
          </style>
        </head>
        <body>${pagesHtml}<script>window.onload = function() { window.print(); };</script></body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Printer size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Room-Wise Seating Print Center</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Print room-wise class door lists, invigilator attendance sheets with signatures, and cuttable desk slips
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchPrintData}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Bulk Room Print Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Card 1: Room-Wise Class / Door List */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-blue-600 block">Document 1 • Door Chart</span>
              <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">Room-Wise Class & Seat List</h3>
              <p className="text-[10.5px] text-slate-500 mt-1">
                Lists Seat No, Roll No, Reg No, Student Name, Father's Name, and Class grouped per room.
              </p>
            </div>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-700 shrink-0">
              <FileSpreadsheet size={18} />
            </div>
          </div>
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={() => handlePrintDoorList(selectedRoom === 'ALL' ? null : selectedRoom)}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#17264A] hover:bg-slate-800 text-white font-bold transition cursor-pointer disabled:opacity-40"
          >
            <Printer size={13} />
            <span>
              Print Class List ({selectedRoom === 'ALL' ? `All ${roomNames.length} Rooms` : selectedRoom})
            </span>
          </button>
        </div>

        {/* Card 2: Room-Wise Invigilator Attendance Sheet */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-emerald-600 block">Document 2 • Exam Register</span>
              <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">Room-Wise Attendance Sheet</h3>
              <p className="text-[10.5px] text-slate-500 mt-1">
                Includes Roll No, Seat No, Photo, P/A status, Candidate Signature column & Invigilator sign block.
              </p>
            </div>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
              <ClipboardCheck size={18} />
            </div>
          </div>
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={() => handlePrintAttendanceSheet(selectedRoom === 'ALL' ? null : selectedRoom)}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold transition cursor-pointer disabled:opacity-40"
          >
            <Printer size={13} />
            <span>
              Print Attendance ({selectedRoom === 'ALL' ? `All ${roomNames.length} Rooms` : selectedRoom})
            </span>
          </button>
        </div>

        {/* Card 3: Room-Wise Cuttable Desk Slips */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-amber-600 block">Document 3 • Bench Stickers</span>
              <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">Room-Wise Cuttable Desk Slips</h3>
              <p className="text-[10.5px] text-slate-500 mt-1">
                3-column cuttable desk slips grouped by room with Room No, Seat No, Roll No, Name & Class.
              </p>
            </div>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700 shrink-0">
              <StickyNote size={18} />
            </div>
          </div>
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={() => handlePrintDeskSlips(selectedRoom === 'ALL' ? null : selectedRoom)}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#f2a900] hover:bg-amber-500 text-[#17264A] font-extrabold transition cursor-pointer disabled:opacity-40"
          >
            <Printer size={13} />
            <span>
              Print Desk Slips ({selectedRoom === 'ALL' ? `All ${roomNames.length} Rooms` : selectedRoom})
            </span>
          </button>
        </div>
      </div>

      {/* Room Filter Bar & Print Options */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Room Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedRoom('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                selectedRoom === 'ALL'
                  ? 'bg-[#17264A] text-[#f2a900]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Rooms ({seatedStudents.length})
            </button>

            {roomNames.map((rName) => {
              const count = seatedStudents.filter((s) => String(s.room_no).trim() === rName).length;
              return (
                <button
                  key={rName}
                  type="button"
                  onClick={() => setSelectedRoom(rName)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    selectedRoom === rName
                      ? 'bg-[#17264A] text-[#f2a900]'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {rName} ({count})
                </button>
              );
            })}
          </div>

          {/* Search & Header Options */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Optional Exam Date (e.g. 14 Mar 2027 • 9:00 AM)"
              value={examDateLabel}
              onChange={(e) => setExamDateLabel(e.target.value)}
              className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs bg-slate-50 w-60 outline-none"
            />

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={includePhotosInAttendance}
                onChange={(e) => setIncludePhotosInAttendance(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Photos in Attendance</span>
            </label>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 w-48">
              <Search size={13} className="text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Search student, roll, seat..."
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
          </div>
        </div>

        {/* Live On-Screen Preview Mode Switcher */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
          <span className="text-[10.5px] font-bold uppercase text-slate-400">Preview Format:</span>
          <button
            type="button"
            onClick={() => setPreviewTab('DOOR_LIST')}
            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
              previewTab === 'DOOR_LIST'
                ? 'bg-blue-100 text-blue-800'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            Class & Seat List
          </button>
          <button
            type="button"
            onClick={() => setPreviewTab('ATTENDANCE')}
            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
              previewTab === 'ATTENDANCE'
                ? 'bg-emerald-100 text-emerald-800'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            Attendance Register
          </button>
          <button
            type="button"
            onClick={() => setPreviewTab('DESK_SLIPS')}
            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
              previewTab === 'DESK_SLIPS'
                ? 'bg-amber-100 text-amber-900'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            Desk Slips
          </button>
        </div>
      </div>

      {/* ON-SCREEN ROOM-WISE PREVIEW */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-20 text-center text-slate-400 shadow-xs">
          <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
          <p>Loading room-wise seating sheets...</p>
        </div>
      ) : Object.keys(roomsGrouped).length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-20 text-center text-slate-400 shadow-xs">
          <DoorOpen size={32} className="mx-auto mb-2 opacity-40" />
          <p>No rooms have been allotted yet. Generate seating first on the RDBST Seating page.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(roomsGrouped).map(([rName, list]) => (
            <div key={rName} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
              {/* Per-Room Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-xl bg-[#17264A] text-[#f2a900] font-extrabold text-xs">
                    {rName}
                  </span>
                  <span className="font-bold text-slate-700 flex items-center gap-1">
                    <Users size={13} className="text-slate-400" /> {list.length} Students
                  </span>
                  <span className="text-[10.5px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    {getRoomClassSummary(list)}
                  </span>
                </div>

                {/* Single Room Quick Print Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePrintDoorList(rName)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] cursor-pointer"
                  >
                    <Printer size={11} /> Class List
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintAttendanceSheet(rName)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] cursor-pointer"
                  >
                    <Printer size={11} /> Attendance
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintDeskSlips(rName)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-[11px] cursor-pointer"
                  >
                    <Printer size={11} /> Desk Slips
                  </button>
                </div>
              </div>

              {/* Preview Body */}
              {previewTab === 'DESK_SLIPS' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {list.map((c) => (
                    <div
                      key={c.id}
                      className="border-2 border-dashed border-slate-300 rounded-xl p-3 bg-slate-50/50 space-y-1"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                        <span className="text-[10px] font-extrabold text-[#17264A] uppercase">{rName}</span>
                        <span className="px-2 py-0.5 rounded bg-[#17264A] text-[#f2a900] font-mono font-bold text-[10.5px]">
                          SEAT: {c.seat_no}
                        </span>
                      </div>
                      <div className="font-mono font-black text-sm text-slate-900 pt-0.5">
                        {c.roll_no || c.registration_no}
                      </div>
                      <div className="font-bold text-slate-800 truncate">{c.student_name}</div>
                      <div className="text-[10px] text-slate-500 truncate">F: {c.father_name || '—'}</div>
                      <div className="flex items-center justify-between text-[10px] font-bold text-blue-700 pt-1 border-t border-slate-200/60">
                        <span>{c.class_name}</span>
                        <span className="font-mono text-slate-500">{c.registration_no}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                        <th className="py-2 px-3 w-10 text-center">#</th>
                        <th className="py-2 px-3 w-24 text-center">Seat No</th>
                        <th className="py-2 px-3">Roll No</th>
                        <th className="py-2 px-3">Reg No</th>
                        <th className="py-2 px-3">Student Name</th>
                        <th className="py-2 px-3">Father's Name</th>
                        <th className="py-2 px-3">Class</th>
                        {previewTab === 'ATTENDANCE' && (
                          <>
                            <th className="py-2 px-3 text-center w-24">P / A</th>
                            <th className="py-2 px-3 text-center w-36">Candidate Sign</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {list.map((c, idx) => (
                        <tr key={c.id} className="hover:bg-slate-50/80">
                          <td className="py-2 px-3 text-center font-mono text-slate-400">{idx + 1}</td>
                          <td className="py-2 px-3 text-center">
                            <span className="px-2 py-0.5 rounded bg-[#17264A] text-white font-mono font-bold text-[11px]">
                              {c.seat_no}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-slate-900">{c.roll_no || '—'}</td>
                          <td className="py-2 px-3 font-mono text-slate-600">{c.registration_no}</td>
                          <td className="py-2 px-3 font-bold text-slate-900">{c.student_name}</td>
                          <td className="py-2 px-3 text-slate-600">{c.father_name || '—'}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              {c.class_name}
                            </span>
                          </td>
                          {previewTab === 'ATTENDANCE' && (
                            <>
                              <td className="py-2 px-3 text-center font-mono text-[10.5px] text-slate-400">
                                [ ] P   [ ] A
                              </td>
                              <td className="py-2 px-3 border-l border-slate-100"></td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}