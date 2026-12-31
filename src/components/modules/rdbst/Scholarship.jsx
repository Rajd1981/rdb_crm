import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Award, Upload, Sparkles, Search, RefreshCw, Download, Printer,
  Plus, Trash2, CheckCircle2, Users, Trophy, Save, FileSpreadsheet,
  Building2, Loader2, X, AlertCircle
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const DEFAULT_SLABS = [
  { id: 1, min_percent: 90, max_percent: 100, scholarship_percent: 100, title: '100% Merit Full Scholarship' },
  { id: 2, min_percent: 80, max_percent: 89.99, scholarship_percent: 75, title: '75% Platinum Scholarship' },
  { id: 3, min_percent: 70, max_percent: 79.99, scholarship_percent: 50, title: '50% Gold Scholarship' },
  { id: 4, min_percent: 60, max_percent: 69.99, scholarship_percent: 25, title: '25% Silver Scholarship' }
];

export default function RdbstScholarshipMarks({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [students, setStudents] = useState([]);
  const [branchInfo, setBranchInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bannerMsg, setBannerMsg] = useState(null);

  // Scholarship Slabs State
  const [slabs, setSlabs] = useState(DEFAULT_SLABS);
  const [showSlabPanel, setShowSlabPanel] = useState(true);

  // Inline Edits State: { [registration_no]: { obtained_marks, max_marks } }
  const [inlineMarks, setInlineMarks] = useState({});

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const fileInputRef = useRef(null);

  // 1. Fetch Students & Marks
  const fetchMarksList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_scholarship_marks_action.php?action=get_marks_list&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const list = json.data || [];
        setStudents(list);
        if (json.branch_info) setBranchInfo(json.branch_info);

        const initialEdits = {};
        list.forEach((s) => {
          initialEdits[s.registration_no] = {
            obtained_marks: s.obtained_marks !== null ? String(s.obtained_marks) : '',
            max_marks: s.max_marks !== null ? String(s.max_marks) : '100'
          };
        });
        setInlineMarks(initialEdits);
      }
    } catch (err) {
      console.error('Failed to fetch scholarship marks:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchMarksList();
  }, [fetchMarksList]);

  // 2. Download Sample CSV Template pre-filled with registered candidates
  const handleDownloadTemplate = () => {
    const headers = ['registration_no', 'roll_no', 'student_name', 'class_name', 'max_marks', 'obtained_marks', 'remarks'];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = students.map((s) => [
      s.registration_no,
      s.roll_no || '',
      s.student_name,
      s.class_name,
      s.max_marks ?? 100,
      s.obtained_marks ?? '',
      s.remarks ?? ''
    ].map(escapeCsv).join(','));

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `RDBST_Marks_Template_Branch_${branchId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 3. Parse & Upload CSV Marks File
  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
    if (lines.length < 2) {
      setBannerMsg({ type: 'error', text: 'CSV file appears to be empty or missing data rows.' });
      return;
    }

    const parseCsvLine = (line) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
    const regIdx = headers.findIndex((h) => h.includes('reg'));
    const rollIdx = headers.findIndex((h) => h.includes('roll'));
    const maxIdx = headers.findIndex((h) => h.includes('max'));
    const obtIdx = headers.findIndex((h) => h.includes('obtained') || h === 'marks');
    const remIdx = headers.findIndex((h) => h.includes('remark'));

    if ((regIdx === -1 && rollIdx === -1) || obtIdx === -1) {
      setBannerMsg({
        type: 'error',
        text: 'CSV must contain "registration_no" (or "roll_no") and "obtained_marks" columns.'
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const records = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const obtVal = cols[obtIdx];
      if (obtVal === undefined || obtVal === '') continue;

      records.push({
        registration_no: regIdx !== -1 ? cols[regIdx] : '',
        roll_no: rollIdx !== -1 ? cols[rollIdx] : '',
        max_marks: maxIdx !== -1 && cols[maxIdx] ? Number(cols[maxIdx]) : 100,
        obtained_marks: Number(obtVal),
        remarks: remIdx !== -1 ? cols[remIdx] : ''
      });
    }

    if (records.length === 0) {
      setBannerMsg({ type: 'error', text: 'No rows with valid obtained_marks found in CSV.' });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    await submitMarksRecords(records);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 4. Save Inline Edited Marks
  const handleSaveInlineMarks = async () => {
    const records = [];
    students.forEach((s) => {
      const entry = inlineMarks[s.registration_no];
      if (entry && entry.obtained_marks !== '' && !isNaN(Number(entry.obtained_marks))) {
        records.push({
          registration_no: s.registration_no,
          roll_no: s.roll_no || '',
          max_marks: Number(entry.max_marks) || 100,
          obtained_marks: Number(entry.obtained_marks)
        });
      }
    });

    if (records.length === 0) {
      setBannerMsg({ type: 'error', text: 'Enter obtained marks for at least one student before saving.' });
      return;
    }

    await submitMarksRecords(records);
  };

  const submitMarksRecords = async (records) => {
    setSubmitting(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_scholarship_marks_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'upload_marks',
          branch_id: branchId,
          session_id: sessionId,
          records
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        const extra = json.skipped_count > 0 ? ` (${json.skipped_count} unmatched rows skipped)` : '';
        setBannerMsg({ type: 'success', text: `${json.message}${extra}` });
        await fetchMarksList();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to save marks.' });
      }
    } catch (err) {
      setBannerMsg({ type: 'error', text: 'Network error while saving marks.' });
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Generate Scholarships & Ranks from Uploaded Marks
  const handleGenerateScholarships = async () => {
    setSubmitting(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_scholarship_marks_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'generate_scholarships',
          branch_id: branchId,
          session_id: sessionId,
          slabs
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchMarksList();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to generate scholarships.' });
      }
    } catch (err) {
      setBannerMsg({ type: 'error', text: 'Error generating scholarships.' });
    } finally {
      setSubmitting(false);
    }
  };

  // Slab Helpers
  const addSlab = () => {
    setSlabs((prev) => [
      ...prev,
      { id: Date.now(), min_percent: 50, max_percent: 59.99, scholarship_percent: 15, title: '15% Merit Scholarship' }
    ]);
  };

  const updateSlab = (id, field, value) => {
    setSlabs((prev) =>
      prev.map((sl) => (sl.id === id ? { ...sl, [field]: value } : sl))
    );
  };

  const removeSlab = (id) => {
    setSlabs((prev) => prev.filter((sl) => sl.id !== id));
  };

  // Print Scholarship Result / Award Certificate
  const handlePrintAward = (stu) => {
    const win = window.open('', '_blank', 'width=850,height=700');
    if (!win) {
      alert('Please allow pop-ups to print the scholarship certificate.');
      return;
    }

    const branchTitle = branchInfo?.branch_name || `RDB Educational Group (Branch #${branchId})`;
    const sessionLabel = activeSession?.session_name || '';

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Scholarship Result - ${stu.registration_no}</title>
          <style>
            @page { size: landscape; margin: 12mm; }
            body { font-family: "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; }
            .cert { border: 4px double #17264A; border-radius: 16px; padding: 28px 36px; text-align: center; background: #fffdf7; }
            .org { font-size: 22px; font-weight: 900; color: #17264A; text-transform: uppercase; letter-spacing: 0.04em; }
            .sub { font-size: 12px; color: #475569; font-weight: 600; margin-top: 4px; }
            .ribbon { display: inline-block; margin: 14px 0; padding: 6px 22px; background: #17264A; color: #f2a900; font-weight: 800; font-size: 13px; border-radius: 999px; letter-spacing: 0.08em; text-transform: uppercase; }
            .name { font-size: 24px; font-weight: 900; color: #0f172a; margin: 10px 0 4px; text-transform: uppercase; }
            .meta { font-size: 13px; color: #334155; margin-bottom: 18px; }
            .box-grid { display: flex; justify-content: center; gap: 18px; margin: 18px 0; }
            .stat-box { border: 1.5px solid #cbd5e1; background: #ffffff; border-radius: 10px; padding: 12px 22px; min-width: 130px; }
            .stat-label { font-size: 10px; text-transform: uppercase; font-weight: 700; color: #64748b; }
            .stat-val { font-size: 18px; font-weight: 900; color: #17264A; margin-top: 4px; }
            .award-banner { margin-top: 16px; padding: 12px; background: #ecfdf5; border: 1.5px solid #10b981; border-radius: 10px; font-size: 16px; font-weight: 800; color: #065f46; }
            .sigs { display: flex; justify-content: space-between; margin-top: 48px; font-size: 12px; font-weight: 700; color: #334155; }
          </style>
        </head>
        <body>
          <div class="cert">
            <div class="org">${branchTitle}</div>
            <div class="sub">RDB Scholarship Test (RDBST) ${sessionLabel ? `• Session ${sessionLabel}` : ''}</div>
            <div class="ribbon">Official Score Card & Scholarship Award</div>

            <div class="name">${stu.student_name}</div>
            <div class="meta">
              S/D of <strong>${stu.father_name || '—'}</strong>  | 
              Class: <strong>${stu.class_name}</strong>  | 
              Reg No: <strong>${stu.registration_no}</strong>  | 
              Roll No: <strong>${stu.roll_no || '—'}</strong>
            </div>

            <div class="box-grid">
              <div class="stat-box">
                <div class="stat-label">Marks Obtained</div>
                <div class="stat-val">${stu.obtained_marks ?? 0} / ${stu.max_marks ?? 100}</div>
              </div>
              <div class="stat-box">
                <div class="stat-label">Percentage</div>
                <div class="stat-val">${stu.percentage ?? 0}%</div>
              </div>
              <div class="stat-box">
                <div class="stat-label">Branch Rank</div>
                <div class="stat-val">#${stu.rank_no || '—'}</div>
              </div>
            </div>

            <div class="award-banner">
              Awarded: ${stu.scholarship_title || 'Participated'} (${Number(stu.scholarship_percent || 0)}% Fee Waiver)
            </div>

            <div class="sigs">
              <div>Exam Controller</div>
              <div>Principal / Director</div>
            </div>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  // Filters & KPIs
  const uniqueClasses = useMemo(() => {
    const map = new Map();
    students.forEach((s) => {
      if (s.class_id !== null && s.class_id !== undefined) {
        map.set(String(s.class_id), s.class_name || `Class #${s.class_id}`);
      }
    });
    return Array.from(map.entries());
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchSearch =
        !q ||
        s.registration_no?.toLowerCase().includes(q) ||
        s.roll_no?.toLowerCase().includes(q) ||
        s.student_name?.toLowerCase().includes(q) ||
        s.father_name?.toLowerCase().includes(q);

      const matchClass = classFilter === 'ALL' || String(s.class_id) === String(classFilter);

      const hasMarks = s.obtained_marks !== null && s.obtained_marks !== undefined;
      const hasScholarship = Number(s.scholarship_percent || 0) > 0;

      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'UPLOADED' && hasMarks) ||
        (statusFilter === 'PENDING_MARKS' && !hasMarks) ||
        (statusFilter === 'AWARDED' && hasScholarship);

      return matchSearch && matchClass && matchStatus;
    });
  }, [students, searchTerm, classFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = students.length;
    const uploaded = students.filter((s) => s.obtained_marks !== null).length;
    const awarded = students.filter((s) => Number(s.scholarship_percent || 0) > 0).length;
    return { total, uploaded, awarded };
  }, [students]);

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Top Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Award size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Marks Upload & Scholarship Generator</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Upload exam marks via CSV or inline entry and automatically compute ranks & scholarship awards
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleCsvUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleDownloadTemplate}
            disabled={students.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet size={13} />
            <span>Marks CSV Template</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={submitting}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold transition cursor-pointer disabled:opacity-50"
          >
            <Upload size={13} />
            <span>Upload Marks CSV</span>
          </button>

          <button
            type="button"
            onClick={handleSaveInlineMarks}
            disabled={submitting}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold transition cursor-pointer disabled:opacity-50"
          >
            <Save size={13} />
            <span>Save Entered Marks</span>
          </button>

          <button
            type="button"
            onClick={handleGenerateScholarships}
            disabled={submitting || stats.uploaded === 0}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <Sparkles size={13} />
            <span>Generate Scholarships</span>
          </button>

          <button
            type="button"
            onClick={fetchMarksList}
            disabled={loading}
            className="p-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Feedback Notification Banner */}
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
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Total Registered Candidates</span>
            <span className="text-lg font-bold text-slate-800">{stats.total}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
            <Users size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-blue-600 block">Marks Uploaded</span>
            <span className="text-lg font-bold font-mono text-blue-700">
              {stats.uploaded} / {stats.total}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
            <CheckCircle2 size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-amber-600 block">Scholarships Awarded</span>
            <span className="text-lg font-bold font-mono text-amber-700">{stats.awarded}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
            <Trophy size={18} />
          </div>
        </div>
      </div>

      {/* Scholarship Slabs Configuration Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-900">Scholarship Percentage Slabs (Mark-Range Rules)</h3>
            <p className="text-[10.5px] text-slate-500">
              Define percentage ranges used when clicking “Generate Scholarships”
            </p>
          </div>
          <div className="flex items-center gap-2">
            {showSlabPanel && (
              <button
                type="button"
                onClick={addSlab}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer"
              >
                <Plus size={12} /> Add Slab
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSlabPanel(!showSlabPanel)}
              className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
            >
              {showSlabPanel ? 'Hide Slabs' : 'Configure Slabs'}
            </button>
          </div>
        </div>

        {showSlabPanel && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
            {slabs.map((slab) => (
              <div key={slab.id} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/70 space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <input
                    type="text"
                    value={slab.title}
                    onChange={(e) => updateSlab(slab.id, 'title', e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 outline-none"
                    placeholder="Scholarship Title"
                  />
                  {slabs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSlab(slab.id)}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                  <div>
                    <label className="text-slate-400 font-bold block">Min %</label>
                    <input
                      type="number"
                      step="0.01"
                      value={slab.min_percent}
                      onChange={(e) => updateSlab(slab.id, 'min_percent', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-1.5 py-1 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 font-bold block">Max %</label>
                    <input
                      type="number"
                      step="0.01"
                      value={slab.max_percent}
                      onChange={(e) => updateSlab(slab.id, 'max_percent', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-1.5 py-1 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-emerald-600 font-bold block">Waiver %</label>
                    <input
                      type="number"
                      step="1"
                      value={slab.scholarship_percent}
                      onChange={(e) => updateSlab(slab.id, 'scholarship_percent', e.target.value)}
                      className="w-full bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg px-1.5 py-1 font-mono font-bold"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search reg no, roll no, student, father..."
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="UPLOADED">Marks Uploaded</option>
            <option value="PENDING_MARKS">Marks Pending</option>
            <option value="AWARDED">Scholarship Awarded</option>
          </select>
        </div>
      </div>

      {/* Marks & Scholarship Results Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading scholarship marks table...</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <Award size={32} className="mx-auto mb-2 opacity-40" />
            <p>No candidates match your filter criteria.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3 w-12 text-center">Rank</th>
                <th className="py-3 px-3">Reg & Roll No</th>
                <th className="py-3 px-3">Candidate</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3 w-28">Obtained Marks</th>
                <th className="py-3 px-3 w-24">Max Marks</th>
                <th className="py-3 px-3">Percentage</th>
                <th className="py-3 px-3">Generated Scholarship</th>
                <th className="py-3 px-3 text-center w-20">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredStudents.map((stu) => {
                const editRow = inlineMarks[stu.registration_no] || { obtained_marks: '', max_marks: '100' };
                const hasAward = Number(stu.scholarship_percent || 0) > 0;

                return (
                  <tr key={stu.student_id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-3 text-center font-mono font-bold">
                      {stu.rank_no ? (
                        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#17264A] text-[#f2a900] text-[10.5px]">
                          #{stu.rank_no}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{stu.registration_no}</div>
                      <div className="text-[10.5px] font-mono text-slate-500">
                        Roll: {stu.roll_no || 'Pending'}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-bold text-slate-900">{stu.student_name}</div>
                      <div className="text-[10.5px] text-slate-500">F: {stu.father_name || '—'}</div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {stu.class_name}
                      </span>
                    </td>

                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Marks"
                        value={editRow.obtained_marks}
                        onChange={(e) =>
                          setInlineMarks((prev) => ({
                            ...prev,
                            [stu.registration_no]: {
                              ...editRow,
                              obtained_marks: e.target.value
                            }
                          }))
                        }
                        className="w-24 border border-slate-200 rounded-lg px-2 py-1 font-mono font-bold text-slate-900 bg-white focus:border-[#17264A] outline-none"
                      />
                    </td>

                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        step="1"
                        value={editRow.max_marks}
                        onChange={(e) =>
                          setInlineMarks((prev) => ({
                            ...prev,
                            [stu.registration_no]: {
                              ...editRow,
                              max_marks: e.target.value
                            }
                          }))
                        }
                        className="w-20 border border-slate-200 rounded-lg px-2 py-1 font-mono text-slate-600 bg-slate-50 focus:border-[#17264A] outline-none"
                      />
                    </td>

                    <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                      {stu.percentage !== null && stu.percentage !== undefined ? (
                        <span className="text-slate-800">{stu.percentage}%</span>
                      ) : (
                        <span className="text-slate-400 font-normal">Pending</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {stu.scholarship_title ? (
                        <div>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                              hasAward
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {hasAward && <Award size={11} />}
                            {stu.scholarship_title}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10.5px] text-slate-400">Not Generated</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        disabled={stu.obtained_marks === null}
                        onClick={() => handlePrintAward(stu)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer disabled:opacity-30"
                        title="Print Score Card & Scholarship Certificate"
                      >
                        <Printer size={13} />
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