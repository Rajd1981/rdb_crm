import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Search,
  Printer,
  ShieldCheck,
  Lock,
  FileCheck,
  ExternalLink,
  X,
  Loader2,
  Calendar,
  Eye,
  History,
  FileText,
  AlertTriangle,
  UserCheck
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Base URL for messaging service that serves generated certificate documents
const MESSAGE_SERVICE_BASE_URL = "https://message.rdbacademyedu.in";

function isPdfFile(url) {
  return /\.pdf(\?|$)/i.test(url || "");
}

function formatDate(dStr) {
  if (!dStr || dStr === "0000-00-00") return "—";
  const d = new Date(dStr);
  if (isNaN(d.getTime())) return dStr;
  return `${String(d.getDate()).padStart(2, "0")}-${MONTH_ABBR[d.getMonth()]}-${d.getFullYear()}`;
}

// Document fields tracked in the digital document wallet, with display labels
const WALLET_DOC_FIELDS = [
  { key: "doc_student_id", label: "Student ID Proof" },
  { key: "doc_father_id", label: "Father's ID Proof" },
  { key: "doc_mother_id", label: "Mother's ID Proof" },
  { key: "doc_transfer_certificate", label: "Previous School TC" },
  { key: "doc_previous_marksheet", label: "Previous Marksheet" }
];

