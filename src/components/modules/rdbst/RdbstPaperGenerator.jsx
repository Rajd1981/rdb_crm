import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText, Wand2, Download, RefreshCw, Building2, DoorOpen,
  CheckCircle2, AlertCircle, Loader2, X, FileArchive, Search, Users
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function RdbstPaperGenerator({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [students, setStudents] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [classesMap, setClassesMap] = useState({});
  const [branchInfo, setBranchInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingSingleId, setGeneratingSingleId] = useState(null);
  const [bannerMsg, setBannerMsg] = useState(null);

  // Filters
  const [selectedRoom, setSelectedRoom] = useState('ALL');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Batch Generation Output
  const [batchOutput, setBatchOutput] = useState(null);

  // Resolve downloadable URL relative to backend public root
  const getDownloadUrl = (relPath) => {
    if (!relPath) return '#';
    const cleanBase = API_BASE_URL.replace(/\/+$/, '');
    const cleanPath = relPath.replace(/^\/+/, '');
    try {
      return new URL(`../${cleanPath}`, `${cleanBase}/`).href;
    } catch {
      return `${cleanBase}/../${cleanPath}`;
    }
  };

  // 1. Fetch Seated Candidates & Uploaded Class Templates
  const fetchSetup = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_paper_generator_action.php?action=get_generator_setup&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setStudents(json.data || []);
        setTemplates(json.templates || []);
        setClassesMap(json.classes || {});
        if (json.branch_info) setBranchInfo(json.branch_info);
      }
    } catch (err) {
      console.error('Failed to load paper generator setup:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchSetup();
  }, [fetchSetup]);

  // Distinct Rooms
  const roomNames = useMemo(() => {
    const set = new Set();
    students.forEach((s) => {
      if (s.room_no && String(s.room_no).trim() !== '') {
        set.add(String(s.room_no).trim());
      }
    });
    return Array.from(set);
  }, [students]);

  // Filtered Students (always preserved in exact Room -> Seat order)
  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchRoom =
        selectedRoom === 'ALL' || String(s.room_no || '').trim() === selectedRoom;
      const matchClass =
        selectedClass === 'ALL' || String(s.class_id) === String(selectedClass);
      const matchSearch =
        !q ||
        s.student_name?.toLowerCase().includes(q) ||
        s.roll_no?.toLowerCase().includes(q) ||
        s.registration_no?.toLowerCase().includes(q) ||
        String(s.seat_no || '').toLowerCase().includes(q);
      return matchRoom && matchClass && matchSearch;
    });
  }, [students, selectedRoom, selectedClass, searchTerm]);

  const missingTemplateCount = useMemo(
    () => filteredStudents.filter((s) => !s.has_template).length,
    [filteredStudents]
  );

  // 2. Generate Merged & Individual MS Word (.DOCX) Files in Seating Order
  const handleGeneratePapers = async (singleStudent = null) => {
    const targetIds = singleStudent ? [singleStudent.id] : filteredStudents.map((s) => s.id);
    if (targetIds.length === 0) {
      setBannerMsg({ type: 'error', text: 'No seated candidates selected for paper generation.' });
      return;
    }

    if (singleStudent) {
      setGeneratingSingleId(singleStudent.id);
    } else {
      setGenerating(true);
      setBatchOutput(null);
    }
    setBannerMsg(null);

    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_paper_generator_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'generate_papers',
          branch_id: branchId,
          session_id: sessionId,
          room_no: singleStudent ? singleStudent.room_no : selectedRoom,
          class_id: singleStudent ? singleStudent.class_id : selectedClass,
          student_ids: targetIds
        })
      });
      const json = await res.json();

      if (json.status === 'success') {
        if (singleStudent) {
          // Trigger immediate download of single student's .docx
          const link = document.createElement('a');
          link.href = getDownloadUrl(json.merged_docx_url);
          link.download = `${singleStudent.room_no}_${singleStudent.seat_no}_${singleStudent.student_name}.docx`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setBannerMsg({
            type: 'success',
            text: `Downloaded personalized .docx for ${singleStudent.student_name} (${singleStudent.room_no} / ${singleStudent.seat_no}).`
          });
        } else {
          setBatchOutput(json);
          setBannerMsg({ type: 'success', text: json.message });
        }
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to generate Word papers.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error while generating MS Word papers.' });
    } finally {
      setGenerating(false);
      setGeneratingSingleId(null);
    }
  };

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <FileText size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Seating-Wise Question Paper Generator (.DOCX)</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Generates personalized MS Word (.docx) question papers with pre-filled student details ordered by Room & Seat
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchSetup}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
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

      {/* Uploaded Class Templates Readiness Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
            Class .DOCX Template Status (From RDBST Paper Upload)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {templates.length === 0 ? (
            <span className="text-slate-400">No eligible scholarship classes configured for this branch.</span>
          ) : (
            templates.map((tpl) => (
              <div
                key={tpl.class_id}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
                  tpl.uploaded
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50/70 border-rose-200 text-rose-700'
                }`}
              >
                {tpl.uploaded ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                <span>{tpl.class_name}:</span>
                <span className="font-mono font-normal">
                  {tpl.uploaded ? tpl.original_filename : 'Template Missing'}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Room Selection & Batch MS Word Generation Panel */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Room Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10.5px] font-bold uppercase text-slate-500 mr-1">Exam Room:</span>
            <button
              type="button"
              onClick={() => {
                setSelectedRoom('ALL');
                setBatchOutput(null);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                selectedRoom === 'ALL'
                  ? 'bg-[#17264A] text-[#f2a900]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Seated Rooms ({students.length})
            </button>

            {roomNames.map((rName) => {
              const cnt = students.filter((s) => String(s.room_no).trim() === rName).length;
              return (
                <button
                  key={rName}
                  type="button"
                  onClick={() => {
                    setSelectedRoom(rName);
                    setBatchOutput(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                    selectedRoom === rName
                      ? 'bg-[#17264A] text-[#f2a900]'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {rName} ({cnt})
                </button>
              );
            })}
          </div>

          {/* Class Filter, Search & Generate Button */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setBatchOutput(null);
              }}
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
            >
              <option value="ALL">All Classes (Mixed Seating Order)</option>
              {Object.entries(classesMap).map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>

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

            <button
              type="button"
              disabled={generating || filteredStudents.length === 0 || missingTemplateCount > 0}
              onClick={() => handleGeneratePapers(null)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-bold shadow-xs transition cursor-pointer disabled:opacity-40"
            >
              {generating ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
              <span>
                {generating
                  ? 'Generating MS Word...'
                  : `Generate MS Word (${filteredStudents.length} Papers)`}
              </span>
            </button>
          </div>
        </div>

        {/* Warning if any seated student's class lacks an uploaded .docx template */}
        {missingTemplateCount > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11px] font-semibold text-amber-900 flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0 text-amber-600" />
            <span>
              {missingTemplateCount} candidate(s) in this list belong to a class without an uploaded .docx template. Upload all required class templates first in <strong>RDBST Paper Upload</strong>.
            </span>
          </div>
        )}

        {/* Download Ready Card */}
        {batchOutput && (
          <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600" />
                <span>
                  {batchOutput.count} Personalized MS Word Papers Ready (Ordered by Room & Seat)
                </span>
              </div>
              <p className="text-[11px] text-emerald-800">
                Open the merged master <strong>.DOCX</strong> file in Microsoft Word or Pages to print all papers back-to-back in exact bench order.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={getDownloadUrl(batchOutput.merged_docx_url)}
                download={batchOutput.merged_filename}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-bold shadow-xs transition"
              >
                <Download size={14} />
                <span>Download Merged Seating .DOCX</span>
              </a>

              <a
                href={getDownloadUrl(batchOutput.zip_url)}
                download={batchOutput.zip_filename}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-900 font-bold transition"
              >
                <FileArchive size={14} />
                <span>Download Individual .ZIP</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Seating Queue Table (Exact Order of Generation) */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading seated candidates...</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <DoorOpen size={32} className="mx-auto mb-2 opacity-40" />
            <p>No seated candidates found. Generate seating first in RDBST Seating Setting.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-12 text-center">Print #</th>
                <th className="py-3 px-3.5">Room & Seat</th>
                <th className="py-3 px-3.5">Roll No</th>
                <th className="py-3 px-3.5">Reg No</th>
                <th className="py-3 px-3.5">Student & Father's Name</th>
                <th className="py-3 px-3.5">Class</th>
                <th className="py-3 px-3.5">Assigned .DOCX Template</th>
                <th className="py-3 px-3.5 text-center w-32">Single .DOCX</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredStudents.map((stu, idx) => (
                <tr key={stu.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-3.5 text-center font-mono font-bold text-slate-500">{idx + 1}</td>

                  <td className="py-2.5 px-3.5 whitespace-nowrap font-mono font-bold">
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                      {stu.room_no} • {stu.seat_no}
                    </span>
                  </td>

                  <td className="py-2.5 px-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                    {stu.roll_no || '—'}
                  </td>

                  <td className="py-2.5 px-3.5 font-mono text-slate-600 whitespace-nowrap">
                    {stu.registration_no}
                  </td>

                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    <div className="font-bold text-slate-900">{stu.student_name}</div>
                    <div className="text-[10.5px] text-slate-500">F: {stu.father_name || '—'}</div>
                  </td>

                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {stu.class_name}
                    </span>
                  </td>

                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    {stu.has_template ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[10.5px]">
                        <CheckCircle2 size={11} /> {stu.template_name}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10.5px] font-bold">
                        <AlertCircle size={11} /> Not Uploaded
                      </span>
                    )}
                  </td>

                  <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                    <button
                      type="button"
                      disabled={!stu.has_template || generatingSingleId === stu.id}
                      onClick={() => handleGeneratePapers(stu)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 font-bold text-[11px] cursor-pointer disabled:opacity-30"
                    >
                      {generatingSingleId === stu.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Download size={12} />
                      )}
                      <span>.DOCX</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}