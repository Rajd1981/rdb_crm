import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  GraduationCap, Search, RefreshCw, Printer, Eye, X,
  Users, CheckCircle2, Clock, Phone, MapPin, Hash,
  Download, UserCheck, Building2, Loader2, DoorOpen, Calendar
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

function CandidateAvatar({ src, name, className, fallbackClassName }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const initials = (name || 'S')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setImgError(true)}
        className={className}
      />
    );
  }

  return <div className={fallbackClassName}>{initials}</div>;
}

export default function RdbstApplicationsList({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [applications, setApplications] = useState([]);
  const [branchInfo, setBranchInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [rollFilter, setRollFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');

  // Active Modal Record
  const [activeApp, setActiveApp] = useState(null);

  // Format date safely
  const formatRegisteredDate = (dateStr) => {
    if (!dateStr) return '—';
    const parsed = new Date(dateStr.replace(' ', 'T'));
    if (isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  // 1. Fetch RDBST Applications for active Branch & Session DB
  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_applications_action.php?action=get_applications&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setApplications(json.data || []);
        if (json.branch_info) {
          setBranchInfo(json.branch_info);
        }
      }
    } catch (err) {
      console.error('Failed to load RDBST applications:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  // Helper to resolve photo URL safely (API_BASE_URL/../../ + DB path)
  const getPhotoUrl = (photoPath) => {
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
  };

  // Dynamic Filter Options derived from loaded records
  const uniqueClasses = useMemo(() => {
    const map = new Map();
    applications.forEach((app) => {
      if (app.class_id !== null && app.class_id !== undefined) {
        map.set(String(app.class_id), app.class_name || `Class #${app.class_id}`);
      }
    });
    return Array.from(map.entries());
  }, [applications]);

  const uniqueSources = useMemo(() => {
    const set = new Set();
    applications.forEach((app) => {
      if (app.reference_source && app.reference_source.trim() !== '') {
        set.add(app.reference_source.trim());
      }
    });
    return Array.from(set);
  }, [applications]);

  // 2. Client-Side Filtering (includes reference_name, room_no, seat_no)
  const filteredApplications = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return applications.filter((app) => {
      const matchSearch =
        !q ||
        app.registration_no?.toLowerCase().includes(q) ||
        app.roll_no?.toLowerCase().includes(q) ||
        app.student_name?.toLowerCase().includes(q) ||
        app.father_name?.toLowerCase().includes(q) ||
        app.mother_name?.toLowerCase().includes(q) ||
        app.whatsapp_no?.toLowerCase().includes(q) ||
        app.address?.toLowerCase().includes(q) ||
        app.reference_source?.toLowerCase().includes(q) ||
        app.reference_name?.toLowerCase().includes(q) ||
        String(app.room_no || '').toLowerCase().includes(q) ||
        String(app.seat_no || '').toLowerCase().includes(q);

      const matchClass =
        classFilter === 'ALL' || String(app.class_id) === String(classFilter);

      const hasRoll = Boolean(app.roll_no && String(app.roll_no).trim() !== '');
      const matchRoll =
        rollFilter === 'ALL' ||
        (rollFilter === 'ALLOTTED' && hasRoll) ||
        (rollFilter === 'PENDING' && !hasRoll);

      const matchSource =
        sourceFilter === 'ALL' ||
        (app.reference_source || '').trim() === sourceFilter;

      return matchSearch && matchClass && matchRoll && matchSource;
    });
  }, [applications, searchTerm, classFilter, rollFilter, sourceFilter]);

  // 3. Summary KPIs
  const stats = useMemo(() => {
    const total = filteredApplications.length;
    const rollAllotted = filteredApplications.filter(
      (a) => a.roll_no && String(a.roll_no).trim() !== ''
    ).length;
    const rollPending = total - rollAllotted;

    return { total, rollAllotted, rollPending };
  }, [filteredApplications]);

  // 4. CSV Export of Filtered Applications
  const handleExportCsv = () => {
    if (filteredApplications.length === 0) return;

    const headers = [
      'Registration No',
      'Roll No',
      'Room No',
      'Seat No',
      'Student Name',
      'Class',
      'Father Name',
      'Mother Name',
      'WhatsApp No',
      'Address',
      'Reference Source',
      'Reference Name',
      'Registered At'
    ];

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredApplications.map((a) => [
      a.registration_no,
      a.roll_no || 'Pending',
      a.room_no || '',
      a.seat_no || '',
      a.student_name,
      a.class_name,
      a.father_name,
      a.mother_name,
      a.whatsapp_no,
      a.address,
      a.reference_source || '',
      a.reference_name || '',
      a.registered_at || ''
    ].map(escapeCsv).join(','));

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `RDBST_Applications_Branch_${branchId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 5. Print Application Slip
  const handlePrintSlip = (app = activeApp) => {
    if (!app) return;

    const printWindow = window.open('', '_blank', 'width=850,height=900');
    if (!printWindow) {
      alert('Pop-up blocked. Please allow pop-ups for this site to preview and print.');
      return;
    }

    const photoSrc = getPhotoUrl(app.student_photo);
    const branchTitle = branchInfo?.branch_name || `RDB Educational Group (Branch #${branchId})`;
    const sessionLabel = activeSession?.session_name || '';
    const refText = app.reference_source
      ? `${app.reference_source}${app.reference_name ? ` (${app.reference_name})` : ''}`
      : (app.reference_name || 'Direct / Walk-in');
    const seatingText = (app.room_no || app.seat_no)
      ? `Room: ${app.room_no || '—'} | Seat: ${app.seat_no || '—'}`
      : 'Not Allotted Yet';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Application - ${app.registration_no}</title>
          <style>
            @page { size: auto; margin: 14mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 20px; font-size: 12px; }
            .card { border: 1.5px solid #17264A; border-radius: 12px; padding: 20px; }
            .header { text-align: center; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 16px; }
            .title { font-size: 18px; font-weight: 800; color: #17264A; margin: 0; text-transform: uppercase; }
            .subtitle { font-size: 11px; color: #475569; margin-top: 4px; font-weight: 600; }
            .badge { display: inline-block; margin-top: 8px; padding: 4px 14px; border-radius: 999px; background: #17264A; color: #f2a900; font-size: 10px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
            .top-section { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
            .info-table { width: 100%; border-collapse: collapse; }
            .info-table td { border: 1px solid #cbd5e1; padding: 7px 10px; font-size: 12px; }
            .label { background: #f8fafc; font-weight: 700; color: #334155; width: 32%; }
            .photo-box { width: 115px; height: 135px; border: 1.5px solid #94a3b8; border-radius: 8px; display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0; background: #f8fafc; font-size: 10px; color: #64748b; text-align: center; }
            .photo-box img { width: 100%; height: 100%; object-fit: cover; }
            .footer-sig { display: flex; justify-content: space-between; margin-top: 50px; padding-top: 10px; font-size: 11px; font-weight: 600; color: #475569; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <h1 class="title">RDB Scholarship Test (RDBST)</h1>
              <div class="subtitle">${branchTitle} ${sessionLabel ? `• Session ${sessionLabel}` : ''}</div>
              <div><span class="badge">Candidate Application Summary</span></div>
            </div>

            <div class="top-section">
              <table class="info-table">
                <tr>
                  <td class="label">Registration No</td>
                  <td style="font-family: monospace; font-weight: 800; font-size: 13px;">${app.registration_no || '—'}</td>
                </tr>
                <tr>
                  <td class="label">Allotted Roll No</td>
                  <td style="font-family: monospace; font-weight: 800; font-size: 13px; color: #15803d;">${app.roll_no || 'Pending Allotment'}</td>
                </tr>
                <tr>
                  <td class="label">Room & Seat No</td>
                  <td style="font-weight: 700;">${seatingText}</td>
                </tr>
                <tr>
                  <td class="label">Applying For Class</td>
                  <td style="font-weight: 700;">${app.class_name || '—'}</td>
                </tr>
                <tr>
                  <td class="label">Student Name</td>
                  <td style="font-weight: 800; text-transform: uppercase;">${app.student_name || '—'}</td>
                </tr>
                <tr>
                  <td class="label">Father's Name</td>
                  <td>${app.father_name || '—'}</td>
                </tr>
                <tr>
                  <td class="label">Mother's Name</td>
                  <td>${app.mother_name || '—'}</td>
                </tr>
                <tr>
                  <td class="label">WhatsApp Contact</td>
                  <td style="font-family: monospace; font-weight: 700;">${app.whatsapp_no || '—'}</td>
                </tr>
                <tr>
                  <td class="label">Reference</td>
                  <td>${refText}</td>
                </tr>
                <tr>
                  <td class="label">Registered At</td>
                  <td>${formatRegisteredDate(app.registered_at)}</td>
                </tr>
                <tr>
                  <td class="label">Residential Address</td>
                  <td>${app.address || '—'}</td>
                </tr>
              </table>

              <div class="photo-box">
                ${photoSrc ? `<img src="${photoSrc}" alt="Student Photo" onerror="this.parentElement.innerHTML='Candidate<br/>Photograph'" />` : 'Candidate<br/>Photograph'}
              </div>
            </div>

            <div class="footer-sig">
              <div>Candidate / Guardian Signature</div>
              <div>Authorized RDBST Coordinator</div>
            </div>
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <GraduationCap size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Applications Register</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Manage scholarship registrations, roll number allotments, seating, and student profiles for the active branch session
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredApplications.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            <Download size={13} />
            <span className="font-semibold">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={fetchApplications}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span className="font-semibold">Refresh List</span>
          </button>
        </div>
      </div>

      {/* Summary Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Total Applicants Filtered</span>
            <span className="text-lg font-bold text-slate-800">{stats.total}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
            <Users size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-emerald-600 block">Roll Number Allotted</span>
            <span className="text-lg font-bold font-mono text-emerald-700">{stats.rollAllotted}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-amber-600 block">Roll Number Pending</span>
            <span className="text-lg font-bold font-mono text-amber-700">{stats.rollPending}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
            <Clock size={18} />
          </div>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 max-w-md w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search reg no, roll, room, student, parent, WhatsApp, reference..."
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
            value={rollFilter}
            onChange={(e) => setRollFilter(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Roll Statuses</option>
            <option value="ALLOTTED">Roll No Allotted</option>
            <option value="PENDING">Roll No Pending</option>
          </select>

          {uniqueSources.length > 0 && (
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
            >
              <option value="ALL">All Reference Sources</option>
              {uniqueSources.map((src) => (
                <option key={src} value={src}>{src}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Applications Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading RDBST applications from branch session...</p>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <GraduationCap size={32} className="mx-auto mb-2 opacity-40" />
            <p>No RDBST applications match your current filters.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3 w-10 text-center">#</th>
                <th className="py-3 px-3">Reg & Roll No</th>
                <th className="py-3 px-3">Room & Seat</th>
                <th className="py-3 px-3">Candidate</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">Parents</th>
                <th className="py-3 px-3">WhatsApp</th>
                <th className="py-3 px-3">Address</th>
                <th className="py-3 px-3">Reference</th>
                <th className="py-3 px-3">Registered At</th>
                <th className="py-3 px-3 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredApplications.map((app, idx) => {
                const photoSrc = getPhotoUrl(app.student_photo);

                return (
                  <tr key={app.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3 text-center font-mono text-slate-400">{idx + 1}</td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">
                        <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                          {app.registration_no}
                        </span>
                      </div>
                      <div className="mt-1">
                        {app.roll_no ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Hash size={10} /> {app.roll_no}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Roll Pending
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {app.room_no || app.seat_no ? (
                        <div className="space-y-0.5 text-[11px] font-mono">
                          <div className="font-bold text-slate-800">Room: {app.room_no || '—'}</div>
                          <div className="text-slate-500">Seat: {app.seat_no || '—'}</div>
                        </div>
                      ) : (
                        <span className="text-[10.5px] text-slate-400">Not Allotted</span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <CandidateAvatar
                          src={photoSrc}
                          name={app.student_name}
                          className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
                          fallbackClassName="h-9 w-9 rounded-full bg-[#17264A] text-[#f2a900] font-bold text-[11px] flex items-center justify-center shrink-0"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{app.student_name}</div>
                          <div className="text-[10px] font-mono text-slate-400">ID: #{app.id}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {app.class_name}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">F: {app.father_name || '—'}</div>
                      <div className="text-[10.5px] text-slate-500">M: {app.mother_name || '—'}</div>
                    </td>

                    <td className="py-3 px-3 font-mono font-semibold text-slate-700 whitespace-nowrap">
                      {app.whatsapp_no || '—'}
                    </td>

                    <td className="py-3 px-3 max-w-[160px] truncate text-slate-600" title={app.address}>
                      {app.address || '—'}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {app.reference_source || app.reference_name ? (
                        <div className="space-y-0.5">
                          {app.reference_source && (
                            <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                              {app.reference_source}
                            </span>
                          )}
                          {app.reference_name && (
                            <div className="text-[10.5px] font-medium text-slate-600">
                              {app.reference_name}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-[10.5px] text-slate-600 font-medium">
                      {formatRegisteredDate(app.registered_at)}
                    </td>

                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveApp(app)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                          title="View Application Details"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintSlip(app)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                          title="Print Application Slip"
                        >
                          <Printer size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* APPLICANT DETAILS MODAL */}
      {activeApp && createPortal(
        <div
          className="fixed inset-0 z-[999999] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto"
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <UserCheck size={15} className="text-[#17264A]" />
                RDBST Application ({activeApp.registration_no}) • ID #{activeApp.id}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePrintSlip(activeApp)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] text-white text-xs font-bold hover:bg-slate-800 cursor-pointer shadow-xs transition-colors"
                >
                  <Printer size={13} />
                  <span>Print Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveApp(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/50 space-y-4">
              <div className="flex items-center gap-4 border-b border-slate-200 pb-4">
                <CandidateAvatar
                  src={getPhotoUrl(activeApp.student_photo)}
                  name={activeApp.student_name}
                  className="h-20 w-20 rounded-xl object-cover border-2 border-white shadow-sm shrink-0"
                  fallbackClassName="h-20 w-20 rounded-xl bg-[#17264A] text-[#f2a900] font-extrabold text-xl flex items-center justify-center shrink-0"
                />

                <div className="space-y-1.5">
                  <h3 className="text-base font-extrabold text-slate-900">{activeApp.student_name}</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-100 text-blue-800">
                      {activeApp.class_name}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-slate-200 text-slate-800">
                      Reg: {activeApp.registration_no}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold ${
                      activeApp.roll_no
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      Roll: {activeApp.roll_no || 'Pending'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-purple-100 text-purple-800">
                      Branch #{activeApp.branch_id || branchId}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Father's Name</span>
                  <span className="font-bold text-slate-800">{activeApp.father_name || '—'}</span>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Mother's Name</span>
                  <span className="font-bold text-slate-800">{activeApp.mother_name || '—'}</span>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">WhatsApp Number</span>
                  <span className="font-mono font-bold text-emerald-700 flex items-center gap-1 mt-0.5">
                    <Phone size={12} /> {activeApp.whatsapp_no || '—'}
                  </span>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Room & Seat Allotment</span>
                  <span className="font-mono font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                    <DoorOpen size={13} className="text-slate-500" />
                    Room: {activeApp.room_no || '—'} • Seat: {activeApp.seat_no || '—'}
                  </span>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Reference Source</span>
                  <span className="font-bold text-slate-800">{activeApp.reference_source || 'Direct / Not Specified'}</span>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Reference Name</span>
                  <span className="font-bold text-slate-800">{activeApp.reference_name || '—'}</span>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200 sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Registered Date & Time</span>
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5 mt-0.5">
                    <Calendar size={12} className="text-slate-400" />
                    {formatRegisteredDate(activeApp.registered_at)}
                  </span>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200 sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Residential Address</span>
                  <span className="font-semibold text-slate-700 flex items-start gap-1 mt-0.5">
                    <MapPin size={13} className="text-slate-400 shrink-0 mt-0.5" />
                    {activeApp.address || '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}