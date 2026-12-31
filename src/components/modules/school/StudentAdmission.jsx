import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  GraduationCap,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
  Eye,
  Bus,
  Home,
  X,
  Lock,
  Sparkles,
  User,
  Phone,
  MapPin,
  Calendar,
  ShieldCheck,
  FileText,
  ExternalLink
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(dStr) {
  if (!dStr) return "—";
  const d = new Date(dStr);
  if (isNaN(d.getTime())) return dStr;
  return `${String(d.getDate()).padStart(2, "0")}-${MONTH_ABBR[d.getMonth()]}-${d.getFullYear()}`;
}

export default function StudentAdmission({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [viewingStudent, setViewingStudent] = useState(null);
  const [studentWallet, setStudentWallet] = useState(null);
  const [loadingWallet, setLoadingWallet] = useState(false);

  const [photos, setPhotos] = useState({ student: null, father: null, mother: null });
  const [previews, setPreviews] = useState({ student: null, father: null, mother: null });

  const [meta, setMeta] = useState({
    next_reg_no: "1001",
    next_uid: "STUD-1001",
    next_admission_no: "",
    classes: [],
    sections: [],
    streams: [],
    localities: [],
    categories: [],
    castes: [],
    houses: [],
    initial_house_id: null,
    fee_categories: [],
    transport_areas: [],
    hostels: [],
    permissions: {
      can_save: 1,
      can_back_date: 0,
      can_future_date: 0,
    },
    today: new Date().toISOString().split("T")[0],
  });

  const initialForm = {
    reg_no: "",
    uid: "",
    enquiry_ref_id: null,
    sr_no_manual: "",
    admission_no: "",
    student_name: "",
    admission_date: new Date().toISOString().split("T")[0],
    dob: "",
    gender: "Male",
    category: "",
    caste: "",
    religion: "Hindu",
    nationality: "Indian",
    aadhar: "",
    email: "",
    father_name: "",
    father_occupation: "",
    mother_name: "",
    mother_occupation: "",
    marriage_anniversary: "",
    parent_app_password: "",
    father_aadhar: "",
    mother_aadhar: "",
    address: "",
    state: "Uttar Pradesh (09)",
    locality: "",
    pincode: "",
    primary_contact: "",
    secondary_contact: "",
    whatsapp_contact: "",
    last_school_name: "",
    last_board: "",
    last_class: "",
    last_year: "",
    last_percentage: "",
    last_division: "",
    last_result: "",
    house_id: "",
    fee_category_id: "",
    transport_type: "By Self",
    transport_area_id: "",
    hostel_id: "",
    class_id: "",
    section_id: "",
    shift_id: "",
    stream_id: "",
    pen_number: "",
    student_app_password: "",
    is_rte: 0,
    rte_application_no: "",
    status: "Active",
  };

  const [form, setForm] = useState(initialForm);

  const loadAdmissionData = async () => {
    try {
      setLoading(true);
      const [metaRes, listRes] = await Promise.all([
        fetch(
          `${API_BASE_URL}/student_admission.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}&user_id=${authUser.id || 0}`,
          { headers: { "X-Session-Id": sessionId } }
        ),
        fetch(
          `${API_BASE_URL}/student_admission.php?action=list&branch_id=${branchId}&session_id=${sessionId}&user_id=${authUser.id || 0}`,
          { headers: { "X-Session-Id": sessionId } }
        ),
      ]);
      const metaData = await metaRes.json();
      const listData = await listRes.json();

      if (metaData.status === "success") {
        setMeta(metaData);
        const firstClassId = metaData.classes[0]?.id || "";
        setForm((prev) => ({
          ...prev,
          reg_no: prev.reg_no || metaData.next_reg_no || "1001",
          uid: prev.uid || metaData.next_uid || `STUD-${metaData.next_reg_no || "1001"}`,
          admission_no: prev.admission_no || metaData.next_admission_no || "",
          admission_date: prev.admission_date || metaData.today,
          class_id: prev.class_id || firstClassId,
          house_id: prev.house_id || metaData.initial_house_id || "",
          fee_category_id: prev.fee_category_id || metaData.fee_categories[0]?.id || "",
          category: prev.category || metaData.categories[0]?.category_name || "General",
          caste: prev.caste || metaData.castes[0]?.caste_name || "NA",
          locality: prev.locality || metaData.localities[0]?.locality_name || "",
        }));
      }
      if (listData.status === "success") {
        setStudents(listData.data || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to connect to student admission API." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmissionData();
  }, [branchId, sessionId]);

  const handleClassChange = async (newClassId) => {
    setForm((prev) => ({
      ...prev,
      class_id: newClassId,
      section_id: "",
      stream_id: "",
    }));

    if (!newClassId) return;

    try {
      const res = await fetch(
        `${API_BASE_URL}/student_admission.php?action=get_class_house&branch_id=${branchId}&session_id=${sessionId}&class_id=${newClassId}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success" && data.house_id) {
        setForm((prev) => ({ ...prev, house_id: data.house_id }));
      }
    } catch (e) {
      console.error("Could not fetch cyclic house", e);
    }
  };

  // Automatic transfer listener from Student Enquiry "Admit" button
  useEffect(() => {
    const pendingDataStr = sessionStorage.getItem("pending_enquiry_admission");
    if (!pendingDataStr || meta.classes.length === 0) return;

    try {
      const data = JSON.parse(pendingDataStr);

      const matchedCategory = meta.categories.find(
        (c) => String(c.id) === String(data.category_id)
      );
      const matchedCaste = meta.castes.find(
        (c) => String(c.id) === String(data.caste_id)
      );

      const targetClassId = data.class_id || meta.classes[0]?.id || "";

      setForm((prev) => ({
        ...prev,
        student_name: data.student_name || "",
        father_name: data.father_name || "",
        mother_name: data.mother_name || "",
        dob: data.dob || "",
        primary_contact: data.mobile_no || "",
        whatsapp_contact: data.whatsapp_no || data.mobile_no || "",
        address: data.address || "",
        class_id: targetClassId,
        category: matchedCategory?.category_name || prev.category || "General",
        caste: matchedCaste?.caste_name || prev.caste || "NA",
        fee_category_id: data.fee_category_id || prev.fee_category_id || "",
        enquiry_ref_id: data.enquiry_id || null,
        admission_no: meta.next_admission_no || prev.admission_no,
      }));

      if (data.student_image) {
        setPreviews((prev) => ({
          ...prev,
          student: `${API_BASE_URL}/${data.student_image}`,
        }));
      }

      if (targetClassId) {
        handleClassChange(targetClassId);
      }

      setShowAddModal(true);
      sessionStorage.removeItem("pending_enquiry_admission");
    } catch (err) {
      console.error("Error reading pending enquiry transfer:", err);
    }
  }, [meta.classes, meta.next_admission_no]);

  // Open View Dossier & Fetch Document Wallet
  const handleOpenView = async (row) => {
    setViewingStudent(row);
    setStudentWallet(null);
    setLoadingWallet(true);

    try {
      const targetClassId = row.class_id;
      const targetSectionId = row.section_id || "";

      const res = await fetch(
        `${API_BASE_URL}/student_document_wallet.php?action=list&branch_id=${branchId}&session_id=${sessionId}&class_id=${targetClassId}&section_id=${targetSectionId}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const resData = await res.json();

      if (resData.status === "success" && Array.isArray(resData.data)) {
        const found = resData.data.find(
          (item) => Number(item.student_id) === Number(row.student_id)
        );
        if (found && found.wallet) {
          setStudentWallet(found.wallet);
        }
      }
    } catch (err) {
      console.error("Failed to load student document wallet:", err);
    } finally {
      setLoadingWallet(false);
    }
  };

  const handleOpenAdd = async () => {
    setPreviews({ student: null, father: null, mother: null });
    setPhotos({ student: null, father: null, mother: null });

    const firstClassId = meta.classes[0]?.id || "";

    // Fetch fresh sequence for next admission number dynamically
    let latestAdmNo = meta.next_admission_no;
    try {
      const freshMetaRes = await fetch(
        `${API_BASE_URL}/student_admission.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}&user_id=${authUser.id || 0}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const freshMeta = await freshMetaRes.json();
      if (freshMeta.status === "success" && freshMeta.next_admission_no) {
        latestAdmNo = freshMeta.next_admission_no;
        setMeta((prev) => ({ ...prev, ...freshMeta }));
      }
    } catch (e) {}

    setForm({
      ...initialForm,
      reg_no: meta.next_reg_no,
      uid: meta.next_uid,
      admission_no: latestAdmNo || "",
      admission_date: meta.today,
      class_id: firstClassId,
      house_id: meta.initial_house_id || "",
      fee_category_id: meta.fee_categories[0]?.id || "",
      category: meta.categories[0]?.category_name || "General",
      caste: meta.castes[0]?.caste_name || "NA",
      locality: meta.localities[0]?.locality_name || "",
    });
    setShowAddModal(true);
  };

  const handlePhotoSelect = (e, type) => {
    const file = e.target.files[0];
    if (file) {
      setPhotos((prev) => ({ ...prev, [type]: file }));
      setPreviews((prev) => ({ ...prev, [type]: URL.createObjectURL(file) }));
    }
  };

  const handleRemovePhoto = (type) => {
    setPhotos((prev) => ({ ...prev, [type]: null }));
    setPreviews((prev) => ({ ...prev, [type]: null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.student_name.trim() || !form.primary_contact.trim() || !form.class_id || !form.fee_category_id) {
      setFeedback({ type: "error", message: "Student Name, Contact, Class, and Fee Category are mandatory." });
      return;
    }

    if (form.transport_type === "By Bus" && !form.transport_area_id) {
      setFeedback({ type: "error", message: "Please select the Bus Transport Area." });
      return;
    }

    if (form.transport_type === "Hostel" && !form.hostel_id) {
      setFeedback({ type: "error", message: "Please select a Hostel accommodation." });
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "create_student");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);

      Object.keys(form).forEach((k) => {
        if (form[k] !== null && form[k] !== undefined) {
          formData.append(k, form[k]);
        }
      });

      if (photos.student) formData.append("student_photo", photos.student);
      if (photos.father) formData.append("father_photo", photos.father);
      if (photos.mother) formData.append("mother_photo", photos.mother);

      const res = await fetch(`${API_BASE_URL}/student_admission.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowAddModal(false);
        loadAdmissionData();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to submit student record." });
    } finally {
      setSubmitting(false);
    }
  };

  const availableSections = meta.sections.filter(
    (s) => !form.class_id || s.class_id == form.class_id
  );

  const availableStreams = meta.streams.filter(
    (st) => !form.class_id || st.class_id == form.class_id
  );

  const filteredStudents = students.filter(
    (s) =>
      s.student?.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.student?.uid?.toLowerCase().includes(search.toLowerCase()) ||
      s.student?.reg_no?.toLowerCase().includes(search.toLowerCase()) ||
      s.student?.admission_no?.toLowerCase().includes(search.toLowerCase()) ||
      s.student?.primary_contact?.includes(search)
  );

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 text-slate-800 font-sans">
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

      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, UID, admission no, phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 py-1.5 text-xs outline-none focus:border-slate-800"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500 font-medium">Total: {filteredStudents.length}</span>
          {Boolean(meta.permissions.can_save) && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>New Admission Entry</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Student Records Grid */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3">UID / Admission No</th>
                <th className="py-2.5 px-3">Student Name</th>
                <th className="py-2.5 px-3">Class & Section</th>
                <th className="py-2.5 px-3">House</th>
                <th className="py-2.5 px-3">Primary Contact</th>
                <th className="py-2.5 px-3">Transport Type</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#151b28]" />
                    <span>Loading student admission entries...</span>
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No student admission entries found in this session.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-mono">
                      <span className="font-bold text-slate-900">{row.student?.uid || "N/A"}</span>
                      <span className="text-[10px] text-indigo-700 font-bold block">
                        Adm: {row.student?.admission_no || "—"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-800">{row.student?.name || "Student"}</div>
                      <div className="text-[10px] text-slate-400">F: {row.student?.father_name || "—"}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {row.class_name || `Class ${row.class_id}`} {row.section_name ? `(${row.section_name})` : ""}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
                        {row.house_name}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {row.student?.primary_contact || "—"}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700 border border-indigo-200">
                        {row.transport_type === "By Bus" && <Bus size={11} />}
                        {row.transport_type === "Hostel" && <Home size={11} />}
                        <span>{row.transport_type}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenView(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 transition-colors cursor-pointer"
                        title="View Student"
                      >
                        <Eye size={13} />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: View Student Read-Only Dossier */}
      {viewingStudent &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3.5 bg-slate-50/80">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#151b28] text-white">
                    <Eye size={15} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Student Information
                    </h3>
                    <p className="text-[10px] text-slate-400">UID: {viewingStudent.student?.uid} • Read-only Record</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingStudent(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="text-center space-y-1.5">
                    <div className="h-28 w-24 mx-auto rounded-lg border border-slate-300 bg-white overflow-hidden shadow-sm flex items-center justify-center">
                      {viewingStudent.student?.student_photo ? (
                        <img
                          src={`${API_BASE_URL}/${viewingStudent.student.student_photo}`}
                          alt="Student"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User size={28} className="text-slate-300" />
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Student Photo</span>
                  </div>

                  <div className="text-center space-y-1.5">
                    <div className="h-28 w-24 mx-auto rounded-lg border border-slate-300 bg-white overflow-hidden shadow-sm flex items-center justify-center">
                      {viewingStudent.student?.father_photo ? (
                        <img
                          src={`${API_BASE_URL}/${viewingStudent.student.father_photo}`}
                          alt="Father"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User size={28} className="text-slate-300" />
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Father Photo</span>
                  </div>

                  <div className="text-center space-y-1.5">
                    <div className="h-28 w-24 mx-auto rounded-lg border border-slate-300 bg-white overflow-hidden shadow-sm flex items-center justify-center">
                      {viewingStudent.student?.mother_photo ? (
                        <img
                          src={`${API_BASE_URL}/${viewingStudent.student.mother_photo}`}
                          alt="Mother"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User size={28} className="text-slate-300" />
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Mother Photo</span>
                  </div>

                  <div className="flex flex-col justify-center space-y-2 border-l border-slate-200 pl-4">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Admission No</span>
                      <b className="font-mono text-indigo-900 text-sm">{viewingStudent.student?.admission_no || "—"}</b>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Registration No</span>
                      <span className="font-mono text-slate-700">{viewingStudent.student?.reg_no || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Status</span>
                      <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                        {viewingStudent.status || "Active"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block border-b border-slate-100 pb-2">
                    1. Student Demographic & Personal Information
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Full Name</span>
                      <span className="font-bold text-slate-800">{viewingStudent.student?.name}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Date of Birth</span>
                      <span className="font-mono text-slate-800">{formatDate(viewingStudent.student?.dob)}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Gender</span>
                      <span className="font-semibold text-slate-800">{viewingStudent.student?.gender || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Social Category</span>
                      <span className="font-semibold text-slate-800">{viewingStudent.student?.category || "General"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Caste</span>
                      <span className="font-semibold text-slate-800">{viewingStudent.student?.caste || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Religion</span>
                      <span className="font-semibold text-slate-800">{viewingStudent.student?.religion || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Nationality</span>
                      <span className="font-semibold text-slate-800">{viewingStudent.student?.nationality || "Indian"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Aadhaar Status</span>
                      <span className="font-semibold text-slate-800">{viewingStudent.student?.aadhar ? "Provided" : "Not Provided"}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block border-b border-slate-100 pb-2">
                    2. Parents & Contact Details
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Father's Name</span>
                      <span className="font-bold text-slate-800">{viewingStudent.student?.father_name || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Father's Occupation</span>
                      <span className="text-slate-800">{viewingStudent.student?.father_occupation || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Primary Mobile</span>
                      <span className="font-mono font-bold text-indigo-700">{viewingStudent.student?.primary_contact || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Mother's Name</span>
                      <span className="font-bold text-slate-800">{viewingStudent.student?.mother_name || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Mother's Occupation</span>
                      <span className="text-slate-800">{viewingStudent.student?.mother_occupation || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Whatsapp Mobile</span>
                      <span className="font-mono text-slate-800">{viewingStudent.student?.whatsapp_contact || "—"}</span>
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <span className="text-[10.5px] text-slate-400 block">Permanent Address</span>
                      <span className="text-slate-800">
                        {viewingStudent.student?.address || "—"}, {viewingStudent.student?.locality || ""}, {viewingStudent.student?.state || ""} {viewingStudent.student?.pincode ? `- ${viewingStudent.student.pincode}` : ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block border-b border-slate-100 pb-2">
                    3. Academic & School Facility Allocation
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Assigned Class</span>
                      <span className="font-bold text-slate-900">{viewingStudent.class_name || `Class ${viewingStudent.class_id}`}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Section</span>
                      <span className="font-semibold text-slate-800">{viewingStudent.section_name || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">House</span>
                      <span className="font-semibold text-amber-800">{viewingStudent.house_name || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Fee Category</span>
                      <span className="font-semibold text-slate-800">{viewingStudent.fee_category_name || "Standard"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">Transport Facility</span>
                      <span className="font-semibold text-indigo-700">{viewingStudent.transport_type}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">PEN Number</span>
                      <span className="font-mono text-slate-800">{viewingStudent.pen_number || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-400 block">RTE Student</span>
                      <span className="font-semibold text-slate-800">
                        {viewingStudent.is_rte === 1 ? `Yes (${viewingStudent.rte_application_no || ""})` : "No"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/70">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-emerald-600" />
                      4. Verified Student Document Wallet
                    </span>
                  </div>

                  {loadingWallet ? (
                    <div className="p-4 text-center text-slate-400">
                      <Loader2 size={16} className="mx-auto animate-spin mb-1 text-slate-600" />
                      <span>Fetching verified documents from wallet...</span>
                    </div>
                  ) : !studentWallet ? (
                    <p className="text-[11px] text-slate-400 italic">
                      No document wallet record uploaded for this student yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                      {studentWallet.doc_student_id && (
                        <a
                          href={`${API_BASE_URL}/${studentWallet.doc_student_id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-slate-200 hover:border-indigo-400 transition-colors shadow-sm"
                        >
                          <span className="truncate font-semibold text-slate-700">
                            Student ID ({studentWallet.student_id_type?.toUpperCase() || "Aadhaar"})
                          </span>
                          <ExternalLink size={12} className="text-indigo-600 shrink-0 ml-1.5" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 p-3 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setViewingStudent(null)}
                  className="rounded-xl bg-[#151b28] px-5 py-2 text-xs font-semibold text-white hover:bg-slate-900 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Modal: New Admission Entry with Unified Admission No Rule */}
      {showAddModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3.5 bg-slate-50/80">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#151b28] text-white">
                    <GraduationCap size={15} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Student Admission Entry System</h3>
                    <p className="text-[10px] text-slate-400">
                      Session: <b className="text-slate-800">{activeSession?.session_name || "Current Session"}</b> • Auto Sequenced Admission No Rule
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Card 1: Primary Identity & Admission Number */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Reg No (Auto)</label>
                      <input
                        type="text"
                        readOnly
                        value={form.reg_no}
                        className={`${inputClass} bg-slate-100 text-slate-600 font-mono font-bold cursor-not-allowed`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Generated UID</label>
                      <input
                        type="text"
                        readOnly
                        value={form.uid}
                        className={`${inputClass} bg-indigo-50 border-indigo-200 text-indigo-700 font-mono font-bold cursor-not-allowed`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span>Admission No *</span>
                        <span className="text-[9.5px] text-indigo-700 font-semibold bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">
                          {activeSession?.session_name || "Auto"}
                        </span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.admission_no}
                        onChange={(e) => setForm({ ...form, admission_no: e.target.value })}
                        placeholder="e.g. 2026-2027-1001"
                        className={`${inputClass} font-mono font-bold text-slate-900 border-indigo-300 focus:border-[#151b28]`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Sr No (Manual)</label>
                      <input
                        type="text"
                        value={form.sr_no_manual}
                        onChange={(e) => setForm({ ...form, sr_no_manual: e.target.value })}
                        placeholder="Optional SR"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Student Name *</label>
                    <input
                      type="text"
                      required
                      value={form.student_name}
                      onChange={(e) => setForm({ ...form, student_name: e.target.value })}
                      placeholder="Student full name"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span>Admission Date *</span>
                        {(!meta.permissions.can_back_date || !meta.permissions.can_future_date) && (
                          <span className="text-[10px] text-amber-600 flex items-center gap-0.5">
                            <Lock size={9} /> Restricted
                          </span>
                        )}
                      </label>
                      <input
                        type="date"
                        required
                        value={form.admission_date}
                        min={!meta.permissions.can_back_date ? meta.today : undefined}
                        max={!meta.permissions.can_future_date ? meta.today : undefined}
                        onChange={(e) => setForm({ ...form, admission_date: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">DOB *</label>
                      <input
                        type="date"
                        required
                        value={form.dob}
                        onChange={(e) => setForm({ ...form, dob: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Gender *</label>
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
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Category *</label>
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
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Caste *</label>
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
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Religion *</label>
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
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Nationality *</label>
                      <select
                        value={form.nationality}
                        onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                        className={inputClass}
                      >
                        <option value="Indian">Indian</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Aadhaar No</label>
                      <input
                        type="text"
                        value={form.aadhar}
                        onChange={(e) => setForm({ ...form, aadhar: e.target.value })}
                        placeholder="12 Digit Aadhaar"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Email Id</label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="abc@gmail.com"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>

                {/* Card 2: Parent & Guardian Details */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Father's Name *</label>
                      <input
                        type="text"
                        required
                        value={form.father_name}
                        onChange={(e) => setForm({ ...form, father_name: e.target.value })}
                        placeholder="Father's name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Occupation</label>
                      <input
                        type="text"
                        value={form.father_occupation}
                        onChange={(e) => setForm({ ...form, father_occupation: e.target.value })}
                        placeholder="Occupation"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Marriage Anniversary</label>
                      <input
                        type="date"
                        value={form.marriage_anniversary}
                        onChange={(e) => setForm({ ...form, marriage_anniversary: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Mother's Name</label>
                      <input
                        type="text"
                        value={form.mother_name}
                        onChange={(e) => setForm({ ...form, mother_name: e.target.value })}
                        placeholder="Mother's name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Mother's Occupation</label>
                      <input
                        type="text"
                        value={form.mother_occupation}
                        onChange={(e) => setForm({ ...form, mother_occupation: e.target.value })}
                        placeholder="Occupation"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>

                {/* Card 3: Address & Contact */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Address *</label>
                    <input
                      type="text"
                      required
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Permanent full address"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">State *</label>
                      <select
                        value={form.state}
                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                        className={inputClass}
                      >
                        <option value="Uttar Pradesh (09)">Uttar Pradesh (09)</option>
                        <option value="Bihar (10)">Bihar (10)</option>
                        <option value="Delhi (07)">Delhi (07)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Locality *</label>
                      <select
                        required
                        value={form.locality}
                        onChange={(e) => setForm({ ...form, locality: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">-- Select Locality --</option>
                        {meta.localities.map((loc) => (
                          <option key={loc.id} value={loc.locality_name}>
                            {loc.locality_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Pincode</label>
                      <input
                        type="text"
                        value={form.pincode}
                        onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                        placeholder="e.g. 274402"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Pri. Contact No *</label>
                      <input
                        type="tel"
                        required
                        value={form.primary_contact}
                        onChange={(e) => setForm({ ...form, primary_contact: e.target.value })}
                        placeholder="Primary mobile"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Sec. Contact No</label>
                      <input
                        type="tel"
                        value={form.secondary_contact}
                        onChange={(e) => setForm({ ...form, secondary_contact: e.target.value })}
                        placeholder="Secondary mobile"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Whatsapp No</label>
                      <input
                        type="tel"
                        value={form.whatsapp_contact}
                        onChange={(e) => setForm({ ...form, whatsapp_contact: e.target.value })}
                        placeholder="WhatsApp mobile"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>
                </div>

                {/* Card 4: Class & Facility Allocation */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span>House</span>
                        <span className="text-[10px] text-emerald-600 flex items-center gap-0.5">
                          <Sparkles size={10} /> Auto Cycle
                        </span>
                      </label>
                      <select
                        value={form.house_id}
                        onChange={(e) => setForm({ ...form, house_id: e.target.value })}
                        className={`${inputClass} border-emerald-200 bg-emerald-50/20`}
                      >
                        <option value="">-- Select House --</option>
                        {meta.houses.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.house_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Fee Category *</label>
                      <select
                        required
                        value={form.fee_category_id}
                        onChange={(e) => setForm({ ...form, fee_category_id: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">-- Select Fee Category --</option>
                        {meta.fee_categories.map((fc) => (
                          <option key={fc.id} value={fc.id}>
                            {fc.fee_category}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Transport Type</label>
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
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Class *</label>
                      <select
                        required
                        value={form.class_id}
                        onChange={(e) => handleClassChange(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">-- Choose Class --</option>
                        {meta.classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.class_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Section *</label>
                      <select
                        required
                        value={form.section_id}
                        onChange={(e) => setForm({ ...form, section_id: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">-- Select Section --</option>
                        {availableSections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.section_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {availableStreams.length > 0 ? (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">Stream *</label>
                        <select
                          required
                          value={form.stream_id}
                          onChange={(e) => setForm({ ...form, stream_id: e.target.value })}
                          className={inputClass}
                        >
                          <option value="">-- Choose Stream --</option>
                          {availableStreams.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.stream_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">PEN Number</label>
                        <input
                          type="text"
                          value={form.pen_number}
                          onChange={(e) => setForm({ ...form, pen_number: e.target.value })}
                          placeholder="Permanent Education Number"
                          className={inputClass}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Card 5: Photos */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div className="rounded-2xl border border-sky-200 p-4 text-center space-y-3">
                      <span className="text-xs font-bold text-sky-600 block">Student Photo</span>
                      <div className="mx-auto flex h-36 w-full max-w-[210px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden relative">
                        {previews.student ? (
                          <img src={previews.student} alt="Student" className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">No Photo</span>
                        )}
                      </div>
                      <div className="flex justify-center gap-2">
                        <label className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-sky-500 text-white shadow-sm hover:bg-sky-600">
                          <Upload size={14} />
                          <input type="file" accept="image/*" onChange={(e) => handlePhotoSelect(e, "student")} className="hidden" />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto("student")}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-white shadow-sm hover:bg-rose-600 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-blue-200 p-4 text-center space-y-3">
                      <span className="text-xs font-bold text-blue-600 block">Father Photo</span>
                      <div className="mx-auto flex h-36 w-full max-w-[210px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden relative">
                        {previews.father ? (
                          <img src={previews.father} alt="Father" className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">No Photo</span>
                        )}
                      </div>
                      <div className="flex justify-center gap-2">
                        <label className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm hover:bg-blue-700">
                          <Upload size={14} />
                          <input type="file" accept="image/*" onChange={(e) => handlePhotoSelect(e, "father")} className="hidden" />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto("father")}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-white shadow-sm hover:bg-rose-600 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-amber-200 p-4 text-center space-y-3">
                      <span className="text-xs font-bold text-amber-600 block">Mother Photo</span>
                      <div className="mx-auto flex h-36 w-full max-w-[210px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden relative">
                        {previews.mother ? (
                          <img src={previews.mother} alt="Mother" className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">No Photo</span>
                        )}
                      </div>
                      <div className="flex justify-center gap-2">
                        <label className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-amber-500 text-white shadow-sm hover:bg-amber-600">
                          <Upload size={14} />
                          <input type="file" accept="image/*" onChange={(e) => handlePhotoSelect(e, "mother")} className="hidden" />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto("mother")}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-white shadow-sm hover:bg-rose-600 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Submit Buttons */}
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="rounded-xl border border-slate-200 px-5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-6 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <Loader2 size={14} className="animate-spin" />}
                    <span>Save Student Record</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";