export default function ScholarRegister({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [fullRecord, setFullRecord] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  // Load verified register list
  const loadRegister = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/scholar_register.php?action=list&branch_id=${branchId}&session_id=${sessionId}&search=${encodeURIComponent(
          searchTerm
        )}&status=${encodeURIComponent(statusFilter)}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setRecords(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRegister();
  }, [searchTerm, statusFilter, branchId, sessionId]);

  const handleOpenFolio = async (id) => {
    setSelectedRecordId(id);
    setActiveTab("overview");
    setLoadingDetail(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/scholar_register.php?action=get_folio_record&id=${id}&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setFullRecord(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingDetail(false);
    }
  };

  // Count how many documents exist in the wallet (used on the tab label)
  const documentWalletCount = (() => {
    const dw = fullRecord?.document_wallet;
    if (!dw) return 0;
    return WALLET_DOC_FIELDS.reduce((count, f) => (dw[f.key] ? count + 1 : count), 0);
  })();

  // Count how many generated documents (TC / Character Certificate) exist (used on the tab label)
  const generatedDocsCount = (() => {
    const rec = fullRecord?.record;
    if (!rec) return 0;
    let count = 0;
    if (rec.tc_token) count++;
    if (rec.latest_cc_token) count++;
    return count;
  })();

  // -------------------------------------------------------------
  // Generic single-document print handler (used by Document Wallet
  // and by the Audit Trail affidavit entries)
  // -------------------------------------------------------------
  const handlePrintDocument = (url, label = "Document") => {
    if (!url) return;

    const printWin = window.open("", "_blank", "width=900,height=1000");
    if (!printWin) {
      alert("Please enable pop-ups in your browser to print this document.");
      return;
    }

    const isPdf = /\.pdf(\?|$)/i.test(url);
    const bodyContent = isPdf
      ? `<iframe src="${url}" class="doc-frame"></iframe>`
      : `<img src="${url}" class="doc-img" alt="${label}" />`;

    printWin.document.open();
    printWin.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>${label}</title>
        <style>
          @page { size: auto; margin: 8mm; }
          * { box-sizing: border-box; }
          html, body {
            height: 100%;
            margin: 0;
            padding: 0;
            font-family: Arial, sans-serif;
          }
          body {
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .doc-img {
            max-width: 100%;
            max-height: 100vh;
            width: auto;
            height: auto;
            object-fit: contain;
            display: block;
            margin: 0 auto;
          }
          .doc-frame {
            width: 100%;
            height: 100vh;
            border: none;
          }
          @media print {
            html, body { width: 100%; height: 100%; }
            .doc-img { max-height: 100%; }
            .doc-frame { height: 100%; }
          }
        </style>
      </head>
      <body>${bodyContent}</body>
      </html>
    `);
    printWin.document.close();

    if (isPdf) {
      setTimeout(() => {
        printWin.focus();
        printWin.print();
      }, 800);
    } else {
      const img = printWin.document.querySelector("img");
      const triggerPrint = () => {
        printWin.focus();
        printWin.print();
      };
      if (img) {
        img.onload = triggerPrint;
        img.onerror = triggerPrint;
      } else {
        setTimeout(triggerPrint, 1000);
      }
    }
  };

  // -------------------------------------------------------------
  // Dedicated A3 Size Document Print Engine (Uses School Logo)
  // -------------------------------------------------------------
  const handlePrintA3Dossier = () => {
    if (!fullRecord) return;

    const printWin = window.open("", "_blank", "width=1200,height=900");
    if (!printWin) {
      alert("Please enable pop-ups in your browser to print the A3 Scholar Register.");
      return;
    }

    const { record, branch_details, session_promotions, audit_logs } = fullRecord;

    const logoUrl = branch_details?.school_logo ? `${API_BASE_URL}/${branch_details.school_logo}` : "";
    const principalSignUrl = branch_details?.principal_sign ? `${API_BASE_URL}/${branch_details.principal_sign}` : "";
    const studentPhotoUrl = record.student_photo ? `${API_BASE_URL}/${record.student_photo}` : "";

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>Scholar_Register_${record.sr_no}_${record.student_name}</title>
        <style>
          @page {
            size: A3 portrait;
            margin: 10mm 14mm;
          }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body {
            margin: 0;
            padding: 0;
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
            background: #fff;
            color: #111;
            font-size: 11pt;
            line-height: 1.4;
          }
          .page-break {
            page-break-before: always;
            break-before: page;
          }
          .a3-page {
            min-height: 395mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: 10mm;
            border: 2.5px solid #17264A;
            position: relative;
            background: #fff;
          }
          .cover-center {
            text-align: center;
            margin: auto 0;
          }
          .logo-img {
            max-height: 90px;
            max-width: 140px;
            object-fit: contain;
            display: block;
            margin: 0 auto 12px;
          }
          .cover-title {
            font-family: Georgia, serif;
            font-size: 32pt;
            font-weight: bold;
            color: #17264A;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin: 0 0 6px;
          }
          .cover-badge {
            display: inline-block;
            background: #17264A;
            color: #fff;
            font-size: 13pt;
            font-weight: bold;
            padding: 6px 26px;
            border-radius: 30px;
            margin-bottom: 25px;
          }
          .cover-student-card {
            max-width: 750px;
            margin: 0 auto 30px;
            border: 2px dashed #CBD5E1;
            background: #F8FAFC;
            padding: 24px;
            border-radius: 12px;
            text-align: left;
            display: grid;
            grid-template-columns: 140px 1fr;
            gap: 25px;
            align-items: center;
          }
          .cover-student-photo {
            width: 140px;
            height: 165px;
            object-fit: cover;
            border: 1px solid #94A3B8;
            border-radius: 6px;
            background: #e2e8f0;
          }
          .meta-table {
            width: 100%;
            border-collapse: collapse;
          }
          .meta-table td {
            padding: 5px 4px;
            font-size: 11pt;
          }
          .meta-table td.label {
            width: 38%;
            color: #64748B;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 9.5pt;
          }
          .meta-table td.val {
            font-weight: bold;
            color: #0F172A;
          }
          .cover-footer {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            border-top: 1.5px solid #CBD5E1;
            padding-top: 15px;
          }
          .sign-box {
            text-align: center;
            width: 220px;
          }
          .sign-img {
            max-height: 55px;
            max-width: 160px;
            object-fit: contain;
            display: block;
            margin: 0 auto 4px;
          }
          .sign-line {
            border-top: 1.5px solid #17264A;
            padding-top: 4px;
            font-weight: bold;
            font-size: 9.5pt;
            color: #17264A;
          }
          .folio-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #17264A;
            padding-bottom: 10px;
            margin-bottom: 12px;
          }
          .folio-title {
            font-family: Georgia, serif;
            font-size: 18pt;
            font-weight: bold;
            color: #17264A;
          }
          .grid-box {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 10px;
            background: #F1F3F9;
            padding: 12px 14px;
            border-radius: 8px;
            margin-bottom: 14px;
            border: 1px solid #C5CBDD;
          }
          .grid-item small {
            display: block;
            font-size: 8pt;
            color: #5F6784;
            text-transform: uppercase;
          }
          .grid-item b {
            font-size: 11pt;
            color: #0F172A;
          }
          .table-ledger {
            width: 100%;
            border-collapse: collapse;
            margin-top: 8px;
            margin-bottom: 18px;
          }
          .table-ledger th {
            background: #17264A;
            color: #fff;
            text-align: left;
            padding: 8px 10px;
            font-size: 9.5pt;
            border: 1px solid #17264A;
          }
          .table-ledger td {
            padding: 7px 10px;
            border: 1px solid #CBD5E1;
            font-size: 9.5pt;
          }
          .table-ledger tr:nth-child(even) td {
            background: #F8FAFC;
          }
          .badge-pending {
            color: #b45309;
            font-weight: bold;
            background: #fef3c7;
            padding: 2px 6px;
            border-radius: 4px;
            border: 1px solid #fde68a;
            font-size: 8.5pt;
          }
          .audit-card {
            border: 1px solid #CBD5E1;
            border-left: 4px solid #F59E0B;
            background: #FFFBEB;
            padding: 8px 12px;
            border-radius: 6px;
            margin-bottom: 8px;
            font-size: 9pt;
          }
        </style>
      </head>
      <body>
        <!-- PAGE 1: COVER -->
        <div class="a3-page">
          <div class="cover-center">
            ${logoUrl ? `<img src="${logoUrl}" class="logo-img" alt="School Logo" />` : ""}
            <h1 class="cover-title">${branch_details?.branch_name || "R.D.B. ACADEMY"}</h1>
            <div class="cover-badge">PERMANENT SCHOLAR REGISTER (छात्र पंजिका)</div>

            <div class="cover-student-card">
              <div>
                ${
                  studentPhotoUrl
                    ? `<img src="${studentPhotoUrl}" class="cover-student-photo" alt="Photo" />`
                    : `<div class="cover-student-photo" style="display:flex;align-items:center;justify-content:center;color:#64748b;font-weight:bold;">NO PHOTO</div>`
                }
              </div>
              <table class="meta-table">
                <tr><td class="label">Scholar SR No:</td><td class="val">${record.sr_no}</td></tr>
                <tr><td class="label">Registration No:</td><td class="val font-mono">${record.reg_no || "—"}</td></tr>
                <tr><td class="label">PEN Number:</td><td class="val font-mono">${record.pen_number || "—"}</td></tr>
                <tr><td class="label">Student Name:</td><td class="val" style="text-transform:uppercase;">${record.student_name}</td></tr>
                <tr><td class="label">Father's Name:</td><td class="val" style="text-transform:uppercase;">${record.father_name || "—"}</td></tr>
                <tr><td class="label">Mother's Name:</td><td class="val" style="text-transform:uppercase;">${record.mother_name || "—"}</td></tr>
                <tr><td class="label">Date of Birth:</td><td class="val font-mono">${formatDate(record.dob)}</td></tr>
                <tr><td class="label">Admission Date:</td><td class="val font-mono">${formatDate(record.admission_date)}</td></tr>
                <tr><td class="label">Admitted Class:</td><td class="val">${record.admission_class_name || "—"}</td></tr>
                <tr><td class="label">Register Status:</td><td class="val">${record.status === "tc_generated" ? "CLOSED (TC ISSUED)" : "ACTIVE ENROLLMENT"}</td></tr>
              </table>
            </div>
          </div>

          <div class="cover-footer">
            <div>
              <b>UDISE:</b> ${branch_details?.udise_code || "—"} | <b>Affiliation:</b> ${branch_details?.affiliation_number || "—"}<br/>
              <i>Verified Scholar Register Ledger</i>
            </div>
            <div class="sign-box">
              ${principalSignUrl ? `<img src="${principalSignUrl}" class="sign-img" />` : ""}
              <div class="sign-line">Principal / Registrar Signature</div>
              <small>${branch_details?.branch_name || "RDB Academy"}</small>
            </div>
          </div>
        </div>

        <!-- PAGE 2: FOLIO LEDGER -->
        <div class="page-break"></div>
        <div class="a3-page">
          <div>
            <div class="folio-header">
              <div style="display:flex;align-items:center;gap:12px;">
                ${logoUrl ? `<img src="${logoUrl}" style="max-height:45px;" alt="Logo" />` : ""}
                <div>
                  <span class="folio-title">Scholar Register</span>
                  <div style="font-size:9.5pt;color:#64748B;">Permanent Academic History Ledger • ${branch_details?.branch_name || "RDB Academy"}</div>
                </div>
              </div>
              <div style="text-align:right;">
                <b style="font-size:13pt;color:#17264A;font-family:monospace;">SR: ${record.sr_no}</b>
                <div style="font-size:8.5pt;color:#64748B;">Reg No: ${record.reg_no || "—"}</div>
              </div>
            </div>

            <div class="grid-box">
              <div class="grid-item"><small>Student Name</small><b>${record.student_name}</b></div>
              <div class="grid-item"><small>Father's Name</small><b>${record.father_name || "—"}</b></div>
              <div class="grid-item"><small>Mother's Name</small><b>${record.mother_name || "—"}</b></div>
              <div class="grid-item"><small>Date of Birth</small><b style="font-family:monospace;">${formatDate(record.dob)}</b></div>
              <div class="grid-item"><small>Admission Date</small><b style="font-family:monospace;">${formatDate(record.admission_date)}</b></div>
              <div class="grid-item"><small>Admitted Class</small><b>${record.admission_class_name || "—"}</b></div>
              <div class="grid-item"><small>Category / Gender</small><b>${record.gender || "—"} / ${record.category || "General"}</b></div>
              <div class="grid-item"><small>Status</small><b style="color:${record.status === "tc_generated" ? "#dc2626" : "#16a34a"};">${record.status === "tc_generated" ? "CLOSED (TC ISSUED)" : "ACTIVE"}</b></div>
            </div>

            <h3 style="margin:14px 0 4px;color:#17264A;font-size:11pt;text-transform:uppercase;">1. Previous Educational Institution & Transfer Certificate</h3>
            <table class="table-ledger">
              <tr>
                <td style="width:25%;font-weight:bold;background:#F8FAFC;">Previous Institution:</td>
                <td>${record.previous_school || "First Admission (No Previous School)"}</td>
                <td style="width:20%;font-weight:bold;background:#F8FAFC;">Previous TC No:</td>
                <td style="font-family:monospace;font-weight:bold;">${record.previous_school_tc_no || "—"}</td>
              </tr>
              <tr>
                <td style="font-weight:bold;background:#F8FAFC;">Previous TC Date:</td>
                <td style="font-family:monospace;">${formatDate(record.previous_school_tc_date)}</td>
                <td style="font-weight:bold;background:#F8FAFC;">Conduct & Character:</td>
                <td>${record.character_remarks || "Good"}</td>
              </tr>
            </table>

            <h3 style="margin:14px 0 4px;color:#17264A;font-size:11pt;text-transform:uppercase;">2. Annual Session Progression & Promotion Ledger</h3>
            <table class="table-ledger">
              <thead>
                <tr>
                  <th>From Session → To Session</th>
                  <th>Class Enrolled</th>
                  <th>Annual Result</th>
                  <th>Renewal Date</th>
                  <th>Promoted Class</th>
                  <th>Audited By</th>
                </tr>
              </thead>
              <tbody>
                ${
                  session_promotions.length === 0
                    ? `<tr>
                        <td style="font-family:monospace;font-weight:bold;">Initial Session</td>
                        <td style="font-weight:bold;">${record.admission_class_name}</td>
                        <td style="color:#16a34a;font-weight:bold;">Active Enrollment</td>
                        <td style="font-family:monospace;">${formatDate(record.admission_date)}</td>
                        <td>—</td>
                        <td>${record.created_by || "Registrar"}</td>
                      </tr>`
                    : session_promotions
                        .map((sp) => {
                          const isRenewalPending = !sp.renewal_date || sp.renewal_date === "0000-00-00";
                          return `
                            <tr>
                              <td style="font-family:monospace;font-weight:bold;">${sp.from_session_name} → ${sp.to_session_name || "Current"}</td>
                              <td>${sp.class_name}</td>
                              <td style="color:#16a34a;font-weight:bold;">${sp.result_status || "Promoted"}</td>
                              <td>
                                ${
                                  isRenewalPending
                                    ? `<span>—</span>`
                                    : `<span style="font-family:monospace;">${formatDate(sp.renewal_date)}</span>`
                                }
                              </td>
                              <td>
                                ${
                                  isRenewalPending
                                    ? `<span>—</span>`
                                    : `<b style="color:#17264A;">${sp.promoted_to_class || "—"}</b>`
                                }
                              </td>
                              <td>${sp.audited_by || "Admin"}</td>
                            </tr>
                          `;
                        })
                        .join("")
                }
              </tbody>
            </table>

            <!-- SECTION 3: AUDIT LOGS & CORRECTIONS -->
            ${
              audit_logs.length > 0
                ? `
                <h3 style="margin:14px 0 4px;color:#17264A;font-size:11pt;text-transform:uppercase;">3. Official Audit Trail & Modification History</h3>
                <div style="margin-bottom:14px;">
                  ${audit_logs
                    .map(
                      (log) => `
                    <div class="audit-card">
                      <b>Field Modified:</b> <u>${log.field_name}</u> changed from "<i>${log.old_value || "—"}</i>" to "<b>${log.new_value}</b>"<br/>
                      <b>Reason:</b> ${log.update_reason || "Correction per school records"} • <b>Audited By:</b> ${log.updated_by || "Admin"} on ${formatDate(log.created_at)}
                    </div>
                  `
                    )
                    .join("")}
                </div>
              `
                : ""
            }

            ${
              record.status === "tc_generated"
                ? `
                <div style="border:1.5px solid #dc2626;background:#fef2f2;padding:12px;border-radius:6px;margin-top:14px;">
                  <b style="color:#991b1b;font-size:11pt;text-transform:uppercase;display:block;margin-bottom:6px;">4. School Withdrawal & Transfer Certificate Closure Notice</b>
                  <table style="width:100%;border-collapse:collapse;">
                    <tr>
                      <td style="font-weight:bold;color:#991b1b;width:25%;">Date of School Leaving:</td>
                      <td style="font-family:monospace;font-weight:bold;">${formatDate(record.date_of_leaving)}</td>
                      <td style="font-weight:bold;color:#991b1b;width:25%;">Class Left:</td>
                      <td style="font-weight:bold;">${record.leaving_class_name || "—"}</td>
                    </tr>
                    <tr>
                      <td style="font-weight:bold;color:#991b1b;">TC Issuance Date:</td>
                      <td style="font-family:monospace;font-weight:bold;">${formatDate(record.tc_issue_date)}</td>
                      <td style="font-weight:bold;color:#991b1b;">Reason for Leaving:</td>
                      <td>${record.reason_for_leaving || "Parent Application"}</td>
                    </tr>
                  </table>
                </div>
              `
                : ""
            }
          </div>

          <div class="cover-footer">
            <div>Permanent Institutional Record</div>
            <div class="sign-box">
              ${principalSignUrl ? `<img src="${principalSignUrl}" class="sign-img" />` : ""}
              <div class="sign-line">Principal / Registrar Signature</div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(htmlContent);
    printWin.document.close();

    const pendingImages = Array.from(printWin.document.images)
      .filter((img) => !img.complete)
      .map((img) => new Promise((r) => { img.onload = img.onerror = r; }));

    Promise.race([Promise.all(pendingImages), new Promise((r) => setTimeout(r, 2200))]).then(() => {
      printWin.focus();
      printWin.print();
    });
  };

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans">
      {/* Top Banner & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <BookOpen size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              Official Government Scholar Register (छात्र पंजिका)
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Permanent institutional student dossier • Verified serial numbers & complete historical promotions
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="absolute left-3.5 top-2.5 text-slate-400" size={14} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search SR, Name, Reg No, PEN..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
          >
            <option value="">All Statuses</option>
            <option value="active">Active Enrollment</option>
            <option value="tc_generated">TC Issued (Closed)</option>
          </select>
        </div>
      </div>

      {/* Main Ledger Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[11px] font-bold text-[#17264A]">
                <th className="p-3">SR No.</th>
                <th className="p-3">Reg No</th>
                <th className="p-3">PEN No.</th>
                <th className="p-3">Student Name</th>
                <th className="p-3">Father's Name</th>
                <th className="p-3">Date of Birth</th>
                <th className="p-3">Admission Date</th>
                <th className="p-3">Admitted Class</th>
                <th className="p-3">Previous School / TC</th>
                <th className="p-3">Register Status</th>
                <th className="p-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={11} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Loading verified scholar register ledger...</span>
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-10 text-center text-slate-400">
                    No scholar register records found matching your filters.
                  </td>
                </tr>
              ) : (
                records.map((r) => {
                  const isClosed = r.status === "tc_generated";
                  return (
                    <tr
                      key={r.id}
                      onClick={() => handleOpenFolio(r.id)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="p-3 font-mono font-bold text-[#17264A]">
                        <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                          {r.sr_no}
                        </span>
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-800">
                        {r.reg_no || "—"}
                      </td>
                      <td className="p-3 font-mono text-slate-600">{r.pen_number || "—"}</td>
                      <td className="p-3">
                        <span className="font-bold text-slate-900 block uppercase">{r.student_name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">UID: {r.uid}</span>
                      </td>
                      <td className="p-3 uppercase text-slate-700">{r.father_name || "—"}</td>
                      <td className="p-3 font-mono text-slate-600">{formatDate(r.dob)}</td>
                      <td className="p-3 font-mono text-slate-800 font-semibold">
                        <span className="flex items-center gap-1">
                          <Lock size={10} className="text-slate-400" />
                          {formatDate(r.admission_date)}
                        </span>
                      </td>
                      <td className="p-3 font-semibold text-slate-700">{r.admission_class_name || "—"}</td>
                      <td className="p-3">
                        <span className="truncate max-w-[130px] block text-slate-700">
                          {r.previous_school || "First Admission"}
                        </span>
                        {r.previous_school_tc_no && (
                          <span className="text-[10px] text-slate-400 font-mono block">
                            TC: {r.previous_school_tc_no}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                            isClosed
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {isClosed ? "CLOSED (TC Issued)" : "ACTIVE"}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-bold text-[11px]"
                        >
                          <Eye size={13} /> View Folio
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

      {/* Folio View Modal */}
      {selectedRecordId &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <FileCheck size={16} className="text-[#17264A]" />
                  Scholar Register Folio (छात्र पंजिका अभिलेख)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrintA3Dossier}
                    className="flex items-center gap-1.5 rounded-xl bg-[#17264A] text-white px-3.5 py-1.5 text-xs font-bold shadow hover:bg-slate-800 cursor-pointer"
                  >
                    <Printer size={13} /> Print A3 Register
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRecordId(null);
                      setFullRecord(null);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {loadingDetail || !fullRecord ? (
                <div className="p-16 flex flex-col items-center justify-center text-slate-400">
                  <Loader2 size={32} className="animate-spin text-[#17264A] mb-2" />
                  <span className="text-xs font-semibold">Loading verified legal register...</span>
                </div>
              ) : (
                <div className="p-5 overflow-y-auto space-y-4 text-xs">
                  {/* Parchment Ledger Card with Logo Header */}
                  <div className="border border-[#17264A] rounded-xl p-4 bg-white relative shadow-sm">
                    <div className="text-center border-b border-slate-200 pb-3 mb-3">
                      {fullRecord.branch_details?.school_logo ? (
                        <img
                          src={`${API_BASE_URL}/${fullRecord.branch_details.school_logo}`}
                          alt="School Logo"
                          className="h-16 w-16 mx-auto object-contain mb-2"
                        />
                      ) : null}
                      <h1 className="text-base font-bold font-serif uppercase tracking-wide text-[#17264A]">
                        {fullRecord.branch_details?.branch_name || "R.D.B. ACADEMY"}
                      </h1>
                      <p className="text-[10.5px] text-slate-500 uppercase font-semibold">
                        Permanent Institutional Scholar Register Record (छात्र पंजिका)
                      </p>
                    </div>

                    {/* Metadata Header Banner */}
                    <div className="grid grid-cols-4 gap-2 bg-[#F1F3F9] p-2.5 rounded-lg border border-slate-200 mb-4 font-mono text-[11px]">
                      <div>
                        <span className="text-[9px] text-slate-500 block">SCHOLAR SR NO</span>
                        <b className="text-[#17264A] text-sm">{fullRecord.record.sr_no}</b>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-500 block">REGISTRATION NO</span>
                        <b className="text-slate-800">{fullRecord.record.reg_no || "—"}</b>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-500 block">ADMISSION DATE</span>
                        <b className="text-slate-900">{formatDate(fullRecord.record.admission_date)}</b>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-500 block">REGISTER STATUS</span>
                        <b className={fullRecord.record.status === "tc_generated" ? "text-rose-600" : "text-emerald-700"}>
                          {fullRecord.record.status === "tc_generated" ? "CLOSED (TC ISSUED)" : "ACTIVE ENROLLMENT"}
                        </b>
                      </div>
                    </div>

                    {/* Tab Navigation */}
                    <div className="flex border-b border-slate-200 mb-3 text-xs font-bold gap-4">
                      <button
                        type="button"
                        onClick={() => setActiveTab("overview")}
                        className={`pb-2 transition-colors cursor-pointer ${
                          activeTab === "overview"
                            ? "border-b-2 border-[#17264A] text-[#17264A]"
                            : "text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        Student Bio & Identity
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("promotions")}
                        className={`pb-2 transition-colors cursor-pointer ${
                          activeTab === "promotions"
                            ? "border-b-2 border-[#17264A] text-[#17264A]"
                            : "text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        Session Promotions ({fullRecord.session_promotions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("documents")}
                        className={`pb-2 transition-colors cursor-pointer ${
                          activeTab === "documents"
                            ? "border-b-2 border-[#17264A] text-[#17264A]"
                            : "text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        Document Wallet ({documentWalletCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("generated")}
                        className={`pb-2 transition-colors cursor-pointer ${
                          activeTab === "generated"
                            ? "border-b-2 border-[#17264A] text-[#17264A]"
                            : "text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        Generated Documents ({generatedDocsCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("affidavits")}
                        className={`pb-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                          activeTab === "affidavits"
                            ? "border-b-2 border-[#17264A] text-[#17264A]"
                            : "text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        <History size={13} />
                        <span>Audit Trail & Logs ({fullRecord.audit_logs.length})</span>
                      </button>
                    </div>

                    {/* Tab 1: Student Identity & Bio */}
                    {activeTab === "overview" && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-3 border-b border-slate-100 pb-3">
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Student Name</span>
                            <b className="text-xs text-slate-900 uppercase">{fullRecord.record.student_name}</b>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Father's Name</span>
                            <span className="text-xs text-slate-800 uppercase font-semibold">
                              {fullRecord.record.father_name || "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Mother's Name</span>
                            <span className="text-xs text-slate-800 uppercase font-semibold">
                              {fullRecord.record.mother_name || "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Date of Birth</span>
                            <span className="text-xs font-mono font-semibold">{formatDate(fullRecord.record.dob)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Gender / Category</span>
                            <span className="text-xs uppercase">
                              {fullRecord.record.gender} • {fullRecord.record.category || "General"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Admitted Class</span>
                            <span className="text-xs font-bold text-indigo-900">
                              {fullRecord.record.admission_class_name || "—"}
                            </span>
                          </div>
                        </div>

                        {/* Previous Institution */}
                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-3 gap-2">
                          <div>
                            <span className="text-[9.5px] text-slate-400 uppercase block">Previous School</span>
                            <b className="text-slate-800">{fullRecord.record.previous_school || "First Admission (No Previous School)"}</b>
                          </div>
                          <div>
                            <span className="text-[9.5px] text-slate-400 uppercase block">Previous School TC No</span>
                            <span className="font-mono font-bold">{fullRecord.record.previous_school_tc_no || "—"}</span>
                          </div>
                          <div>
                            <span className="text-[9.5px] text-slate-400 uppercase block">Previous TC Date</span>
                            <span className="font-mono">{formatDate(fullRecord.record.previous_school_tc_date)}</span>
                          </div>
                        </div>

                        {/* TC Issued Closed Notice if Applicable */}
                        {fullRecord.record.status === "tc_generated" && (
                          <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-900">
                            <b className="block text-rose-800 mb-1">Scholar Register Closed / TC Issued</b>
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <span className="text-[10px] text-rose-600 block">Date of Leaving:</span>
                                <b>{formatDate(fullRecord.record.date_of_leaving)}</b>
                              </div>
                              <div>
                                <span className="text-[10px] text-rose-600 block">Class Leaving:</span>
                                <b>{fullRecord.record.leaving_class_name || "—"}</b>
                              </div>
                              <div>
                                <span className="text-[10px] text-rose-600 block">TC Issue Date:</span>
                                <b>{formatDate(fullRecord.record.tc_issue_date)}</b>
                              </div>
                            </div>
                            <p className="mt-1 text-[10px]">
                              <b>Reason for Leaving:</b> {fullRecord.record.reason_for_leaving || "Parent Application"}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tab 2: Promotions & Progression */}
                    {activeTab === "promotions" && (
                      <div>
                        <table className="w-full border-collapse text-left text-[11px] border border-slate-200">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700">
                              <th className="p-2 border-b">From Session → To Session</th>
                              <th className="p-2 border-b">Class Enrolled</th>
                              <th className="p-2 border-b">Result Status</th>
                              <th className="p-2 border-b">Renewal Date</th>
                              <th className="p-2 border-b">Promoted Class</th>
                              <th className="p-2 border-b">Audited By</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {fullRecord.session_promotions.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="p-4 text-center text-slate-400">
                                  No session promotions recorded yet.
                                </td>
                              </tr>
                            ) : (
                              fullRecord.session_promotions.map((sp) => {
                                const isRenewalPending = !sp.renewal_date || sp.renewal_date === "0000-00-00";
                                return (
                                  <tr key={sp.id}>
                                    <td className="p-2 font-mono font-bold">
                                      {sp.from_session_name} → {sp.to_session_name || "Current"}
                                    </td>
                                    <td className="p-2">{sp.class_name}</td>
                                    <td className="p-2 font-bold text-emerald-700">{sp.result_status || "Promoted"}</td>
                                    <td className="p-2 font-mono">
                                      {isRenewalPending ? (
                                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                                          Pending
                                        </span>
                                      ) : (
                                        formatDate(sp.renewal_date)
                                      )}
                                    </td>
                                    <td className="p-2">
                                      {isRenewalPending ? (
                                        <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                                          Renewal Pending
                                        </span>
                                      ) : (
                                        <b className="text-indigo-900 font-bold">{sp.promoted_to_class || "—"}</b>
                                      )}
                                    </td>
                                    <td className="p-2 text-slate-500">{sp.audited_by || "Admin"}</td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Tab 3: Document Wallet */}
                    {activeTab === "documents" && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                        {WALLET_DOC_FIELDS.map(({ key, label }) => {
                          const docUrl = fullRecord.document_wallet?.[key];
                          if (!docUrl) return null;
                          const fullUrl = `${API_BASE_URL}/${docUrl}`;
                          return (
                            <div
                              key={key}
                              className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-indigo-400"
                            >
                              <span className="truncate font-semibold">{label}</span>
                              <div className="flex items-center gap-2 shrink-0">
                                <a
                                  href={fullUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Open Document"
                                  className="text-indigo-600 hover:text-indigo-800"
                                >
                                  <ExternalLink size={13} />
                                </a>
                                {!isPdfFile(docUrl) && (
                                  <button
                                    type="button"
                                    onClick={() => handlePrintDocument(fullUrl, label)}
                                    title="Print Document"
                                    className="text-slate-500 hover:text-[#17264A] cursor-pointer"
                                  >
                                    <Printer size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        {documentWalletCount === 0 && (
                          <div className="col-span-3 text-center text-slate-400 py-6">
                            No verified documents uploaded to digital wallet.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tab 4: Generated Documents (Transfer Certificate / Character Certificate) */}
                    {activeTab === "generated" && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                        {fullRecord.record.tc_token && (
                          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-indigo-400">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText size={13} className="text-slate-400 shrink-0" />
                              <div className="min-w-0">
                                <span className="truncate font-semibold block">Transfer Certificate</span>
                                {fullRecord.record.tc_issue_date &&
                                  fullRecord.record.tc_issue_date !== "0000-00-00" && (
                                    <span className="text-[9.5px] text-slate-400 font-mono">
                                      Issued: {formatDate(fullRecord.record.tc_issue_date)}
                                    </span>
                                  )}
                              </div>
                            </div>
                            <a
                              href={`${MESSAGE_SERVICE_BASE_URL}/tc/${fullRecord.record.tc_token}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Open Transfer Certificate"
                              className="text-indigo-600 hover:text-indigo-800 shrink-0"
                            >
                              <ExternalLink size={13} />
                            </a>
                          </div>
                        )}

                        {fullRecord.record.latest_cc_token && (
                          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-indigo-400">
                            <div className="flex items-center gap-2 min-w-0">
                              <ShieldCheck size={13} className="text-slate-400 shrink-0" />
                              <span className="truncate font-semibold">Character Certificate</span>
                            </div>
                            <a
                              href={`${MESSAGE_SERVICE_BASE_URL}/character-certificate/${fullRecord.record.latest_cc_token}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Open Character Certificate"
                              className="text-indigo-600 hover:text-indigo-800 shrink-0"
                            >
                              <ExternalLink size={13} />
                            </a>
                          </div>
                        )}

                        {generatedDocsCount === 0 && (
                          <div className="col-span-3 text-center text-slate-400 py-6">
                            No generated documents (Transfer Certificate / Character Certificate) found for this scholar.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tab 5: Audit Logs & Affidavits */}
                    {activeTab === "affidavits" && (
                      <div className="space-y-2">
                        {fullRecord.audit_logs.length === 0 ? (
                          <div className="text-center text-slate-400 py-6">
                            No identification corrections or legal affidavits logged.
                          </div>
                        ) : (
                          fullRecord.audit_logs.map((log) => (
                            <div
                              key={log.id}
                              className="bg-amber-50/60 border border-amber-200 p-3 rounded-xl text-[11px] space-y-1"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-900">
                                  Field: <span className="text-[#17264A] uppercase">{log.field_name}</span>
                                </span>
                                <span className="font-mono text-[10px] text-slate-500">
                                  {formatDate(log.created_at)}
                                </span>
                              </div>
                              <div className="text-slate-700">
                                Changed from <span className="line-through text-slate-400">"{log.old_value || "—"}"</span> to{" "}
                                <b className="text-emerald-700">"{log.new_value}"</b>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-amber-200/50 text-[10px] text-slate-500">
                                <span>Reason: {log.update_reason || "Correction per school records"}</span>
                                <span>Audited By: <b>{log.updated_by || "Admin"}</b></span>
                              </div>
                              {log.affidavit_doc_url && (
                                <div className="pt-1 flex items-center gap-3">
                                  <a
                                    href={`${API_BASE_URL}/${log.affidavit_doc_url}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:underline"
                                  >
                                    <ExternalLink size={11} /> View Court Affidavit Document
                                  </a>
                                  {!isPdfFile(log.affidavit_doc_url) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handlePrintDocument(
                                          `${API_BASE_URL}/${log.affidavit_doc_url}`,
                                          `Affidavit - ${log.field_name}`
                                        )
                                      }
                                      className="inline-flex items-center gap-1 font-bold text-slate-600 hover:text-[#17264A] cursor-pointer"
                                    >
                                      <Printer size={11} /> Print Affidavit
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}