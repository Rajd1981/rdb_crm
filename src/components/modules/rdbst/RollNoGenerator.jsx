import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Hash, Wand2, Search, RefreshCw, Printer, CheckCircle2, Clock,
  Users, Building2, Loader2, Save, RotateCcw, X, AlertCircle, Download
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function RdbstRollGenerator({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [candidates, setCandidates] = useState([]);
  const [branchInfo, setBranchInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [bannerMsg, setBannerMsg] = useState(null);

  // Generator Configuration
  const [prefix, setPrefix] = useState(`RDBST${new Date().getFullYear().toString().slice(-2)}`);
  const [startNumber, setStartNumber] = useState(1);
  const [padLength, setPadLength] = useState(4);
  const [targetClassId, setTargetClassId] = useState('ALL');
  const [sortBy, setSortBy] = useState('id');
  const [mode, setMode] = useState('PENDING_ONLY');

  // Inline row edits: { [id]: roll_no }
  const [rowEdits, setRowEdits] = useState({});
  const [savingRowId, setSavingRowId] = useState(null);

  // Table Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [rollStatusFilter, setRollStatusFilter] = useState('ALL');

  // Live Preview of Generated Roll Number
  const samplePreview = useMemo(() => {
    const padded = String(Math.max(1, Number(startNumber) || 1)).padStart(Number(padLength) || 4, '0');
    return `${prefix}${padded}`;
  }, [prefix, startNumber, padLength]);

  // 1. Fetch Candidates
  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_roll_generator_action.php?action=get_candidates&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const list = json.data || [];
        setCandidates(list);
        if (json.branch_info) setBranchInfo(json.branch_info);

        const edits = {};
        list.forEach((c) => {
          edits[c.id] = c.roll_no || '';
        });
        setRowEdits(edits);
      }
    } catch (err) {
      console.error('Failed to load candidates:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  // 2. Bulk Generate Roll Numbers
  const handleGenerateRolls = async (e) => {
    e.preventDefault();

    if (mode === 'OVERWRITE_ALL') {
      const confirmed = window.confirm(
        'This will overwrite existing roll numbers for the selected scope. Do you want to continue?'
      );
      if (!confirmed) return;
    }

    setProcessing(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_roll_generator_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'generate_rolls',
          branch_id: branchId,
          session_id: sessionId,
          prefix,
          start_number: Number(startNumber) || 1,
          pad_length: Number(padLength) || 4,
          class_id: targetClassId,
          sort_by: sortBy,
          mode
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchCandidates();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to generate roll numbers.' });
      }
    } catch (err) {
      setBannerMsg({ type: 'error', text: 'Network error while generating roll numbers.' });
    } finally {
      setProcessing(false);
    }
  };

  // 3. Save Single Row Manual Roll Edit
  const handleSaveSingleRow = async (studentId) => {
    const editedRoll = rowEdits[studentId] ?? '';

    setSavingRowId(studentId);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_roll_generator_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'update_single_roll',
          branch_id: branchId,
          session_id: sessionId,
          student_id: studentId,
          roll_no: editedRoll
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchCandidates();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to update roll number.' });
      }
    } catch (err) {
      setBannerMsg({ type: 'error', text: 'Network error saving roll number.' });
    } finally {
      setSavingRowId(null);
    }
  };

  // 4. Reset / Clear Roll Numbers
  const handleClearRolls = async () => {
    const scopeLabel = targetClassId === 'ALL' ? 'ALL classes in this branch' : 'the selected class';
    const confirmed = window.confirm(
      `Are you sure you want to clear allotted roll numbers for ${scopeLabel}?`
    );
    if (!confirmed) return;

    setProcessing(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_roll_generator_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'clear_rolls',
          branch_id: branchId,
          session_id: sessionId,
          class_id: targetClassId
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchCandidates();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to clear roll numbers.' });
      }
    } catch (err) {
      setBannerMsg({ type: 'error', text: 'Network error clearing roll numbers.' });
    } finally {
      setProcessing(false);
    }
  };

  // 5. Export Roll List CSV
  const handleExportCsv = () => {
    if (filteredCandidates.length === 0) return;
    const headers = ['Roll No', 'Registration No', 'Student Name', 'Father Name', 'Class', 'WhatsApp'];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredCandidates.map((c) => [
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
    link.setAttribute('download', `RDBST_Roll_List_Branch_${branchId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 6. Print Roll List / Attendance Sheet
  const handlePrintRollList = () => {
    const allottedList = filteredCandidates.filter((c) => c.roll_no && String(c.roll_no).trim() !== '');
    if (allottedList.length === 0) {
      alert('No candidates with allotted roll numbers in the current filter.');
      return;
    }

    const win = window.open('', '_blank', 'width=950,height=850');
    if (!win) {
      alert('Please allow pop-ups to print the roll list.');
      return;
    }

    const branchTitle = branchInfo?.branch_name || `RDB Educational Group (Branch #${branchId})`;
    const sessionLabel = activeSession?.session_name || '';

    const rowsHtml = allottedList
      .map(
        (c, idx) => `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="font-family:monospace; font-weight:800;">${c.roll_no}</td>
          <td style="font-family:monospace;">${c.registration_no}</td>
          <td style="font-weight:700;">${c.student_name}</td>
          <td>${c.father_name || '—'}</td>
          <td>${c.class_name}</td>
          <td style="font-family:monospace;">${c.whatsapp_no || '—'}</td>
          <td style="height:28px;"></td>
        </tr>
      `
      )
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Roll Number List</title>
          <style>
            @page { size: A4; margin: 12mm; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; }
            .hdr { text-align: center; border-bottom: 2px solid #17264A; padding-bottom: 8px; margin-bottom: 12px; }
            .hdr h2 { margin: 0; color: #17264A; text-transform: uppercase; font-size: 16px; }
            .hdr p { margin: 3px 0 0; color: #475569; font-weight: 600; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #94a3b8; padding: 6px 7px; text-align: left; }
            th { background: #17264A; color: #ffffff; font-size: 10px; text-transform: uppercase; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <h2>${branchTitle}</h2>
            <p>RDB Scholarship Test (RDBST) • Allotted Roll Number Register ${sessionLabel ? `(${sessionLabel})` : ''}</p>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:28px; text-align:center;">#</th>
                <th>Roll No</th>
                <th>Reg No</th>
                <th>Candidate Name</th>
                <th>Father's Name</th>
                <th>Class</th>
                <th>WhatsApp</th>
                <th style="width:110px;">Signature</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  // Derived Class Options, Filtering & Stats
  const uniqueClasses = useMemo(() => {
    const map = new Map();
    candidates.forEach((c) => {
      if (c.class_id !== null && c.class_id !== undefined) {
        map.set(String(c.class_id), c.class_name || `Class #${c.class_id}`);
      }
    });
    return Array.from(map.entries());
  }, [candidates]);

  const filteredCandidates = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return candidates.filter((c) => {
      const matchSearch =
        !q ||
        c.registration_no?.toLowerCase().includes(q) ||
        c.roll_no?.toLowerCase().includes(q) ||
        c.student_name?.toLowerCase().includes(q) ||
        c.father_name?.toLowerCase().includes(q) ||
        c.whatsapp_no?.toLowerCase().includes(q);

      const matchClass = classFilter === 'ALL' || String(c.class_id) === String(classFilter);

      const hasRoll = Boolean(c.roll_no && String(c.roll_no).trim() !== '');
      const matchStatus =
        rollStatusFilter === 'ALL' ||
        (rollStatusFilter === 'ALLOTTED' && hasRoll) ||
        (rollStatusFilter === 'PENDING' && !hasRoll);

      return matchSearch && matchClass && matchStatus;
    });
  }, [candidates, searchTerm, classFilter, rollStatusFilter]);

  const stats = useMemo(() => {
    const total = candidates.length;
    const allotted = candidates.filter((c) => c.roll_no && String(c.roll_no).trim() !== '').length;
    const pending = total - allotted;
    return { total, allotted, pending };
  }, [candidates]);

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Hash size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Roll Number Generator</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Bulk generate sequential roll numbers or manually edit individual candidate roll numbers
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
            <span>Export Roll CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintRollList}
            disabled={stats.allotted === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] hover:bg-slate-800 text-white font-bold transition cursor-pointer disabled:opacity-50"
          >
            <Printer size={13} />
            <span>Print Roll List</span>
          </button>

          <button
            type="button"
            onClick={fetchCandidates}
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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            <span className="text-[10.5px] uppercase font-bold text-emerald-600 block">Roll Numbers Allotted</span>
            <span className="text-lg font-bold font-mono text-emerald-700">{stats.allotted}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-amber-600 block">Pending Allotment</span>
            <span className="text-lg font-bold font-mono text-amber-700">{stats.pending}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
            <Clock size={18} />
          </div>
        </div>
      </div>

      {/* Generator Control Panel */}
      <form
        onSubmit={handleGenerateRolls}
        className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xs font-bold text-slate-900">Bulk Roll Number Configuration</h3>
            <p className="text-[10.5px] text-slate-500">
              Configure roll number prefix, starting sequence, zero-padding, and sorting order
            </p>
          </div>
          <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
            <span className="text-[10.5px] font-bold text-slate-500 uppercase">Starting Format Preview:</span>
            <span className="font-mono font-extrabold text-xs text-[#17264A]">{samplePreview}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="text-[10.5px] font-bold text-slate-600 uppercase block mb-1">Roll Prefix</label>
            <input
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="e.g. RDBST26"
              className="w-full border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold bg-slate-50 focus:bg-white outline-none"
            />
          </div>

          <div>
            <label className="text-[10.5px] font-bold text-slate-600 uppercase block mb-1">Start Number</label>
            <input
              type="number"
              min="1"
              value={startNumber}
              onChange={(e) => setStartNumber(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold bg-slate-50 focus:bg-white outline-none"
            />
          </div>

          <div>
            <label className="text-[10.5px] font-bold text-slate-600 uppercase block mb-1">Number Digits</label>
            <select
              value={padLength}
              onChange={(e) => setPadLength(Number(e.target.value))}
              className="w-full border border-slate-200 rounded-xl px-3 py-1.5 font-semibold bg-slate-50 outline-none cursor-pointer"
            >
              <option value={3}>3 Digits (001)</option>
              <option value={4}>4 Digits (0001)</option>
              <option value={5}>5 Digits (00001)</option>
              <option value={6}>6 Digits (000001)</option>
            </select>
          </div>

          <div>
            <label className="text-[10.5px] font-bold text-slate-600 uppercase block mb-1">Target Class</label>
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-1.5 font-semibold bg-slate-50 outline-none cursor-pointer"
            >
              <option value="ALL">All Classes</option>
              {uniqueClasses.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10.5px] font-bold text-slate-600 uppercase block mb-1">Order By</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-1.5 font-semibold bg-slate-50 outline-none cursor-pointer"
            >
              <option value="id">Registration Order (ID)</option>
              <option value="registration_no">Registration Number</option>
              <option value="student_name">Student Name (A–Z)</option>
              <option value="class_id">Class-wise Grouping</option>
            </select>
          </div>

          <div>
            <label className="text-[10.5px] font-bold text-slate-600 uppercase block mb-1">Allotment Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-1.5 font-semibold bg-slate-50 outline-none cursor-pointer"
            >
              <option value="PENDING_ONLY">Only Pending Students</option>
              <option value="OVERWRITE_ALL">Regenerate / Overwrite All</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleClearRolls}
            disabled={processing || stats.allotted === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition cursor-pointer disabled:opacity-40"
          >
            <RotateCcw size={13} />
            <span>Clear Rolls</span>
          </button>

          <button
            type="submit"
            disabled={processing || stats.total === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {processing ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
            <span>Generate Roll Numbers</span>
          </button>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search roll no, reg no, student, father, WhatsApp..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600">
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Classes</option>
            {uniqueClasses.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>

          <select
            value={rollStatusFilter}
            onChange={(e) => setRollStatusFilter(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="ALLOTTED">Roll No Allotted</option>
            <option value="PENDING">Roll No Pending</option>
          </select>
        </div>
      </div>

      {/* Candidates Table with Inline Roll Editing */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading candidates for roll allotment...</p>
          </div>
        ) : filteredCandidates.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <Hash size={32} className="mx-auto mb-2 opacity-40" />
            <p>No candidates match your filter criteria.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Registration No</th>
                <th className="py-3 px-3.5">Candidate</th>
                <th className="py-3 px-3.5">Class</th>
                <th className="py-3 px-3.5">WhatsApp</th>
                <th className="py-3 px-3.5 w-48">Allotted Roll No</th>
                <th className="py-3 px-3.5 text-center w-24">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredCandidates.map((c, idx) => {
                const editedRoll = rowEdits[c.id] ?? '';
                const isDirty = editedRoll !== (c.roll_no || '');

                return (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                    <td className="py-2.5 px-3.5 font-mono font-bold text-slate-800 whitespace-nowrap">
                      {c.registration_no}
                    </td>

                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <div className="font-bold text-slate-900">{c.student_name}</div>
                      <div className="text-[10.5px] text-slate-500">F: {c.father_name || '—'}</div>
                    </td>

                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {c.class_name}
                      </span>
                    </td>

                    <td className="py-2.5 px-3.5 font-mono text-slate-600 whitespace-nowrap">
                      {c.whatsapp_no || '—'}
                    </td>

                    <td className="py-2.5 px-3.5">
                      <input
                        type="text"
                        placeholder="Pending"
                        value={editedRoll}
                        onChange={(e) =>
                          setRowEdits((prev) => ({
                            ...prev,
                            [c.id]: e.target.value
                          }))
                        }
                        className={`w-44 border rounded-lg px-2.5 py-1 font-mono font-bold outline-none ${
                          editedRoll
                            ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      />
                    </td>

                    <td className="py-2.5 px-3.5 text-center">
                      <button
                        type="button"
                        disabled={!isDirty || savingRowId === c.id}
                        onClick={() => handleSaveSingleRow(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#17264A] text-white text-[11px] font-bold hover:bg-slate-800 transition cursor-pointer disabled:opacity-30"
                        title="Save Roll Number"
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
    </div>
  );
}