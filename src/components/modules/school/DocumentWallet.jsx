import React, { useState, useEffect } from "react";
import {
  FolderArchive,
  Search,
  Upload,
  FileCheck2,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
  X,
  ExternalLink,
  ShieldCheck,
  UserCheck,
  Building2,
  Info,
  RotateCw,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function DocumentWallet({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Modal State
  const [activeModalStudent, setActiveModalStudent] = useState(null);
  const [neverStudiedEarlier, setNeverStudiedEarlier] = useState(false);
  const [studentIdType, setStudentIdType] = useState("aadhaar"); // 'aadhaar' | 'birth_certificate' | 'affidavit'
  const [notes, setNotes] = useState("");

  // File Upload states for modal
  const [files, setFiles] = useState({
    doc_student_id: null,
    doc_father_id: null,
    doc_mother_id: null,
    doc_transfer_certificate: null,
    doc_previous_marksheet: null,
    doc_character_certificate: null,
    doc_caste_certificate: null,
  });

  // Load Metadata
  useEffect(() => {
    const loadMeta = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/student_document_wallet.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setClasses(data.classes || []);
          setSections(data.sections || []);
          if (data.classes.length > 0) {
            setSelectedClass(data.classes[0].id);
          }
        }
      } catch {
        setFeedback({ type: "error", message: "Failed to load class metadata." });
      }
    };
    loadMeta();
  }, [branchId, sessionId]);

  // Load Student List
  const loadStudents = async () => {
    if (!selectedClass) return;
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/student_document_wallet.php?action=list&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClass}&section_id=${selectedSection}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setStudents(data.data || []);
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load students." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error loading students." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [selectedClass, selectedSection]);

  const handleOpenWallet = (student) => {
    setActiveModalStudent(student);
    const wallet = student.wallet || {};

    setNeverStudiedEarlier(Number(wallet.never_studied_earlier) === 1);
    setStudentIdType(wallet.student_id_type || "aadhaar");
    setNotes(wallet.notes || "");
    setFiles({
      doc_student_id: null,
      doc_father_id: null,
      doc_mother_id: null,
      doc_transfer_certificate: null,
      doc_previous_marksheet: null,
      doc_character_certificate: null,
      doc_caste_certificate: null,
    });
  };

  const handleFileChange = (e, field) => {
    const file = e.target.files[0];
    if (file) {
      setFiles((prev) => ({ ...prev, [field]: file }));
    }
  };

  const handleSaveWallet = async (e) => {
    e.preventDefault();
    if (!activeModalStudent) return;

    try {
      setSaving(true);
      const formData = new FormData();
      formData.append("action", "save_wallet");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("student_id", activeModalStudent.student_id);
      formData.append("never_studied_earlier", neverStudiedEarlier ? 1 : 0);
      formData.append("student_id_type", studentIdType);
      formData.append("notes", notes);
      formData.append("updated_by", authUser.name || authUser.uid || "Admin");

      // Append files
      Object.keys(files).forEach((key) => {
        if (files[key]) {
          formData.append(key, files[key]);
        }
      });

      const res = await fetch(`${API_BASE_URL}/student_document_wallet.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setActiveModalStudent(null);
        loadStudents();
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to save wallet." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving document wallet." });
    } finally {
      setSaving(false);
    }
  };

  const filteredSections = sections.filter(
    (sec) => !selectedClass || sec.class_id == selectedClass
  );

  const displayedStudents = students.filter(
    (s) =>
      s.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      s.reg_no?.toLowerCase().includes(search.toLowerCase()) ||
      s.uid?.toLowerCase().includes(search.toLowerCase()) ||
      s.sr_no_manual?.toLowerCase().includes(search.toLowerCase()) ||
      s.admission_no?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex h-full flex-col space-y-3 p-1 text-slate-800">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.type === "error" ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {/* Class Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Class:</span>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedSection("");
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#151b28]"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          {/* Section Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Section:</span>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#151b28]"
            >
              <option value="">All Sections</option>
              {filteredSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.section_name}
                </option>
              ))}
            </select>
          </div>

          {/* Search */}
          <div className="relative ml-2 w-56">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Student, Sr No, UID..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-7 pr-2.5 py-1 text-xs outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadStudents}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Refresh List"
          >
            <RotateCw size={13} />
          </button>
        </div>
      </div>

      {/* Main Student List Table */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3 w-16">Photo</th>
                <th className="py-2.5 px-4">Student & Father</th>
                <th className="py-2.5 px-3">Class & Sec</th>
                <th className="py-2.5 px-3">Reg No</th>
                <th className="py-2.5 px-3">Sr / Adm No</th>
                <th className="py-2.5 px-3">Doc Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#f2a900]" />
                    <span>Loading student records...</span>
                  </td>
                </tr>
              ) : displayedStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No students found in the selected class and section.
                  </td>
                </tr>
              ) : (
                displayedStudents.map((row, idx) => {
                  const wallet = row.wallet || {};
                  const hasStudentId = Boolean(wallet.doc_student_id);
                  const hasParentIds = Boolean(wallet.doc_father_id || wallet.doc_mother_id);
                  const isExempt = Number(wallet.never_studied_earlier) === 1;
                  const hasAcademic = Boolean(wallet.doc_transfer_certificate && wallet.doc_previous_marksheet);

                  const isFullySubmitted = hasStudentId && hasParentIds && (isExempt || hasAcademic);

                  return (
                    <tr key={row.session_record_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2 px-3 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3">
                        <div className="h-8 w-8 rounded-lg border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                          {row.student_photo ? (
                            <img
                              src={`${API_BASE_URL}/${row.student_photo}`}
                              alt={row.student_name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-[9px] text-slate-400 font-bold">N/A</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-4">
                        <div className="font-bold text-slate-900">{row.student_name}</div>
                        <div className="text-[10px] text-slate-400 font-normal">F: {row.father_name}</div>
                      </td>
                      <td className="py-2 px-3">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {row.class_name} {row.section_name ? `(${row.section_name})` : ""}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-700">
                        {row.reg_no}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600">
                        {row.sr_no_manual || row.admission_no || "—"}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {isFullySubmitted ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={11} /> All Documents Verified
                          </span>
                        ) : hasStudentId || hasParentIds ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 border border-amber-200">
                            <AlertCircle size={11} /> Partially Submitted
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10.5px] font-semibold text-rose-700 border border-rose-200">
                            <FileText size={11} /> Documents Missing
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenWallet(row)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#151b28] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
                        >
                          <FolderArchive size={12} />
                          <span>Open Wallet</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================= */}
      {/* Document Wallet Modal                                     */}
      {/* ========================================================= */}
      {activeModalStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3.5 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#151b28] text-white">
                  <FolderArchive size={15} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    Document Wallet — {activeModalStudent.student_name}
                  </h3>
                  <p className="text-[10.5px] text-slate-400 font-mono">
                    Reg No: {activeModalStudent.reg_no} • Class: {activeModalStudent.class_name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveModalStudent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveWallet} className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Top Banner: Never Studied Earlier Toggle */}
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                    <UserCheck size={16} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-indigo-950 block">Previous Schooling History</span>
                    <span className="text-[11px] text-indigo-700">
                      If this child is taking admission for the first time without prior schooling, exempt TC and Marksheet.
                    </span>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={neverStudiedEarlier}
                    onChange={(e) => setNeverStudiedEarlier(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                  <span className="ml-2 text-xs font-bold text-indigo-900">Not Studied Earlier</span>
                </label>
              </div>

              {/* Section 1: Student Personal Identity proof (Adaptive Fallback) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-sky-600" />
                      <span>1. Student Identity Proof (Adaptive Proof)</span>
                    </h4>
                    <p className="text-[10.5px] text-slate-500">
                      Standard proof is Aadhaar. If not available, provide Birth Certificate. If neither is available, an Affidavit is required.
                    </p>
                  </div>

                  {/* Fallback Selector Tabs */}
                  <div className="flex rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setStudentIdType("aadhaar")}
                      className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        studentIdType === "aadhaar"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      Aadhaar
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentIdType("birth_certificate")}
                      className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        studentIdType === "birth_certificate"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      Birth Certificate
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentIdType("affidavit")}
                      className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        studentIdType === "affidavit"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      Affidavit
                    </button>
                  </div>
                </div>

                {/* Upload Card for Selected Identity Proof */}
                <DocUploadCard
                  title={`Student ${
                    studentIdType === "aadhaar"
                      ? "Aadhaar Card"
                      : studentIdType === "birth_certificate"
                      ? "Birth Certificate"
                      : "Official Affidavit"
                  }`}
                  description="Upload a scanned copy or clear photo (PDF, JPG, PNG)"
                  existingFile={activeModalStudent.wallet?.doc_student_id}
                  selectedFile={files.doc_student_id}
                  onSelect={(e) => handleFileChange(e, "doc_student_id")}
                />
              </div>

              {/* Section 2: Parents Identity Proofs */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-3">
                  <Building2 size={14} className="text-indigo-600" />
                  <span>2. Guardian / Parents Identification Proofs</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <DocUploadCard
                    title="Father's Aadhaar / ID"
                    description="Upload Father's ID document"
                    existingFile={activeModalStudent.wallet?.doc_father_id}
                    selectedFile={files.doc_father_id}
                    onSelect={(e) => handleFileChange(e, "doc_father_id")}
                  />
                  <DocUploadCard
                    title="Mother's Aadhaar / ID"
                    description="Upload Mother's ID document"
                    existingFile={activeModalStudent.wallet?.doc_mother_id}
                    selectedFile={files.doc_mother_id}
                    onSelect={(e) => handleFileChange(e, "doc_mother_id")}
                  />
                </div>
              </div>

              {/* Section 3: Academic Migration Proofs (Conditionally rendered) */}
              {!neverStudiedEarlier ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 animate-in fade-in duration-200">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-3">
                    <FileCheck2 size={14} className="text-amber-600" />
                    <span>3. Previous School Transfer Certificate & Marksheet</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <DocUploadCard
                      title="Transfer Certificate (TC)"
                      description="Countersigned Transfer Certificate"
                      existingFile={activeModalStudent.wallet?.doc_transfer_certificate}
                      selectedFile={files.doc_transfer_certificate}
                      onSelect={(e) => handleFileChange(e, "doc_transfer_certificate")}
                    />
                    <DocUploadCard
                      title="Previous Class Marksheet"
                      description="Original / Verified Marksheet"
                      existingFile={activeModalStudent.wallet?.doc_previous_marksheet}
                      selectedFile={files.doc_previous_marksheet}
                      onSelect={(e) => handleFileChange(e, "doc_previous_marksheet")}
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                  <Info size={14} className="mx-auto mb-1 text-slate-400" />
                  <span>Transfer Certificate and Previous Marksheet are exempted because student has never studied earlier.</span>
                </div>
              )}

              {/* Section 4: Miscellaneous Supporting Documents */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-3">
                  <FileText size={14} className="text-slate-600" />
                  <span>4. Optional Supporting Certificates & Notes</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <DocUploadCard
                    title="Character Certificate (CC)"
                    description="From previous school authority"
                    existingFile={activeModalStudent.wallet?.doc_character_certificate}
                    selectedFile={files.doc_character_certificate}
                    onSelect={(e) => handleFileChange(e, "doc_character_certificate")}
                  />
                  <DocUploadCard
                    title="Caste Certificate"
                    description="Required for reserved category benefits"
                    existingFile={activeModalStudent.wallet?.doc_caste_certificate}
                    selectedFile={files.doc_caste_certificate}
                    onSelect={(e) => handleFileChange(e, "doc_caste_certificate")}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Administrative Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter any remarks or reason for pending documents..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-[#151b28]"
                  />
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setActiveModalStudent(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-6 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-md disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  <span>Save Document Wallet</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Reusable Document Upload Card
function DocUploadCard({ title, description, existingFile, selectedFile, onSelect }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex items-center justify-between gap-3">
      <div className="space-y-0.5">
        <span className="text-xs font-bold text-slate-900 block">{title}</span>
        <span className="text-[10.5px] text-slate-500 block">{description}</span>

        {existingFile && !selectedFile && (
          <a
            href={`${API_BASE_URL}/${existingFile}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline pt-1"
          >
            <ExternalLink size={11} />
            <span>View Uploaded Document</span>
          </a>
        )}

        {selectedFile && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 pt-1">
            <CheckCircle2 size={11} />
            <span>Ready to upload: {selectedFile.name}</span>
          </span>
        )}
      </div>

      <label className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 shadow-sm cursor-pointer transition-colors whitespace-nowrap">
        <Upload size={13} />
        <span>{existingFile ? "Replace" : "Upload"}</span>
        <input
          type="file"
          accept=".pdf,image/png,image/jpeg,image/webp"
          onChange={onSelect}
          className="hidden"
        />
      </label>
    </div>
  );
}