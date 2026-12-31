import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileUp, FileText, Trash2, Download, RefreshCw, CheckCircle2,
  AlertCircle, Building2, Loader2, X, Tag, Copy, Check
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const SUPPORTED_PLACEHOLDERS = [
  { tag: '${student_name}', desc: 'Candidate Full Name' },
  { tag: '${father_name}', desc: "Father's Name" },
  { tag: '${roll_no}', desc: 'Allotted Roll Number' },
  { tag: '${registration_no}', desc: 'Registration Number' },
  { tag: '${class_name}', desc: 'Applying Class' },
  { tag: '${room_no}', desc: 'Exam Room Number' },
  { tag: '${seat_no}', desc: 'Allotted Seat Number' }
];

export default function RdbstPaperUpload({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [papers, setPapers] = useState([]);
  const [classesMap, setClassesMap] = useState({});
  const [classCounts, setClassCounts] = useState({});
  const [branchInfo, setBranchInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [bannerMsg, setBannerMsg] = useState(null);
  const [copiedTag, setCopiedTag] = useState('');

  // Upload Form State
  const [selectedClassId, setSelectedClassId] = useState('');
  const [paperTitle, setPaperTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  // Resolve downloadable URL for stored .docx
  const getFileUrl = (relPath) => {
    if (!relPath) return '#';
    const cleanBase = API_BASE_URL.replace(/\/+$/, '');
    const cleanPath = relPath.replace(/^\/+/, '');
    try {
      return new URL(`../${cleanPath}`, `${cleanBase}/`).href;
    } catch {
      return `${cleanBase}/../${cleanPath}`;
    }
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // 1. Fetch Uploaded Papers & Eligible Scholarship Classes
  const fetchPapers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_paper_upload_action.php?action=get_papers&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setPapers(json.data || []);
        setClassesMap(json.classes || {});
        setClassCounts(json.class_counts || {});
        if (json.branch_info) setBranchInfo(json.branch_info);

        const cIds = Object.keys(json.classes || {});
        if (cIds.length > 0 && !selectedClassId) {
          setSelectedClassId(cIds[0]);
        }
      }
    } catch (err) {
      console.error('Failed to fetch RDBST papers:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId, selectedClassId]);

  useEffect(() => {
    fetchPapers();
  }, [fetchPapers]);

  // 2. Upload .DOCX Question Paper
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedClassId) {
      setBannerMsg({ type: 'error', text: 'Please select a scholarship class first.' });
      return;
    }
    if (!selectedFile) {
      setBannerMsg({ type: 'error', text: 'Please select a .docx question paper template file.' });
      return;
    }

    const formData = new FormData();
    formData.append('action', 'upload_paper');
    formData.append('branch_id', String(branchId));
    formData.append('session_id', String(sessionId));
    formData.append('class_id', String(selectedClassId));
    formData.append('paper_title', paperTitle.trim());
    formData.append('template_docx', selectedFile);

    setUploading(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_paper_upload_action.php`, {
        method: 'POST',
        headers: { 'X-Session-Id': String(sessionId) },
        body: formData
      });
      const json = await res.json();
      if (json.status === 'success') {
        const foundVars = (json.detected_variables || []).length;
        setBannerMsg({
          type: 'success',
          text: `${json.message} (${foundVars} template variable${foundVars === 1 ? '' : 's'} detected in .docx)`
        });
        setSelectedFile(null);
        setPaperTitle('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        await fetchPapers();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Upload failed.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error while uploading question paper.' });
    } finally {
      setUploading(false);
    }
  };

  // 3. Delete Uploaded Paper
  const handleDeletePaper = async (paper) => {
    if (!window.confirm(`Delete uploaded question paper for ${paper.class_name}?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_paper_upload_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'delete_paper',
          branch_id: branchId,
          session_id: sessionId,
          id: paper.id
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchPapers();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to delete paper.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error deleting question paper.' });
    }
  };

  const handleCopyTag = (tag) => {
    navigator.clipboard?.writeText(tag);
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(''), 1500);
  };

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <FileUp size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Question Paper Upload (.DOCX Templates)</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Upload class-wise MS Word / Google Docs (.docx) question paper templates with student placeholders for printing
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchPapers}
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

      {/* Supported Template Variables Guide */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
            <Tag size={13} className="text-[#17264A]" />
            Supported Template Variables (Click any tag to copy into your .docx header/box)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_PLACEHOLDERS.map((item) => (
            <button
              key={item.tag}
              type="button"
              onClick={() => handleCopyTag(item.tag)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition cursor-pointer"
              title={item.desc}
            >
              <code className="font-mono font-bold text-[#17264A]">{item.tag}</code>
              <span className="text-[10.5px] text-slate-500">({item.desc})</span>
              {copiedTag === item.tag ? (
                <Check size={11} className="text-emerald-600" />
              ) : (
                <Copy size={11} className="text-slate-400" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Upload Form Card */}
      <form
        onSubmit={handleUploadSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4"
      >
        <div className="border-b border-slate-100 pb-2.5">
          <h3 className="text-xs font-bold text-slate-900">Upload / Replace Class Question Paper</h3>
          <p className="text-[10.5px] text-slate-500">
            Uploading a new .docx for a class that already has a template will replace the previous file
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="text-[10.5px] font-bold uppercase text-slate-600 block mb-1">
              Scholarship Class *
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 font-bold bg-slate-50 outline-none cursor-pointer"
            >
              {Object.entries(classesMap).length === 0 ? (
                <option value="">No Eligible Classes Found</option>
              ) : (
                Object.entries(classesMap).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name} ({classCounts[id] || 0} Students)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="text-[10.5px] font-bold uppercase text-slate-600 block mb-1">
              Paper Title (Optional)
            </label>
            <input
              type="text"
              value={paperTitle}
              onChange={(e) => setPaperTitle(e.target.value)}
              placeholder="e.g. Class 7th RDBST Set-A Question Paper"
              className="w-full border border-slate-200 rounded-xl px-3 py-2 font-semibold bg-slate-50 focus:bg-white outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label className="text-[10.5px] font-bold uppercase text-slate-600 block mb-1">
              Question Paper File (.docx) *
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-between gap-2 border border-dashed border-slate-300 hover:border-[#17264A] rounded-xl px-3 py-2 bg-slate-50 text-left font-semibold text-slate-700 cursor-pointer"
            >
              <span className="truncate">
                {selectedFile ? selectedFile.name : 'Choose .docx template...'}
              </span>
              <FileText size={14} className="text-[#17264A] shrink-0" />
            </button>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={uploading || !selectedClassId}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-bold shadow-xs transition cursor-pointer disabled:opacity-40"
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}
              <span>{uploading ? 'Uploading...' : 'Upload Paper'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Uploaded Question Papers Register */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading uploaded question papers...</p>
          </div>
        ) : papers.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <FileText size={32} className="mx-auto mb-2 opacity-40" />
            <p>No question papers uploaded yet for this branch session.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Class</th>
                <th className="py-3 px-3.5">Paper Title & File</th>
                <th className="py-3 px-3.5">Detected ${'{...}'} Placeholders</th>
                <th className="py-3 px-3.5">Candidates</th>
                <th className="py-3 px-3.5">Uploaded On</th>
                <th className="py-3 px-3.5 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {papers.map((p, idx) => (
                <tr key={p.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {p.class_name}
                    </span>
                  </td>

                  <td className="py-3 px-3.5">
                    <div className="font-bold text-slate-900">{p.paper_title}</div>
                    <div className="text-[10.5px] font-mono text-slate-500">
                      {p.original_filename} • {formatBytes(p.file_size)}
                    </div>
                  </td>

                  <td className="py-3 px-3.5">
                    {p.detected_variables && p.detected_variables.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {p.detected_variables.map((v) => (
                          <code
                            key={v}
                            className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[10px] font-bold"
                          >
                            ${`{${v}}`}
                          </code>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10.5px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-semibold">
                        No ${'{...}'} variables found
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-3.5 whitespace-nowrap font-mono font-bold text-slate-700">
                    {p.student_count} Students
                  </td>

                  <td className="py-3 px-3.5 whitespace-nowrap text-[10.5px] text-slate-500">
                    {p.uploaded_at}
                  </td>

                  <td className="py-3 px-3.5 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <a
                        href={getFileUrl(p.stored_path)}
                        download={p.original_filename}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition"
                        title="Download Original .DOCX Template"
                      >
                        <Download size={13} />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDeletePaper(p)}
                        className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 transition cursor-pointer"
                        title="Delete Uploaded Paper"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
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