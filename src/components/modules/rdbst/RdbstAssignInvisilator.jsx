import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserCheck, Save, Printer, RefreshCw, Building2, DoorOpen,
  CheckCircle2, AlertCircle, Loader2, X, Wand2, Trash2, Users, Phone
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function RdbstAssignInvigilator({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [rooms, setRooms] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [branchInfo, setBranchInfo] = useState(null);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [savingRoom, setSavingRoom] = useState('');
  const [bannerMsg, setBannerMsg] = useState(null);

  // Global Exam Date & Shift Time
  const [examDate, setExamDate] = useState('');
  const [shiftTime, setShiftTime] = useState('09:30 AM – 11:30 AM');

  // Editable Draft State keyed by room_no
  const [drafts, setDrafts] = useState({});

  // Map staff by ID for quick lookup
  const staffMap = useMemo(() => {
    const map = {};
    staffList.forEach((st) => {
      map[String(st.id)] = st;
    });
    return map;
  }, [staffList]);

  // 1. Fetch Rooms, Existing Assignments & Branch Employees
  const fetchSetup = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_invigilator_action.php?action=get_invigilator_setup&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const roomList = json.rooms || [];
        const employees = json.staff_list || [];
        setRooms(roomList);
        setStaffList(employees);
        if (json.branch_info) setBranchInfo(json.branch_info);
        if (json.session_info) setSessionInfo(json.session_info);

        const initialDrafts = {};
        let foundDate = '';
        let foundShift = '';

        roomList.forEach((rm) => {
          if (!foundDate && rm.exam_date) foundDate = rm.exam_date;
          if (!foundShift && rm.shift_time) foundShift = rm.shift_time;

          // Resolve ID by saved ID or fallback name match
          const matched1 =
            employees.find((e) => String(e.id) === String(rm.invigilator_1_id)) ||
            employees.find((e) => e.name.toLowerCase() === (rm.invigilator_1_name || '').toLowerCase());

          const matched2 =
            employees.find((e) => String(e.id) === String(rm.invigilator_2_id)) ||
            employees.find((e) => e.name.toLowerCase() === (rm.invigilator_2_name || '').toLowerCase());

          initialDrafts[rm.room_no] = {
            invigilator_1_id: matched1 ? String(matched1.id) : '',
            invigilator_1_name: matched1 ? matched1.name : '',
            invigilator_1_phone: matched1 ? matched1.phone : '',
            invigilator_2_id: matched2 ? String(matched2.id) : '',
            invigilator_2_name: matched2 ? matched2.name : '',
            invigilator_2_phone: matched2 ? matched2.phone : '',
            remarks: rm.remarks || ''
          };
        });

        if (foundDate) setExamDate(foundDate);
        if (foundShift) setShiftTime(foundShift);
        setDrafts(initialDrafts);
      }
    } catch (err) {
      console.error('Failed to load invigilator setup:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchSetup();
  }, [fetchSetup]);

  // Select employee from dropdown
  const handleEmployeeSelect = (roomNo, slot, empIdStr) => {
    const emp = staffMap[String(empIdStr)] || null;
    setDrafts((prev) => {
      const cur = prev[roomNo] || {};
      if (slot === 1) {
        return {
          ...prev,
          [roomNo]: {
            ...cur,
            invigilator_1_id: emp ? String(emp.id) : '',
            invigilator_1_name: emp ? emp.name : '',
            invigilator_1_phone: emp ? emp.phone : ''
          }
        };
      }
      return {
        ...prev,
        [roomNo]: {
          ...cur,
          invigilator_2_id: emp ? String(emp.id) : '',
          invigilator_2_name: emp ? emp.name : '',
          invigilator_2_phone: emp ? emp.phone : ''
        }
      };
    });
  };

  const updateDraftField = (roomNo, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [roomNo]: {
        ...(prev[roomNo] || {}),
        [field]: value
      }
    }));
  };

  // Detect duplicate employee assignments across rooms or same room
  const duplicateEmployeeIds = useMemo(() => {
    const counts = {};
    Object.values(drafts).forEach((d) => {
      [d.invigilator_1_id, d.invigilator_2_id].forEach((id) => {
        if (id) counts[String(id)] = (counts[String(id)] || 0) + 1;
      });
    });
    const dups = new Set();
    Object.entries(counts).forEach(([id, cnt]) => {
      if (cnt > 1) dups.add(id);
    });
    return dups;
  }, [drafts]);

  // 2. Auto-Distribute Available Employees Across Rooms
  const handleAutoAssign = () => {
    if (staffList.length === 0) {
      setBannerMsg({ type: 'error', text: 'No active employees found in globle_db.employees for this branch.' });
      return;
    }
    if (rooms.length === 0) return;

    const updated = { ...drafts };
    let idx = 0;

    rooms.forEach((rm) => {
      const e1 = staffList[idx % staffList.length];
      idx++;
      const e2 = staffList.length > rooms.length ? staffList[idx % staffList.length] : null;
      if (e2) idx++;

      updated[rm.room_no] = {
        ...(updated[rm.room_no] || {}),
        invigilator_1_id: String(e1.id),
        invigilator_1_name: e1.name,
        invigilator_1_phone: e1.phone || '',
        invigilator_2_id: e2 ? String(e2.id) : '',
        invigilator_2_name: e2 ? e2.name : '',
        invigilator_2_phone: e2 ? (e2.phone || '') : ''
      };
    });

    setDrafts(updated);
    setBannerMsg({ type: 'success', text: 'Employees auto-assigned across rooms. Click "Save All Assignments" to confirm.' });
  };

  // 3. Save Single Room Invigilator
  const handleSaveRoom = async (roomNo) => {
    const d = drafts[roomNo] || {};
    if (!d.invigilator_1_id) {
      setBannerMsg({ type: 'error', text: `Please select Primary Invigilator for ${roomNo}.` });
      return;
    }

    setSavingRoom(roomNo);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_invigilator_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'save_room_invigilator',
          branch_id: branchId,
          session_id: sessionId,
          room_no: roomNo,
          ...d,
          exam_date: examDate,
          shift_time: shiftTime
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchSetup();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to save assignment.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error saving room invigilator.' });
    } finally {
      setSavingRoom('');
    }
  };

  // 4. Bulk Save All Rooms
  const handleSaveAll = async () => {
    const items = Object.entries(drafts)
      .map(([room_no, d]) => ({ room_no, ...d }))
      .filter((item) => Boolean(item.invigilator_1_id));

    if (items.length === 0) {
      setBannerMsg({ type: 'error', text: 'Select at least one room invigilator before saving.' });
      return;
    }

    setSavingAll(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_invigilator_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'save_all_invigilators',
          branch_id: branchId,
          session_id: sessionId,
          exam_date: examDate,
          shift_time: shiftTime,
          items
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchSetup();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to save all assignments.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error saving invigilator roster.' });
    } finally {
      setSavingAll(false);
    }
  };

  // 5. Clear Single Room
  const handleClearRoom = async (roomNo) => {
    if (!window.confirm(`Clear invigilator assignment for ${roomNo}?`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_invigilator_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'clear_room_invigilator',
          branch_id: branchId,
          session_id: sessionId,
          room_no: roomNo
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchSetup();
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error clearing assignment.' });
    }
  };

  // 6. Print Official Invigilator Duty Roster
  const handlePrintDutyChart = () => {
    if (rooms.length === 0) {
      alert('No exam rooms available to print.');
      return;
    }

    const win = window.open('', '_blank', 'width=980,height=850');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print.');
      return;
    }

    const branchTitle = branchInfo?.branch_name || `RDB Educational Group (Branch #${branchId})`;
    const sessionLabel = activeSession?.session_name || sessionInfo?.session_name || '';

    const rowsHtml = rooms
      .map((rm, idx) => {
        const d = drafts[rm.room_no] || {};
        const emp1 = staffMap[String(d.invigilator_1_id)];
        const emp2 = staffMap[String(d.invigilator_2_id)];

        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td style="font-weight:800;">${rm.room_no}</td>
            <td style="text-align:center; font-weight:700;">${rm.student_count}</td>
            <td style="font-family:monospace; font-size:10.5px;">${rm.first_seat || '—'} to ${rm.last_seat || '—'}</td>
            <td>
              <div style="font-weight:700;">${emp1 ? emp1.name : (d.invigilator_1_name || '—')}</div>
              ${emp1 ? `<div style="font-size:10px; color:#475569;">${emp1.designation}${emp1.phone ? ` • Mob: ${emp1.phone}` : ''}</div>` : ''}
            </td>
            <td>
              <div style="font-weight:700;">${emp2 ? emp2.name : (d.invigilator_2_name || '—')}</div>
              ${emp2 ? `<div style="font-size:10px; color:#475569;">${emp2.designation}${emp2.phone ? ` • Mob: ${emp2.phone}` : ''}</div>` : ''}
            </td>
            <td style="height:34px;"></td>
          </tr>
        `;
      })
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Invigilator Duty Roster</title>
          <style>
            @page { size: A4 landscape; margin: 12mm; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; }
            .hdr { text-align: center; border-bottom: 2px solid #17264A; padding-bottom: 8px; margin-bottom: 12px; }
            .hdr h1 { margin: 0; font-size: 17px; color: #17264A; text-transform: uppercase; }
            .sub { font-size: 11px; color: #475569; font-weight: 600; margin-top: 3px; }
            .badge { display: inline-block; margin-top: 6px; padding: 4px 16px; background: #17264A; color: #f2a900; font-weight: 800; border-radius: 999px; font-size: 11px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #94a3b8; padding: 6px 8px; text-align: left; }
            th { background: #17264A; color: #ffffff; font-size: 10px; text-transform: uppercase; }
            .sigs { display: flex; justify-content: space-between; margin-top: 44px; font-size: 11px; font-weight: 700; color: #334155; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <h1>${branchTitle}</h1>
            <div class="sub">
              RDB Scholarship Test (RDBST) ${sessionLabel ? `• Session ${sessionLabel}` : ''}
              ${examDate ? ` • Exam Date: ${examDate}` : ''}
              ${shiftTime ? ` • Shift: ${shiftTime}` : ''}
            </div>
            <div><span class="badge">Room-Wise Invigilator Duty Chart</span></div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width:32px; text-align:center;">#</th>
                <th style="width:105px;">Exam Room</th>
                <th style="width:75px; text-align:center;">Students</th>
                <th style="width:130px;">Seat Range</th>
                <th>Invigilator 1 (Primary)</th>
                <th>Invigilator 2 (Assistant)</th>
                <th style="width:150px; text-align:center;">Reporting Signature</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>

          <div class="sigs">
            <div>Prepared By (Exam Coordinator)</div>
            <div>Exam Controller Signature</div>
            <div>Principal / Center Superintendent</div>
          </div>

          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const assignedRoomsCount = useMemo(
    () => rooms.filter((rm) => Boolean(drafts[rm.room_no]?.invigilator_1_id)).length,
    [rooms, drafts]
  );

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <UserCheck size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Room Invigilator Assignment</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Select branch employees as primary & assistant invigilators for each exam room and print the duty chart
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoAssign}
            disabled={rooms.length === 0 || staffList.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold transition cursor-pointer disabled:opacity-40"
          >
            <Wand2 size={13} />
            <span>Auto-Assign Employees</span>
          </button>

          <button
            type="button"
            onClick={handlePrintDutyChart}
            disabled={rooms.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-bold transition cursor-pointer disabled:opacity-40"
          >
            <Printer size={13} />
            <span>Print Duty Chart</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={savingAll || rooms.length === 0}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-bold shadow-xs transition cursor-pointer disabled:opacity-40"
          >
            {savingAll ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Save All Assignments ({assignedRoomsCount}/{rooms.length})</span>
          </button>

          <button
            type="button"
            onClick={fetchSetup}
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

      {/* Duplicate Duty Warning */}
      {duplicateEmployeeIds.size > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 flex items-center gap-2">
          <AlertCircle size={15} className="text-amber-600 shrink-0" />
          <span>
            Warning: One or more employees are selected more than once across rooms (highlighted in amber below).
          </span>
        </div>
      )}

      {/* Exam Schedule Metadata Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">Exam Date</label>
            <input
              type="text"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              placeholder="e.g. Sunday, 15 March 2027"
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold bg-slate-50 w-56 outline-none"
            />
          </div>

          <div>
            <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">Exam Shift / Timing</label>
            <input
              type="text"
              value={shiftTime}
              onChange={(e) => setShiftTime(e.target.value)}
              placeholder="e.g. 09:30 AM – 11:30 AM"
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold bg-slate-50 w-56 outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-400 font-bold uppercase text-[10px] block">Branch Employees</span>
            <span className="font-extrabold text-slate-900 text-sm">{staffList.length} Available</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-emerald-600 font-bold uppercase text-[10px] block">Assigned Rooms</span>
            <span className="font-extrabold text-emerald-800 text-sm">{assignedRoomsCount} / {rooms.length}</span>
          </div>
        </div>
      </div>

      {/* Room-Wise Invigilator Selection Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading exam rooms and branch employees...</p>
          </div>
        ) : rooms.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <DoorOpen size={32} className="mx-auto mb-2 opacity-40" />
            <p>No rooms allotted yet. Generate student seating first in RDBST Seating Setting.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Exam Room & Capacity</th>
                <th className="py-3 px-3.5">Invigilator 1 (Primary) *</th>
                <th className="py-3 px-3.5">Invigilator 2 (Assistant)</th>
                <th className="py-3 px-3.5">Duty Note / Floor</th>
                <th className="py-3 px-3.5 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {rooms.map((rm, idx) => {
                const d = drafts[rm.room_no] || {};
                const emp1 = staffMap[String(d.invigilator_1_id)];
                const emp2 = staffMap[String(d.invigilator_2_id)];
                const isDup1 = d.invigilator_1_id && duplicateEmployeeIds.has(String(d.invigilator_1_id));
                const isDup2 = d.invigilator_2_id && duplicateEmployeeIds.has(String(d.invigilator_2_id));

                return (
                  <tr key={rm.room_no} className="hover:bg-slate-50/70 transition align-top">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                    {/* Room Info */}
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-[#17264A] text-[#f2a900] font-extrabold text-xs">
                        {rm.room_no}
                      </span>
                      <div className="mt-1.5 font-bold text-slate-700 flex items-center gap-1">
                        <Users size={12} className="text-slate-400" /> {rm.student_count} Candidates
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-500">
                        Seats: {rm.first_seat || '—'} → {rm.last_seat || '—'}
                      </div>
                    </td>

                    {/* Invigilator 1 (Select Only) */}
                    <td className="py-3 px-3.5 space-y-1.5 min-w-[250px]">
                      <select
                        value={d.invigilator_1_id || ''}
                        onChange={(e) => handleEmployeeSelect(rm.room_no, 1, e.target.value)}
                        className={`w-full border rounded-xl px-3 py-2 text-xs font-bold outline-none cursor-pointer ${
                          isDup1
                            ? 'border-amber-400 bg-amber-50 text-amber-900'
                            : d.invigilator_1_id
                            ? 'border-emerald-300 bg-emerald-50/40 text-slate-900'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <option value="">-- Select Primary Employee --</option>
                        {staffList.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name} ({st.designation})
                          </option>
                        ))}
                      </select>

                      {emp1 && (
                        <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-[10.5px] text-slate-600">
                          <span className="font-semibold">{emp1.designation}</span>
                          {emp1.phone && (
                            <span className="font-mono font-bold text-slate-700 flex items-center gap-1">
                              <Phone size={10} className="text-slate-400" /> {emp1.phone}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Invigilator 2 (Select Only) */}
                    <td className="py-3 px-3.5 space-y-1.5 min-w-[250px]">
                      <select
                        value={d.invigilator_2_id || ''}
                        onChange={(e) => handleEmployeeSelect(rm.room_no, 2, e.target.value)}
                        className={`w-full border rounded-xl px-3 py-2 text-xs font-bold outline-none cursor-pointer ${
                          isDup2
                            ? 'border-amber-400 bg-amber-50 text-amber-900'
                            : d.invigilator_2_id
                            ? 'border-blue-300 bg-blue-50/40 text-slate-900'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <option value="">-- None / Optional Assistant --</option>
                        {staffList.map((st) => (
                          <option
                            key={st.id}
                            value={st.id}
                            disabled={String(st.id) === String(d.invigilator_1_id)}
                          >
                            {st.name} ({st.designation})
                          </option>
                        ))}
                      </select>

                      {emp2 && (
                        <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-[10.5px] text-slate-600">
                          <span className="font-semibold">{emp2.designation}</span>
                          {emp2.phone && (
                            <span className="font-mono font-bold text-slate-700 flex items-center gap-1">
                              <Phone size={10} className="text-slate-400" /> {emp2.phone}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Remarks / Floor */}
                    <td className="py-3 px-3.5">
                      <input
                        type="text"
                        placeholder="e.g. Ground Floor, Left Wing"
                        value={d.remarks || ''}
                        onChange={(e) => updateDraftField(rm.room_no, 'remarks', e.target.value)}
                        className="w-44 border border-slate-200 rounded-xl px-2.5 py-2 text-xs bg-white outline-none"
                      />
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={savingRoom === rm.room_no || !d.invigilator_1_id}
                          onClick={() => handleSaveRoom(rm.room_no)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#17264A] hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer disabled:opacity-30"
                          title="Save Room Duty"
                        >
                          {savingRoom === rm.room_no ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Save size={12} />
                          )}
                          <span>Save</span>
                        </button>

                        {rm.assignment_id && (
                          <button
                            type="button"
                            onClick={() => handleClearRoom(rm.room_no)}
                            className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                            title="Clear Assignment"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}