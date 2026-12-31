import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
  GraduationCap,
  Printer,
  CreditCard,
  Banknote,
  Globe,
  X,
  Lock,
  Sparkles,
  Bus,
  Home,
  MapPin,
  Layers,
  UserCheck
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

export default function StudentRenewal({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [search, setSearch] = useState("");

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [branchMeta, setBranchMeta] = useState(null);

  // Modal Dropdown Metadata from API
  const [meta, setMeta] = useState({
    sections: [],
    streams: [],
    houses: [],
    fee_categories: [],
    localities: [],
    transport_areas: [],
    hostels: [],
    next_admission_no: ""
  });

  // Modal State & Form Controls
  const [renewingStudent, setRenewingStudent] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Facility, Admission No, & Address Fields
  const [form, setForm] = useState({
    class_id: "",
    section_id: "",
    stream_id: "",
    house_id: "",
    fee_category_id: "",
    admission_no: "",
    transport_type: "By Self",
    transport_area_id: "",
    hostel_id: "",
    address: "",
    locality: "",
    pincode: "",
    payment_mode: "Cash",
    custom_amount: 0,
    transaction_ref: "",
    renewal_date: new Date().toISOString().split("T")[0]
  });

  // 1. Load Initial Modal Metadata & Branch Details
  useEffect(() => {
    fetch(`${API_BASE_URL}/student_renewal.php?action=modal_metadata&branch_id=${branchId}&session_id=${sessionId}`, {
      headers: { "X-Session-Id": String(sessionId) }
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.status === "success") {
          setBranchMeta(d.branch || {});
          setClasses(d.classes || []);
          setMeta({
            sections: d.sections || [],
            streams: d.streams || [],
            houses: d.houses || [],
            fee_categories: d.fee_categories || [],
            localities: d.localities || [],
            transport_areas: d.transport_areas || [],
            hostels: d.hostels || [],
            next_admission_no: d.next_admission_no || ""
          });
        }
      })
      .catch(() => {});
  }, [branchId, sessionId]);

  // 2. Load Pending Promoted Students (Excludes already renewed)
  const loadCandidates = async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/student_renewal.php?action=list&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClass}&search=${encodeURIComponent(
          search
        )}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setStudents(data.data || []);
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load candidates." });
      }
    } catch {
      setFeedback({ type: "error", message: "Error contacting renewal service." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCandidates();
  }, [branchId, sessionId, selectedClass, search]);

  // Open Modal, populate form, fetch real-time next admission number and cyclic house
  const handleOpenRenewalModal = async (stu) => {
    setRenewingStudent(stu);

    const targetClassId = stu.promoted_class_id;
    let initialHouseId = meta.houses[0]?.id || "";
    let nextAdm = meta.next_admission_no || `${activeSession?.session_name || "2026-2027"}-1001`;

    try {
      const [houseRes, metaRes] = await Promise.all([
        fetch(
          `${API_BASE_URL}/student_renewal.php?action=get_class_house&branch_id=${branchId}&session_id=${sessionId}&class_id=${targetClassId}`,
          { headers: { "X-Session-Id": String(sessionId) } }
        ),
        fetch(
          `${API_BASE_URL}/student_renewal.php?action=modal_metadata&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": String(sessionId) } }
        )
      ]);

      const houseData = await houseRes.json();
      const metaData = await metaRes.json();

      if (houseData.status === "success" && houseData.house_id) {
        initialHouseId = houseData.house_id;
      }
      if (metaData.status === "success" && metaData.next_admission_no) {
        nextAdm = metaData.next_admission_no;
        setMeta((prev) => ({ ...prev, next_admission_no: metaData.next_admission_no }));
      }
    } catch (e) {}

    setForm({
      class_id: targetClassId,
      section_id: "",
      stream_id: "",
      house_id: initialHouseId,
      fee_category_id: meta.fee_categories[0]?.id || "",
      admission_no: nextAdm,
      transport_type: "By Self",
      transport_area_id: "",
      hostel_id: "",
      address: stu.address || "",
      locality: stu.locality || "",
      pincode: stu.pincode || "",
      payment_mode: "Cash",
      custom_amount: Number(stu.renewal_fee) || 0,
      transaction_ref: "",
      renewal_date: new Date().toISOString().split("T")[0]
    });
  };

  // Dedicated Half A4 (A5 Landscape) Official Receipt Print Engine with School Header support
  const printHalfA4Receipt = (stu, txnData) => {
    const printWin = window.open("", "_blank", "width=850,height=600");
    if (!printWin) {
      alert("Please allow pop-ups to print the Renewal Receipt.");
      return;
    }

    const schoolHeaderImg = branchMeta?.school_header ? `${API_BASE_URL}/${branchMeta.school_header}` : "";
    const logoUrl = branchMeta?.school_logo ? `${API_BASE_URL}/${branchMeta.school_logo}` : "";
    const principalSign = branchMeta?.principal_sign ? `${API_BASE_URL}/${branchMeta.principal_sign}` : "";

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>Receipt_${txnData.receipt_no}_${stu.student_name}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body {
            margin: 0;
            padding: 0;
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
            color: #111;
            font-size: 10pt;
            background: #fff;
          }
          .receipt-container {
            width: 100%;
            height: 135mm;
            border: 2px dashed #17264A;
            border-radius: 10px;
            padding: 8mm 10mm;
            position: relative;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            background: #FAFAFC;
          }
          .header-banner {
            width: 100%;
            object-fit: contain;
            border-bottom: 2px solid #17264A;
            margin-bottom: 6px;
            display: block;
          }
          .receipt-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #17264A;
            padding-bottom: 6px;
          }
          .logo {
            max-height: 50px;
            max-width: 110px;
            object-fit: contain;
          }
          .school-title {
            text-align: center;
            flex: 1;
            margin: 0 10px;
          }
          .school-title h1 {
            margin: 0;
            font-size: 15pt;
            font-family: Georgia, serif;
            color: #17264A;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .school-title p {
            margin: 2px 0 0;
            font-size: 8pt;
            color: #555;
          }
          .badge-paid {
            display: inline-block;
            background: #16a34a;
            color: #fff;
            font-size: 9.5pt;
            font-weight: bold;
            padding: 3px 12px;
            border-radius: 20px;
            letter-spacing: 1px;
            text-transform: uppercase;
          }
          .grid-info {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 5px 16px;
            margin: 8px 0;
            background: #fff;
            padding: 8px 12px;
            border-radius: 6px;
            border: 1px solid #E2E8F0;
          }
          .row-item {
            font-size: 8.5pt;
            line-height: 1.35;
          }
          .row-item span.label {
            color: #64748B;
            font-weight: 600;
            display: inline-block;
            width: 105px;
            text-transform: uppercase;
            font-size: 7.5pt;
          }
          .row-item span.val {
            color: #0F172A;
            font-weight: bold;
          }
          .fee-box {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #F1F3F9;
            border: 1.5px solid #CBD5E1;
            padding: 6px 12px;
            border-radius: 6px;
          }
          .fee-box .amount {
            font-size: 13pt;
            font-weight: bold;
            color: #17264A;
            font-family: monospace;
          }
          .receipt-footer {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            margin-top: 4px;
            padding-top: 4px;
            border-top: 1px solid #CBD5E1;
            font-size: 7.5pt;
            color: #64748B;
          }
          .sign-col {
            text-align: center;
            width: 130px;
          }
          .sign-img {
            max-height: 32px;
            margin-bottom: 2px;
          }
          .sign-line {
            border-top: 1px solid #17264A;
            padding-top: 2px;
            font-weight: bold;
            color: #17264A;
            font-size: 7pt;
          }
        </style>
      </head>
      <body>
        <div class="receipt-container">
          <div>
            ${schoolHeaderImg ? `<img src="${schoolHeaderImg}" class="header-banner" />` : `
              <div class="receipt-header">
                ${logoUrl ? `<img src="${logoUrl}" class="logo" />` : `<div style="font-weight:bold;color:#17264A;">RDB ACADEMY</div>`}
                <div class="school-title">
                  <h1>${branchMeta?.branch_name || "R.D.B. ACADEMY"}</h1>
                  <p>${branchMeta?.branch_slogan || "Affiliated with State Educational Authority"}</p>
                  <p style="font-family:monospace;font-size:7pt;">UDISE: ${branchMeta?.udise_code || "—"} | Affiliation: ${branchMeta?.affiliation_number || "—"}</p>
                </div>
                <div class="receipt-meta">
                  <div class="badge-paid">RENEWAL PAID</div>
                </div>
              </div>
            `}

            <div style="display:flex; justify-content:space-between; align-items:center; margin: 4px 0; font-size:8.5pt;">
              <div style="font-family:monospace;"><b>Receipt No:</b> ${txnData.receipt_no}</div>
              <div style="font-family:monospace;"><b>Date:</b> ${formatDate(txnData.date)}</div>
              ${schoolHeaderImg ? `<div class="badge-paid" style="font-size:8pt; padding:2px 8px;">RENEWAL PAID</div>` : ""}
            </div>

            <!-- Student Demographic Info -->
            <div class="grid-info">
              <div class="row-item"><span class="label">Student Name:</span><span class="val" style="text-transform:uppercase;">${stu.student_name}</span></div>
              <div class="row-item"><span class="label">Scholar SR No:</span><span class="val font-mono">${stu.sr_no}</span></div>
              <div class="row-item"><span class="label">Admission No:</span><span class="val font-mono">${txnData.admission_no || form.admission_no || stu.admission_no || "—"}</span></div>
              <div class="row-item"><span class="label">Father's Name:</span><span class="val" style="text-transform:uppercase;">${stu.father_name}</span></div>
              <div class="row-item"><span class="label">Mother's Name:</span><span class="val" style="text-transform:uppercase;">${stu.mother_name}</span></div>
              <div class="row-item"><span class="label">Promoted Class:</span><span class="val" style="color:#1e3a8a;">${stu.promoted_class_name}</span></div>
              <div class="row-item"><span class="label">Session:</span><span class="val">${stu.to_session_name}</span></div>
              <div class="row-item"><span class="label">Primary Contact:</span><span class="val font-mono">${stu.primary_contact}</span></div>
              <div class="row-item" style="grid-column: span 2;">
                <span class="label">Address:</span><span class="val" style="font-weight:normal;font-size:8pt;">${form.address || stu.address || "—"}</span>
              </div>
            </div>

            <!-- Fee Payment Summary -->
            <div class="fee-box">
              <div>
                <span style="display:block;font-size:7.5pt;text-transform:uppercase;color:#475569;font-weight:bold;">Particulars</span>
                <b>Annual Academic Renewal Fee</b>
                <span style="font-size:7.5pt;color:#64748B;display:block;">Mode: ${txnData.mode}</span>
              </div>
              <div class="amount">₹ ${Number(txnData.amount).toFixed(2)}</div>
            </div>
          </div>

          <!-- Footer & Authentications -->
          <div class="receipt-footer">
            <div>
              <b>Status:</b> Renewal Successful • Enrolled in Session ${stu.to_session_name}.<br/>
              <i>Generated by authorized cashier.</i>
            </div>
            <div class="sign-col">
              ${principalSign ? `<img src="${principalSign}" class="sign-img" />` : ""}
              <div class="sign-line">Principal / Signatory</div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();

    const pendingImages = Array.from(printWin.document.images)
      .filter((img) => !img.complete)
      .map((img) => new Promise((r) => { img.onload = img.onerror = r; }));

    Promise.race([Promise.all(pendingImages), new Promise((r) => setTimeout(r, 1200))]).then(() => {
      printWin.focus();
      printWin.print();
    });
  };

  const handleProcessRenewal = async (e) => {
    e.preventDefault();

    if (!renewingStudent) return;

    if (!form.section_id) {
      alert("Please select a Section.");
      return;
    }
    if (!form.fee_category_id) {
      alert("Please select a Fee Category.");
      return;
    }
    if (form.transport_type === "By Bus" && !form.transport_area_id) {
      alert("Please choose a Bus Transport Area.");
      return;
    }
    if (form.transport_type === "Hostel" && !form.hostel_id) {
      alert("Please choose a Hostel accommodation.");
      return;
    }

    // Razorpay Integration
    if (form.payment_mode === "Razorpay") {
      const razorpayKey = branchMeta?.razorpay_key_id;
      if (!razorpayKey) {
        alert("Razorpay Key ID is not configured in branch_details.");
        return;
      }

      if (!window.Razorpay) {
        alert("Razorpay SDK is not loaded. Please connect to internet or check index.html script tag.");
        return;
      }

      const options = {
        key: razorpayKey,
        amount: Math.round(Number(form.custom_amount) * 100),
        currency: "INR",
        name: branchMeta?.branch_name || "RDB Academy",
        description: `Student Renewal Fee - ${renewingStudent.student_name} (${renewingStudent.promoted_class_name})`,
        handler: function (response) {
          executeRenewalRecord(response.razorpay_payment_id);
        },
        prefill: {
          name: renewingStudent.student_name,
          contact: renewingStudent.primary_contact !== "—" ? renewingStudent.primary_contact : "",
        },
        theme: {
          color: "#17264A",
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
      return;
    }

    executeRenewalRecord(form.transaction_ref);
  };

  const executeRenewalRecord = async (refNo) => {
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/student_renewal.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId),
        },
        body: JSON.stringify({
          promotion_id: renewingStudent.promotion_id,
          student_id: renewingStudent.student_id,
          class_id: form.class_id,
          section_id: form.section_id,
          stream_id: form.stream_id || null,
          house_id: form.house_id || null,
          fee_category_id: form.fee_category_id,
          admission_no: form.admission_no,
          transport_type: form.transport_type,
          transport_area_id: form.transport_area_id || null,
          hostel_id: form.hostel_id || null,
          address: form.address,
          locality: form.locality,
          pincode: form.pincode,
          amount: form.custom_amount,
          payment_mode: form.payment_mode,
          transaction_ref: refNo || ("TXN-" + Date.now()),
          renewal_date: form.renewal_date,
          collected_by: authUser.name || "Cashier",
        }),
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        const stuSnapshot = { ...renewingStudent };
        const txnData = {
          receipt_no: data.receipt_no,
          amount: data.amount,
          mode: data.mode,
          date: data.date,
          admission_no: data.admission_no
        };

        setRenewingStudent(null);
        loadCandidates();
        printHalfA4Receipt(stuSnapshot, txnData);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to process renewal." });
    } finally {
      setSubmitting(false);
    }
  };

  const availableSections = meta.sections.filter(
    (s) => String(s.class_id) === String(form.class_id)
  );

  const availableStreams = meta.streams.filter(
    (st) => String(st.class_id) === String(form.class_id)
  );

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans">
      {/* Alert Banner */}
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

      {/* Top Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <RefreshCw size={18} className="text-[#17264A]" />
            Student Academic Renewal & Fee Collection Desk
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Destination Session: <b className="text-slate-800">{activeSession?.session_name || "Current Session"}</b> • Pending renewal students queue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="absolute left-3.5 top-2.5 text-slate-400" size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Student, SR, UID..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
            />
          </div>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
          >
            <option value="">All Promoted Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.class_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Student List Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[11px] font-bold text-[#17264A]">
                <th className="p-3">SR No.</th>
                <th className="p-3">Student Name</th>
                <th className="p-3">Father's Name</th>
                <th className="p-3">Promoted Class</th>
                <th className="p-3">Session Flow</th>
                <th className="p-3">Renewal Fee</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Loading candidates for session {activeSession?.session_name}...</span>
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-400">
                    No pending students awaiting renewal for this session.
                  </td>
                </tr>
              ) : (
                students.map((r) => (
                  <tr key={r.promotion_id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-[#17264A]">
                      {r.sr_no !== "—" ? (
                        <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5">
                          {r.sr_no}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">No SR</span>
                      )}
                    </td>
                    <td className="p-3">
                      <b className="text-slate-900 block uppercase">{r.student_name}</b>
                      <span className="text-[10px] text-slate-400 font-mono">UID: {r.uid}</span>
                    </td>
                    <td className="p-3 uppercase text-slate-700">{r.father_name}</td>
                    <td className="p-3">
                      <b className="text-indigo-900">{r.promoted_class_name}</b>
                    </td>
                    <td className="p-3 text-[11px] font-mono text-slate-500">
                      {r.from_session_name} → <b className="text-slate-800">{r.to_session_name}</b>
                    </td>
                    <td className="p-3 font-mono font-bold text-slate-900">
                      ₹ {Number(r.renewal_fee).toFixed(2)}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenRenewalModal(r)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow hover:bg-emerald-700 cursor-pointer"
                      >
                        <UserCheck size={13} />
                        <span>Renew Student</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Renewal & Facility Allocation Modal */}
      {renewingStudent &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <RefreshCw size={15} className="text-[#17264A]" />
                  Annual Student Renewal & Facility Setup ({renewingStudent.student_name})
                </span>
                <button
                  type="button"
                  onClick={() => setRenewingStudent(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleProcessRenewal} className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* 1. Read-Only Personal Demographics (Locked) */}
                <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                    <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1">
                      <span>Personal Information (Immutable)</span>
                      <Lock size={11} className="text-slate-400" />
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      UID: {renewingStudent.uid} • SR: {renewingStudent.sr_no}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Student Name</span>
                      <b className="text-slate-900 uppercase">{renewingStudent.student_name}</b>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Date of Birth</span>
                      <span className="font-semibold text-slate-800 font-mono">{formatDate(renewingStudent.dob)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Father's Name</span>
                      <span className="font-semibold text-slate-800 uppercase">{renewingStudent.father_name}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Mother's Name</span>
                      <span className="font-semibold text-slate-800 uppercase">{renewingStudent.mother_name}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Editable Address Details */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3 bg-white">
                  <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block border-b border-slate-100 pb-1">
                    Contact Address (Editable)
                  </span>
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Permanent Address</label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Enter street, village, or colony..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Locality</label>
                      <select
                        value={form.locality}
                        onChange={(e) => setForm({ ...form, locality: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
                      >
                        <option value="">-- Select Locality --</option>
                        {meta.localities.map((l) => (
                          <option key={l.id} value={l.locality_name}>
                            {l.locality_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Pincode</label>
                      <input
                        type="text"
                        value={form.pincode}
                        onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                        placeholder="e.g. 274402"
                        className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono outline-none focus:border-[#17264A]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Academic Facility Allocation (Admission No, Class, Section, Stream, House, Fee Category) */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3 bg-white">
                  <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block border-b border-slate-100 pb-1">
                    Academic & Session Facility Allocation
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Manual / Auto Admission No */}
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-600 mb-1 flex items-center justify-between">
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
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-bold text-slate-900 outline-none focus:border-[#17264A]"
                      />
                    </div>

                    {/* Class Display */}
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-600 block mb-1 flex items-center justify-between">
                        <span>Promoted Class</span>
                        <Lock size={10} className="text-slate-400" />
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={renewingStudent.promoted_class_name}
                        className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 font-bold text-indigo-900 cursor-not-allowed select-none"
                      />
                    </div>

                    {/* Section Selector */}
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Section *</label>
                      <select
                        required
                        value={form.section_id}
                        onChange={(e) => setForm({ ...form, section_id: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#17264A]"
                      >
                        <option value="">-- Select Section --</option>
                        {availableSections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.section_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Stream Selector (Conditionally shown if applicable) */}
                    {availableStreams.length > 0 && (
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Stream *</label>
                        <select
                          required
                          value={form.stream_id}
                          onChange={(e) => setForm({ ...form, stream_id: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#17264A]"
                        >
                          <option value="">-- Choose Stream --</option>
                          {availableStreams.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.stream_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* House Selector (Auto-cycled) */}
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-600 mb-1 flex items-center justify-between">
                        <span>Assigned House</span>
                        <span className="text-[9.5px] text-emerald-600 flex items-center gap-0.5">
                          <Sparkles size={9} /> Auto Cycle
                        </span>
                      </label>
                      <select
                        value={form.house_id}
                        onChange={(e) => setForm({ ...form, house_id: e.target.value })}
                        className="w-full rounded-xl border border-emerald-200 bg-emerald-50/20 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500"
                      >
                        <option value="">-- Select House --</option>
                        {meta.houses.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.house_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Fee Category */}
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Fee Category *</label>
                      <select
                        required
                        value={form.fee_category_id}
                        onChange={(e) => setForm({ ...form, fee_category_id: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#17264A]"
                      >
                        <option value="">-- Select Fee Category --</option>
                        {meta.fee_categories.map((fc) => (
                          <option key={fc.id} value={fc.id}>
                            {fc.fee_category}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Transport & Accommodation */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Transport Facility</label>
                      <select
                        value={form.transport_type}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            transport_type: e.target.value,
                            transport_area_id: "",
                            hostel_id: ""
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#17264A]"
                      >
                        <option value="By Self">By Self</option>
                        <option value="By Bus">By Bus</option>
                        <option value="Hostel">Hostel</option>
                      </select>
                    </div>

                    {form.transport_type === "By Bus" && (
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Bus Transport Area *</label>
                        <select
                          required
                          value={form.transport_area_id}
                          onChange={(e) => setForm({ ...form, transport_area_id: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#17264A]"
                        >
                          <option value="">-- Select Bus Area --</option>
                          {meta.transport_areas.map((ta) => (
                            <option key={ta.id} value={ta.id}>
                              {ta.area_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {form.transport_type === "Hostel" && (
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Hostel *</label>
                        <select
                          required
                          value={form.hostel_id}
                          onChange={(e) => setForm({ ...form, hostel_id: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#17264A]"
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

                {/* 4. Renewal Fee & Payment Collection */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3 bg-slate-50/50">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-700 block mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <span>Renewal Fee Amount (₹)</span>
                          <Lock size={10} className="text-slate-400" />
                        </span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-2 font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          readOnly
                          value={form.custom_amount}
                          className="w-full rounded-xl border border-slate-200 bg-slate-100 pl-7 pr-3 py-1.5 font-mono font-bold text-slate-900 outline-none cursor-not-allowed select-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Renewal Date *</label>
                      <input
                        type="date"
                        required
                        value={form.renewal_date}
                        onChange={(e) => setForm({ ...form, renewal_date: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono outline-none focus:border-[#17264A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Payment Mode *</label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, payment_mode: "Cash" })}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          form.payment_mode === "Cash"
                            ? "border-emerald-600 bg-emerald-50 text-emerald-700 shadow-sm"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                        }`}
                      >
                        <Banknote size={14} />
                        <span>Cash</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setForm({ ...form, payment_mode: "Online" })}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          form.payment_mode === "Online"
                            ? "border-blue-600 bg-blue-50 text-blue-700 shadow-sm"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                        }`}
                      >
                        <Globe size={14} />
                        <span>UPI / QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setForm({ ...form, payment_mode: "Razorpay" })}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          form.payment_mode === "Razorpay"
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                        }`}
                      >
                        <CreditCard size={14} />
                        <span>Razorpay</span>
                      </button>
                    </div>
                  </div>

                  {form.payment_mode === "Online" && (
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-700 block mb-1">UPI Reference / UTR *</label>
                      <input
                        type="text"
                        required
                        value={form.transaction_ref}
                        onChange={(e) => setForm({ ...form, transaction_ref: e.target.value })}
                        placeholder="Enter 12 digit UPI transaction ID..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono outline-none focus:border-blue-600"
                      />
                    </div>
                  )}

                  {form.payment_mode === "Razorpay" && (
                    <div className="p-2.5 bg-indigo-50/70 border border-indigo-200 rounded-xl text-[10.5px] text-indigo-900">
                      Razorpay Checkout popup will trigger for ₹{Number(form.custom_amount).toFixed(2)}. After confirmation, the official receipt prints immediately.
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRenewingStudent(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-1.5 rounded-xl bg-[#17264A] text-white px-6 py-2 font-bold shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <Loader2 size={13} className="animate-spin" />}
                    <span>Confirm Renewal & Print Receipt</span>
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