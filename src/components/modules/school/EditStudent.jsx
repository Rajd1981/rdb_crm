import React, { useState, useEffect } from "react";
import {
  Search,
  UserCheck,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
  X,
  ArrowLeft,
  GraduationCap,
  Bus,
  Home
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function EditStudent({ onBack, defaultStudentId, activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Search & Student Selection
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(defaultStudentId || null);

  // States
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Scholar Register & Session Status
  const [isScholar, setIsScholar] = useState(false);
  const [scholarRecord, setScholarRecord] = useState(null);
  const [sessionRecord, setSessionRecord] = useState(null);

  // Original snapshot to detect sensitive differences
  const [originalData, setOriginalData] = useState(null);

  // Form state (Including Transport System)
  const [form, setForm] = useState({
    name: "",
    dob: "",
    father_name: "",
    mother_name: "",
    gender: "Male",
    category: "General",
    caste: "NA",
    religion: "Hindu",
    nationality: "Indian",
    aadhar: "",
    email: "",
    father_occupation: "",
    mother_occupation: "",
    marriage_anniversary: "",
    address: "",
    state: "Uttar Pradesh (09)",
    locality: "",
    pincode: "",
    primary_contact: "",
    emergency_contact: "",
    whatsapp_contact: "",
    admission_date: "",
    // Transport fields
    transport_type: "By Self",
    transport_area_id: "",
    hostel_id: "",
    update_reason: "",
    affidavit_doc: null,
  });

  // Metadata dropdowns
  const [meta, setMeta] = useState({
    categories: [],
    castes: [],
    localities: [],
    transport_areas: [],
    hostels: [],
  });

  // Photo previews
  const [photos, setPhotos] = useState({ student: null, father: null, mother: null });
  const [previews, setPreviews] = useState({ student: null, father: null, mother: null });

  // Load General Metadata
  useEffect(() => {
    fetch(`${API_BASE_URL}/student_admission.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`, {
      headers: { "X-Session-Id": String(sessionId) },
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.status === "success") {
          setMeta((prev) => ({
            ...prev,
            categories: d.categories || [],
            castes: d.castes || [],
            localities: d.localities || [],
            transport_areas: d.transport_areas || [],
            hostels: d.hostels || [],
          }));
        }
      })
      .catch(() => {});
  }, [branchId, sessionId]);

  // Search Students (Scoped strictly to Current Active Session)
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!searchTerm.trim()) {
        setSearchResults([]);
        return;
      }
      try {
        const res = await fetch(
          `${API_BASE_URL}/fee_payment.php?action=search_students&branch_id=${branchId}&session_id=${sessionId}&term=${encodeURIComponent(
            searchTerm
          )}`,
          { headers: { "X-Session-Id": String(sessionId) } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setSearchResults(data.data || []);
        }
      } catch {}
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, branchId, sessionId]);

  // Load Student Details for Editing (Includes Session Transport Assignment)
  const loadStudentDetails = async (id) => {
    if (!id) return;
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });
      const res = await fetch(
        `${API_BASE_URL}/edit_student.php?student_id=${id}&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();

      if (data.status === "success" && data.student) {
        const stu = data.student;
        const sRec = data.session_record || {};
        setIsScholar(data.is_scholar);
        setScholarRecord(data.scholar_record);
        setSessionRecord(data.session_record);
        setOriginalData(stu);

        // Update transport areas and hostels if sent by edit_student.php
        if (data.transport_areas || data.hostels) {
          setMeta((prev) => ({
            ...prev,
            transport_areas: data.transport_areas || prev.transport_areas,
            hostels: data.hostels || prev.hostels,
          }));
        }

        setForm({
          name: stu.name || "",
          dob: stu.dob || "",
          father_name: stu.father_name || "",
          mother_name: stu.mother_name || "",
          gender: stu.gender || "Male",
          category: stu.category || "General",
          caste: stu.caste || "NA",
          religion: stu.religion || "Hindu",
          nationality: stu.nationality || "Indian",
          aadhar: stu.aadhar || "",
          email: stu.email || "",
          father_occupation: stu.father_occupation || "",
          mother_occupation: stu.mother_occupation || "",
          marriage_anniversary: stu.marriage_anniversary || "",
          address: stu.address || "",
          state: stu.state || "Uttar Pradesh (09)",
          locality: stu.locality || "",
          pincode: stu.pincode || "",
          primary_contact: stu.primary_contact || "",
          emergency_contact: stu.emergency_contact || "",
          whatsapp_contact: stu.whatsapp_contact || "",
          admission_date: data.is_scholar
            ? data.scholar_record?.admission_date
            : stu.admission_date || "",
          // Preload transport facility from session record
          transport_type: sRec.transport_type || "By Self",
          transport_area_id: sRec.transport_area_id || "",
          hostel_id: sRec.hostel_id || "",
          update_reason: "",
          affidavit_doc: null,
        });

        setPreviews({
          student: stu.student_photo ? `${API_BASE_URL}/${stu.student_photo}` : null,
          father: stu.father_photo ? `${API_BASE_URL}/${stu.father_photo}` : null,
          mother: stu.mother_photo ? `${API_BASE_URL}/${stu.mother_photo}` : null,
        });
      } else {
        setFeedback({
          type: "error",
          message: data.message || "Student is not enrolled in the current active working session."
        });
        setOriginalData(null);
        setSessionRecord(null);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to connect to student editing service." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedStudentId) {
      loadStudentDetails(selectedStudentId);
    }
  }, [selectedStudentId, sessionId]);

  // Sensitive modifications detection
  const isNameChanged = originalData && form.name.trim() !== (originalData.name || "").trim();
  const isDobChanged = originalData && form.dob !== (originalData.dob || "");
  const isFatherChanged =
    originalData && form.father_name.trim() !== (originalData.father_name || "").trim();

  const hasSensitiveChanges = isNameChanged || isDobChanged || isFatherChanged;

  const handleAffidavitSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert("The selected Affidavit document exceeds the 2MB size limit. Please upload a smaller file.");
        e.target.value = "";
        return;
      }
      setForm((prev) => ({ ...prev, affidavit_doc: file }));
    }
  };

  const handlePhotoSelect = (e, type) => {
    const file = e.target.files[0];
    if (file) {
      setPhotos((prev) => ({ ...prev, [type]: file }));
      setPreviews((prev) => ({ ...prev, [type]: URL.createObjectURL(file) }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (form.transport_type === "By Bus" && !form.transport_area_id) {
      alert("Please select the Bus Transport Area route.");
      return;
    }

    if (form.transport_type === "Hostel" && !form.hostel_id) {
      alert("Please choose a Hostel accommodation.");
      return;
    }

    if (isScholar) {
      if (!form.update_reason.trim()) {
        alert("Please provide an Update Justification / Reason. It is mandatory for registered scholar records.");
        return;
      }

      if (hasSensitiveChanges && !form.affidavit_doc) {
        alert(
          "Correction of sensitive details (Student Name, DOB, or Father's Name) requires an official court affidavit upload under 2MB."
        );
        return;
      }
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("student_id", selectedStudentId);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("updated_by", authUser.name || "Admin");

      Object.keys(form).forEach((key) => {
        if (key === "affidavit_doc") {
          if (form.affidavit_doc) formData.append("affidavit_doc", form.affidavit_doc);
        } else if (form[key] !== null && form[key] !== undefined) {
          formData.append(key, form[key]);
        }
      });

      if (photos.student) formData.append("student_photo", photos.student);
      if (photos.father) formData.append("father_photo", photos.father);
      if (photos.mother) formData.append("mother_photo", photos.mother);

      const res = await fetch(`${API_BASE_URL}/edit_student.php`, {
        method: "POST",
        headers: { "X-Session-Id": String(sessionId) },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadStudentDetails(selectedStudentId);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to submit student update." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans max-w-6xl mx-auto">
      {/* Top Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              <ArrowLeft size={16} />
            </button>
          )}
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck size={18} className="text-[#17264A]" />
              Modify Student Profile
            </h2>
            <p className="text-[11px] text-slate-500">
              Active Session: <b className="text-slate-800">{activeSession?.session_name || "Current Session"}</b>
            </p>
          </div>
        </div>

        {/* Student Search Scoped to Current Session */}
        <div className="relative w-80">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={`Search student in ${activeSession?.session_name || "session"}...`}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
          />
          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-10 z-30 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
              {searchResults.map((s) => (
                <div
                  key={s.student_id}
                  onClick={() => {
                    setSelectedStudentId(s.student_id);
                    setSearchResults([]);
                    setSearchTerm("");
                  }}
                  className="p-2.5 border-b border-slate-100 hover:bg-slate-50 cursor-pointer text-xs"
                >
                  <b className="text-slate-900 block">{s.name}</b>
                  <span className="text-[10px] text-slate-400">
                    UID: {s.uid} | Reg: {s.reg_no} | Class: {s.class_name}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {feedback.message && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })}>
            <X size={14} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
          <span className="text-xs">Loading active session records...</span>
        </div>
      ) : !originalData ? (
        <div className="p-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <User size={36} className="mx-auto text-slate-300 mb-2" />
          <h4 className="text-sm font-bold text-slate-700">No Student Selected</h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Select a student enrolled in Session {activeSession?.session_name || ""} using the search bar.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Active Session Student Banner */}
          {sessionRecord && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#17264A] text-white">
                  <GraduationCap size={16} />
                </div>
                <div>
                  <span className="font-bold text-slate-900 block">
                    {sessionRecord.class_name || "Enrolled"} {sessionRecord.section_name ? `(${sessionRecord.section_name})` : ""}
                  </span>
                  <span className="text-[10.5px] text-slate-500 font-mono">
                    Roll No: {sessionRecord.roll_no || "—"} • Working Session: {activeSession?.session_name}
                  </span>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700 border border-emerald-200">
                Session Active
              </span>
            </div>
          )}

          {/* Scholar Register Status Banner */}
          {isScholar ? (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-indigo-950 flex items-start gap-3 shadow-sm">
              <ShieldCheck size={20} className="text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <b className="text-sm font-bold block text-indigo-900">
                  Government Scholar Register Active Record ({scholarRecord?.sr_no})
                </b>
                <p className="text-[11px] text-indigo-700 mt-0.5 leading-relaxed">
                  This student is registered in the institutional Scholar Register. The <b>Initial Admission Date is immutable (locked)</b>. Changes to sensitive identification fields (<b>Name</b>, <b>DOB</b>, or <b>Father's Name</b>) require a signed <b>Court Affidavit under 2MB</b> and will be recorded in the audit ledger.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950 flex items-center gap-3 shadow-sm">
              <UserCheck size={20} className="text-emerald-600 shrink-0" />
              <div>
                <b className="text-sm font-bold block text-emerald-900">Unregistered / Coaching Student</b>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  This student is not part of the permanent Government Scholar Register. All fields and admission dates can be updated freely without affidavits.
                </p>
              </div>
            </div>
          )}

          {/* Sensitive Alert if Registered Student and Modified */}
          {isScholar && hasSensitiveChanges && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-amber-900 text-xs shadow-sm animate-in fade-in">
              <div className="flex items-center gap-2 font-bold text-amber-800">
                <AlertTriangle size={17} className="text-amber-600" />
                <span>Sensitive Data Modified — Mandatory Legal Affidavit Required</span>
              </div>
              <p className="text-[11px] leading-relaxed text-amber-800">
                You have changed:{" "}
                {isNameChanged && <b className="bg-amber-100 px-1.5 py-0.5 rounded mr-1">Name</b>}
                {isDobChanged && <b className="bg-amber-100 px-1.5 py-0.5 rounded mr-1">DOB</b>}
                {isFatherChanged && <b className="bg-amber-100 px-1.5 py-0.5 rounded mr-1">Father's Name</b>}
                . An official signed Affidavit under 2MB must be uploaded before submitting.
              </p>

              <div className="border-t border-amber-200 pt-3">
                <label className="text-[11px] font-bold block mb-1">
                  Upload Court Affidavit Document (.PDF, .JPG, .PNG — Max 2MB) *
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={handleAffidavitSelect}
                  className="file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-700 file:text-white text-slate-700 text-xs"
                />
              </div>
            </div>
          )}

          {/* Card 1: Core Identity */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block border-b border-slate-100 pb-2">
              1. Core Identification & Demographic Details
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Student Name *</span>
                  {isScholar && <span className="text-[10px] text-amber-600 font-bold">Sensitive</span>}
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={`${inputClass} ${isNameChanged && isScholar ? "border-amber-400 bg-amber-50/30" : ""}`}
                />
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Date of Birth *</span>
                  {isScholar && <span className="text-[10px] text-amber-600 font-bold">Sensitive</span>}
                </label>
                <input
                  type="date"
                  required
                  value={form.dob}
                  onChange={(e) => setForm({ ...form, dob: e.target.value })}
                  className={`${inputClass} ${isDobChanged && isScholar ? "border-amber-400 bg-amber-50/30" : ""}`}
                />
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Admission Date</span>
                  {isScholar && (
                    <span className="text-[10px] text-rose-600 font-bold flex items-center gap-0.5">
                      <Lock size={10} /> Locked by Scholar Register
                    </span>
                  )}
                </label>
                <input
                  type="date"
                  disabled={isScholar}
                  value={form.admission_date}
                  onChange={(e) => setForm({ ...form, admission_date: e.target.value })}
                  className={`${inputClass} ${isScholar ? "bg-slate-100 cursor-not-allowed opacity-75 font-mono" : ""}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Gender</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className={inputClass}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Social Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={inputClass}
                >
                  {meta.categories.map((c) => (
                    <option key={c.id} value={c.category_name}>
                      {c.category_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Caste</label>
                <select
                  value={form.caste}
                  onChange={(e) => setForm({ ...form, caste: e.target.value })}
                  className={inputClass}
                >
                  {meta.castes.map((c) => (
                    <option key={c.id} value={c.caste_name}>
                      {c.caste_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Religion</label>
                <select
                  value={form.religion}
                  onChange={(e) => setForm({ ...form, religion: e.target.value })}
                  className={inputClass}
                >
                  <option value="Hindu">Hindu</option>
                  <option value="Muslim">Muslim</option>
                  <option value="Sikh">Sikh</option>
                  <option value="Christian">Christian</option>
                  <option value="Jain">Jain</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Aadhaar Status</label>
                <input
                  type="text"
                  value={form.aadhar}
                  onChange={(e) => setForm({ ...form, aadhar: e.target.value })}
                  placeholder="XXXX XXXX XXXX"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nationality</label>
                <select
                  value={form.nationality}
                  onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                  className={inputClass}
                >
                  <option value="Indian">Indian</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card 2: Transport & Accommodation Facility (NEW) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block border-b border-slate-100 pb-2 flex items-center gap-2">
              <Bus size={15} className="text-[#17264A]" />
              <span>2. Transport & Facility Allocation</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Transport Facility *</label>
                <select
                  value={form.transport_type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      transport_type: e.target.value,
                      transport_area_id: "",
                      hostel_id: "",
                    })
                  }
                  className={inputClass}
                >
                  <option value="By Self">By Self</option>
                  <option value="By Bus">By Bus</option>
                  <option value="Hostel">Hostel</option>
                </select>
              </div>

              {form.transport_type === "By Bus" && (
                <div className="sm:col-span-2">
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Bus size={12} className="text-indigo-600" />
                    <span>Bus Transport Area Route *</span>
                  </label>
                  <select
                    required
                    value={form.transport_area_id}
                    onChange={(e) => setForm({ ...form, transport_area_id: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">-- Choose Transport Area / Route --</option>
                    {meta.transport_areas.map((ta) => (
                      <option key={ta.id} value={ta.id}>
                        {ta.area_name} {ta.description ? `(${ta.description})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {form.transport_type === "Hostel" && (
                <div className="sm:col-span-2">
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Home size={12} className="text-indigo-600" />
                    <span>Hostel Accommodation *</span>
                  </label>
                  <select
                    required
                    value={form.hostel_id}
                    onChange={(e) => setForm({ ...form, hostel_id: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">-- Select Hostel --</option>
                    {meta.hostels.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.hostel_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Card 3: Parents & Contacts */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block border-b border-slate-100 pb-2">
              3. Parents, Guardians & Contact Numbers
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Father's Name *</span>
                  {isScholar && <span className="text-[10px] text-amber-600 font-bold">Sensitive</span>}
                </label>
                <input
                  type="text"
                  required
                  value={form.father_name}
                  onChange={(e) => setForm({ ...form, father_name: e.target.value })}
                  className={`${inputClass} ${isFatherChanged && isScholar ? "border-amber-400 bg-amber-50/30" : ""}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Father's Occupation</label>
                <input
                  type="text"
                  value={form.father_occupation}
                  onChange={(e) => setForm({ ...form, father_occupation: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Primary Contact No *</label>
                <input
                  type="tel"
                  required
                  value={form.primary_contact}
                  onChange={(e) => setForm({ ...form, primary_contact: e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Mother's Name</label>
                <input
                  type="text"
                  value={form.mother_name}
                  onChange={(e) => setForm({ ...form, mother_name: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Mother's Occupation</label>
                <input
                  type="text"
                  value={form.mother_occupation}
                  onChange={(e) => setForm({ ...form, mother_occupation: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Whatsapp Mobile</label>
                <input
                  type="tel"
                  value={form.whatsapp_contact}
                  onChange={(e) => setForm({ ...form, whatsapp_contact: e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">Permanent Address *</label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Locality</label>
                <select
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  className={inputClass}
                >
                  <option value="">-- Choose Locality --</option>
                  {meta.localities.map((loc) => (
                    <option key={loc.id} value={loc.locality_name}>
                      {loc.locality_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Card 4: Photographs */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block border-b border-slate-100 pb-2">
              4. Photographs & Images
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {/* Student Photo */}
              <div className="rounded-2xl border border-slate-200 p-4 text-center space-y-2">
                <span className="text-xs font-bold text-slate-700 block">Student Photo</span>
                <div className="mx-auto flex h-32 w-28 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                  {previews.student ? (
                    <img src={previews.student} alt="Student" className="h-full w-full object-cover" />
                  ) : (
                    <User size={28} className="text-slate-300" />
                  )}
                </div>
                <label className="inline-flex items-center gap-1 cursor-pointer rounded-lg bg-slate-800 text-white px-3 py-1 text-[11px] font-semibold hover:bg-slate-900">
                  <Upload size={12} /> Replace
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoSelect(e, "student")}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Father Photo */}
              <div className="rounded-2xl border border-slate-200 p-4 text-center space-y-2">
                <span className="text-xs font-bold text-slate-700 block">Father Photo</span>
                <div className="mx-auto flex h-32 w-28 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                  {previews.father ? (
                    <img src={previews.father} alt="Father" className="h-full w-full object-cover" />
                  ) : (
                    <User size={28} className="text-slate-300" />
                  )}
                </div>
                <label className="inline-flex items-center gap-1 cursor-pointer rounded-lg bg-slate-800 text-white px-3 py-1 text-[11px] font-semibold hover:bg-slate-900">
                  <Upload size={12} /> Replace
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoSelect(e, "father")}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Mother Photo */}
              <div className="rounded-2xl border border-slate-200 p-4 text-center space-y-2">
                <span className="text-xs font-bold text-slate-700 block">Mother Photo</span>
                <div className="mx-auto flex h-32 w-28 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                  {previews.mother ? (
                    <img src={previews.mother} alt="Mother" className="h-full w-full object-cover" />
                  ) : (
                    <User size={28} className="text-slate-300" />
                  )}
                </div>
                <label className="inline-flex items-center gap-1 cursor-pointer rounded-lg bg-slate-800 text-white px-3 py-1 text-[11px] font-semibold hover:bg-slate-900">
                  <Upload size={12} /> Replace
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoSelect(e, "mother")}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Mandatory Reason for Registered Students */}
          {isScholar && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2">
              <label className="text-xs font-bold text-slate-900 block">
                Update Justification & Statutory Reason *
              </label>
              <textarea
                rows="2"
                required
                value={form.update_reason}
                onChange={(e) => setForm({ ...form, update_reason: e.target.value })}
                placeholder="Explain the official justification for modifying this scholar's registered profile..."
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-[#17264A]"
              />
              <span className="text-[10.5px] text-slate-400 block">
                This reason is logged permanently in the institutional audit trail.
              </span>
            </div>
          )}

          {/* Submit Actions */}
          <div className="flex justify-end gap-3 pt-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="rounded-xl border border-slate-200 px-6 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-8 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 shadow-md disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              <span>{isScholar ? "Submit Audited Profile Update" : "Save Student Changes"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";