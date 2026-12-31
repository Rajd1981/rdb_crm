import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  FileSpreadsheet,
  Search,
  Plus,
  Printer,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
  X,
  QrCode,
  ShieldCheck,
  Receipt,
  Wallet
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(dStr) {
  if (!dStr || dStr === "0000-00-00") return "—";
  const d = new Date(dStr);
  if (isNaN(d.getTime())) return dStr;
  return `${String(d.getDate()).padStart(2, "0")}-${MONTH_ABBR[d.getMonth()]}-${d.getFullYear()}`;
}

export default function FeeCertificate({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [showIssueModal, setShowIssueModal] = useState(false);
  const [studentSearchTerm, setStudentSearchTerm] = useState("");
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [candidateList, setCandidateList] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);

  const [issueForm, setIssueForm] = useState({
    issue_date: new Date().toISOString().split("T")[0],
    financial_year: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
    tuition_fee_paid: 0.0,
    other_fee_paid: 0.0,
    total_fee_paid: 0.0,
    receipt_numbers: "",
    purpose: "For Income Tax Exemption / Employer Tuition Fee Reimbursement"
  });
  const [submitting, setSubmitting] = useState(false);

  const loadCertificates = async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/fee_certificate.php?action=list&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const d = await res.json();
      if (d.status === "success") {
        setCertificates(d.data || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load fee certificates." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, [branchId, sessionId]);

  useEffect(() => {
    if (!studentSearchTerm.trim()) {
      setCandidateList([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingStudents(true);
      try {
        const res = await fetch(
          `${API_BASE_URL}/fee_certificate.php?action=search_students&term=${encodeURIComponent(
            studentSearchTerm
          )}&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": String(sessionId) } }
        );
        const d = await res.json();
        if (d.status === "success") {
          setCandidateList(d.data || []);
        }
      } catch {
      } finally {
        setSearchingStudents(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [studentSearchTerm, branchId, sessionId]);

  const handleSelectCandidate = (item) => {
    setSelectedCandidate(item);
    setCandidateList([]);
    setIssueForm((prev) => ({
      ...prev,
      tuition_fee_paid: item.tuition_fee_paid || 0.0,
      other_fee_paid: item.other_fee_paid || 0.0,
      total_fee_paid: item.total_fee_paid || 0.0,
      receipt_numbers: item.receipt_numbers || ""
    }));
  };

  const handleIssueSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCandidate) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/fee_certificate.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          student_id: selectedCandidate.student_id,
          scholar_id: selectedCandidate.scholar_id,
          class_id: selectedCandidate.class_id,
          issue_date: issueForm.issue_date,
          financial_year: issueForm.financial_year,
          tuition_fee_paid: issueForm.tuition_fee_paid,
          other_fee_paid: issueForm.other_fee_paid,
          total_fee_paid: issueForm.total_fee_paid,
          receipt_numbers: issueForm.receipt_numbers,
          purpose: issueForm.purpose,
          issued_by: authUser.name || "Principal"
        })
      });

      const d = await res.json();
      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
        setShowIssueModal(false);
        setSelectedCandidate(null);
        setStudentSearchTerm("");
        loadCertificates();
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to issue Fee Certificate." });
    } finally {
      setSubmitting(false);
    }
  };

  // Dedicated A4 Landscape Print Engine
  const handlePrintCertificate = async (certId) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/fee_certificate.php?action=get_cert_dossier&cert_id=${certId}&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status !== "success") {
        alert(data.message || "Failed to load certificate dossier.");
        return;
      }

      const { certificate, student, scholar, branch_details, class_name, amount_words, verification_url } = data;

      const printWin = window.open("", "_blank", "width=1150,height=800");
      if (!printWin) {
        alert("Please enable pop-ups in your browser to print the Certificate.");
        return;
      }

      const logoUrl = branch_details?.school_logo ? `${API_BASE_URL}/${branch_details.school_logo}` : "";
      const principalSignUrl = branch_details?.principal_sign ? `${API_BASE_URL}/${branch_details.principal_sign}` : "";
      const qrCodeUrl = `https://quickchart.io/qr?text=${encodeURIComponent(verification_url)}&size=110&margin=1`;

      const genderTitle = (student.gender || "").toLowerCase() === "female" ? "daughter of" : "son of";
      const possPronoun = (student.gender || "").toLowerCase() === "female" ? "Her" : "His";

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8" />
          <title>Fee_Paid_Certificate_${certificate.certificate_no}_${student.name}</title>
          <style>
            @page {
              size: A4 landscape; /* 297mm x 210mm */
              margin: 8mm 10mm;
            }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            body {
              margin: 0;
              padding: 0;
              font-family: 'Georgia', 'Times New Roman', serif;
              color: #1A202C;
              background: #fff;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .cert-outer-frame {
              width: 279mm;
              height: 194mm;
              border: 3.5px solid #17264A;
              padding: 5px;
              position: relative;
              background: #fff;
            }
            .cert-inner-frame {
              width: 100%;
              height: 100%;
              border: 1.5px solid #C5A059;
              padding: 9mm 14mm 7mm;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              position: relative;
              background: #FAFAF8;
            }
            .corner-accent {
              position: absolute;
              width: 28px;
              height: 28px;
              border-color: #17264A;
              border-style: solid;
            }
            .top-left { top: 3px; left: 3px; border-width: 3px 0 0 3px; }
            .top-right { top: 3px; right: 3px; border-width: 3px 3px 0 0; }
            .bottom-left { bottom: 3px; left: 3px; border-width: 0 0 3px 3px; }
            .bottom-right { bottom: 3px; right: 3px; border-width: 0 3px 3px 0; }

            .header-strip {
              text-align: center;
              border-bottom: 1.5px solid #C5A059;
              padding-bottom: 6px;
            }
            .school-logo {
              max-height: 54px;
              max-width: 110px;
              object-fit: contain;
              display: block;
              margin: 0 auto 2px;
            }
            .school-name {
              font-family: Georgia, serif;
              font-size: 21pt;
              font-weight: bold;
              text-transform: uppercase;
              color: #17264A;
              letter-spacing: 1px;
              margin: 0;
              line-height: 1.1;
            }
            .school-sub {
              font-family: Arial, sans-serif;
              font-size: 8pt;
              margin: 2px 0 0;
              color: #4A5568;
            }
            .cert-title-badge {
              display: inline-block;
              font-family: Georgia, serif;
              font-size: 14pt;
              font-weight: bold;
              color: #17264A;
              text-transform: uppercase;
              letter-spacing: 2px;
              border-bottom: 2px solid #C5A059;
              padding: 2px 24px;
              margin-top: 4px;
            }
            .meta-strip {
              display: flex;
              justify-content: space-between;
              font-family: Arial, sans-serif;
              font-size: 8.5pt;
              font-weight: bold;
              color: #4A5568;
              margin-top: 6px;
            }
            .cert-body {
              font-size: 11pt;
              line-height: 1.8;
              text-align: justify;
              margin: 8px 0;
              color: #2D3748;
            }
            .student-field {
              font-weight: bold;
              color: #17264A;
              text-transform: uppercase;
              border-bottom: 1px dotted #17264A;
              padding: 0 4px;
            }
            .fee-table {
              width: 100%;
              border-collapse: collapse;
              margin: 6px 0;
              font-family: Arial, sans-serif;
              font-size: 9pt;
            }
            .fee-table th {
              background: #17264A;
              color: #fff;
              padding: 5px 8px;
              border: 1px solid #17264A;
              text-align: left;
            }
            .fee-table td {
              padding: 4px 8px;
              border: 1px solid #CBD5E1;
            }
            .footer-strip {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              border-top: 1px dashed #CBD5E1;
              padding-top: 6px;
            }
            .qr-box {
              text-align: center;
              width: 100px;
            }
            .qr-box img {
              width: 70px;
              height: 70px;
              display: block;
              margin: 0 auto 2px;
              border: 1px solid #CBD5E1;
              padding: 2px;
              background: #fff;
            }
            .qr-tag {
              font-family: Arial, sans-serif;
              font-size: 6.5pt;
              color: #718096;
            }
            .sign-box {
              text-align: center;
              width: 160px;
            }
            .sign-box img {
              max-height: 38px;
              display: block;
              margin: 0 auto 2px;
            }
            .sign-line {
              border-top: 1.5px solid #17264A;
              padding-top: 2px;
              font-family: Arial, sans-serif;
              font-weight: bold;
              font-size: 8pt;
              color: #17264A;
            }
          </style>
        </head>
        <body>
          <div class="cert-outer-frame">
            <div class="cert-inner-frame">
              <div class="corner-accent top-left"></div>
              <div class="corner-accent top-right"></div>
              <div class="corner-accent bottom-left"></div>
              <div class="corner-accent bottom-right"></div>

              <div>
                <div class="header-strip">
                  ${logoUrl ? `<img src="${logoUrl}" class="school-logo" alt="School Logo" />` : ""}
                  <h1 class="school-name">${branch_details?.branch_name || "R.D.B. ACADEMY"}</h1>
                  <p class="school-sub">${branch_details?.branch_slogan || "Affiliated to Central / State Educational Boards"}</p>
                  <p class="school-sub" style="font-family:monospace; font-size:7.5pt;">
                    UDISE: <b>${branch_details?.udise_code || "—"}</b> | AFFILIATION NO: <b>${branch_details?.affiliation_number || "—"}</b>
                  </p>
                  <div class="cert-title-badge">Tuition Fee Paid Certificate</div>
                </div>

                <div class="meta-strip">
                  <span>Certificate No: <b style="font-family:monospace; color:#17264A;">${certificate.certificate_no}</b></span>
                  <span>Financial Year: <b style="color:#17264A;">${certificate.financial_year}</b></span>
                  <span>Date of Issue: <b>${formatDate(certificate.issue_date)}</b></span>
                </div>

                <div class="cert-body">
                  This is to certify that <span class="student-field">${student.name}</span>, 
                  ${genderTitle} <span class="student-field">${student.father_name || "—"}</span> 
                  and <span class="student-field">${student.mother_name || "—"}</span>, 
                  bearing Registration No. <span class="student-field" style="font-family:monospace;">${student.reg_no || "—"}</span> 
                  ${scholar?.sr_no ? `(Scholar SR: <span class="student-field" style="font-family:monospace;">${scholar.sr_no}</span>)` : ""}, 
                  is a bona fide student of this institution studying in 
                  <span class="student-field">${class_name}</span>.
                  <br/>
                  The details of school fee paid on ${possPronoun.toLowerCase()} behalf during the academic session / financial year 
                  <b>${certificate.financial_year}</b> are as follows:
                </div>

                <table class="fee-table">
                  <thead>
                    <tr>
                      <th style="width: 50%;">Fee Particulars</th>
                      <th style="width: 25%; text-align: right;">Receipt Reference(s)</th>
                      <th style="width: 25%; text-align: right;">Amount Paid (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><b>Tuition Fee (Eligible for Tax Rebate under Sec 80C)</b></td>
                      <td style="text-align: right; font-family: monospace;">${certificate.receipt_numbers || "Verified Receipts"}</td>
                      <td style="text-align: right; font-family: monospace; font-weight: bold;">${Number(certificate.tuition_fee_paid).toFixed(2)}</td>
                    </tr>
                    ${
                      Number(certificate.other_fee_paid) > 0
                        ? `<tr>
                            <td>Other Charges (Transport / Annual / Exam / Misc)</td>
                            <td style="text-align: right; font-family: monospace;">Institutional Ledger</td>
                            <td style="text-align: right; font-family: monospace;">${Number(certificate.other_fee_paid).toFixed(2)}</td>
                          </tr>`
                        : ""
                    }
                    <tr style="background: #F1F3F9; font-weight: bold;">
                      <td>Total Fee Paid</td>
                      <td style="text-align: right;">—</td>
                      <td style="text-align: right; font-family: monospace; font-size: 10.5pt; color: #17264A;">₹${Number(certificate.total_fee_paid).toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>

                <div style="font-size: 9.5pt; color: #2D3748; margin-top: 3px;">
                  (In Words: <b style="color: #17264A;">${amount_words}</b>)
                  <br/>
                  <small style="color: #718096;">* Issued upon request for <i>${certificate.purpose || "Income Tax / Reimbursement"}</i>.</small>
                </div>
              </div>

              <!-- Footer with QR & Dual Signatures -->
              <div class="footer-strip">
                <div class="qr-box">
                  <img src="${qrCodeUrl}" alt="Verification QR" />
                  <span class="qr-tag">Scan to Verify</span>
                </div>

                <div class="sign-box">
                  <div class="sign-line">Accounts Officer / Cashier</div>
                  <small style="font-size:7pt; color:#718096;">Fee Accounts Verified</small>
                </div>

                <div class="sign-box">
                  ${principalSignUrl ? `<img src="${principalSignUrl}" alt="Signature" />` : ""}
                  <div class="sign-line">Principal (With Seal)</div>
                  <small style="font-size:7pt; color:#718096;">${branch_details?.branch_name || "RDB Academy"}</small>
                </div>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();

      setTimeout(() => {
        printWin.focus();
        printWin.print();
      }, 900);
    } catch {
      alert("Error printing Fee Certificate.");
    }
  };

  const filteredCerts = certificates.filter(
    (c) =>
      c.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      c.certificate_no?.toLowerCase().includes(search.toLowerCase()) ||
      c.reg_no?.toLowerCase().includes(search.toLowerCase()) ||
      c.sr_no?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs">
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 ${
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

      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <FileSpreadsheet size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Fee Certificate Desk — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Enrolled Class from Session Student Records • Automatic Fee Ledger Breakdown & Sec 80C Reimbursement Print
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative w-64">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Student, Reg No, Cert No..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowIssueModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#17264A] text-white px-4 py-2 font-bold shadow hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Generate Fee Certificate</span>
          </button>
        </div>
      </div>

      {/* Certificates Register Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[11px] font-bold text-[#17264A]">
                <th className="p-3">Cert No</th>
                <th className="p-3">Student Name</th>
                <th className="p-3">Father's Name</th>
                <th className="p-3">Class</th>
                <th className="p-3">Reg No</th>
                <th className="p-3">Financial Year</th>
                <th className="p-3">Tuition Fee</th>
                <th className="p-3">Total Paid</th>
                <th className="p-3">Issue Date</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={10} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Loading fee certificate register...</span>
                  </td>
                </tr>
              ) : filteredCerts.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-10 text-center text-slate-400">
                    No fee certificates issued in this session.
                  </td>
                </tr>
              ) : (
                filteredCerts.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-[#17264A]">{row.certificate_no}</td>
                    <td className="p-3 font-bold text-slate-900 uppercase">{row.student_name}</td>
                    <td className="p-3 uppercase text-slate-600">{row.father_name}</td>
                    <td className="p-3 font-semibold text-slate-800">{row.class_name}</td>
                    <td className="p-3 font-mono font-bold text-slate-700">{row.reg_no}</td>
                    <td className="p-3 font-mono text-indigo-700 font-semibold">{row.financial_year}</td>
                    <td className="p-3 font-mono font-semibold text-slate-700">₹{Number(row.tuition_fee_paid).toFixed(2)}</td>
                    <td className="p-3 font-mono font-bold text-emerald-700">₹{Number(row.total_fee_paid).toFixed(2)}</td>
                    <td className="p-3 font-mono text-slate-600">{formatDate(row.issue_date)}</td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handlePrintCertificate(row.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#17264A] hover:bg-slate-800 text-white px-3 py-1.5 text-xs font-bold shadow-sm transition-colors cursor-pointer"
                      >
                        <Printer size={12} />
                        <span>Print </span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Issue Fee Certificate */}
      {showIssueModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <FileSpreadsheet size={16} className="text-[#17264A]" />
                  Generate Tuition Fee Certificate (Tax Exemption / 80C)
                </span>
                <button
                  type="button"
                  onClick={() => setShowIssueModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleIssueSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* 1. Student Search */}
                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                    Search Student in Active Session (Registration No / Name) *
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input
                      type="text"
                      value={studentSearchTerm}
                      onChange={(e) => setStudentSearchTerm(e.target.value)}
                      placeholder="Type registration number or name..."
                      className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
                    />
                    {searchingStudents && (
                      <Loader2 size={13} className="absolute right-3 top-2.5 animate-spin text-slate-400" />
                    )}
                  </div>

                  {candidateList.length > 0 && !selectedCandidate && (
                    <div className="mt-1 border border-slate-200 rounded-xl bg-slate-50 divide-y divide-slate-100 max-h-44 overflow-y-auto">
                      {candidateList.map((cand) => (
                        <div
                          key={cand.student_id}
                          onClick={() => handleSelectCandidate(cand)}
                          className="p-2.5 flex items-center justify-between hover:bg-indigo-50/60 cursor-pointer transition-colors"
                        >
                          <div>
                            <b className="text-slate-900 block uppercase">{cand.name}</b>
                            <span className="text-[10px] text-slate-500 font-mono">
                              Reg: {cand.reg_no} • Class: {cand.class_name} • Paid: ₹{cand.total_fee_paid.toFixed(2)}
                            </span>
                          </div>
                          <span className="text-[10px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                            Select
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Candidate Bio & Ledger Snapshot */}
                {selectedCandidate && (
                  <div className="p-3.5 bg-indigo-50/60 border border-indigo-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between border-b border-indigo-100 pb-1.5">
                      <b className="text-indigo-950 uppercase">{selectedCandidate.name}</b>
                      <span className="font-mono text-indigo-700 font-bold">
                        Enrolled: {selectedCandidate.class_name}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                      <div>
                        <span className="text-slate-500 block">Father:</span>
                        <b>{selectedCandidate.father_name || "—"}</b>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Registration No:</span>
                        <b className="font-mono">{selectedCandidate.reg_no}</b>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Total Ledger Paid:</span>
                        <b className="font-mono text-emerald-800 font-bold">₹{selectedCandidate.total_fee_paid.toFixed(2)}</b>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. Certificate Fields */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Issue Date *</label>
                    <input
                      type="date"
                      required
                      value={issueForm.issue_date}
                      onChange={(e) => setIssueForm({ ...issueForm, issue_date: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Financial Year *</label>
                    <input
                      type="text"
                      required
                      value={issueForm.financial_year}
                      onChange={(e) => setIssueForm({ ...issueForm, financial_year: e.target.value })}
                      placeholder="e.g. 2026-2027"
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Tuition Fee Paid (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={issueForm.tuition_fee_paid}
                      onChange={(e) => {
                        const t = parseFloat(e.target.value) || 0;
                        setIssueForm({
                          ...issueForm,
                          tuition_fee_paid: t,
                          total_fee_paid: t + parseFloat(issueForm.other_fee_paid || 0)
                        });
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Other Fee Paid (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={issueForm.other_fee_paid}
                      onChange={(e) => {
                        const o = parseFloat(e.target.value) || 0;
                        setIssueForm({
                          ...issueForm,
                          other_fee_paid: o,
                          total_fee_paid: parseFloat(issueForm.tuition_fee_paid || 0) + o
                        });
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Receipt Reference Numbers</label>
                  <input
                    type="text"
                    value={issueForm.receipt_numbers}
                    onChange={(e) => setIssueForm({ ...issueForm, receipt_numbers: e.target.value })}
                    placeholder="e.g. REC-2026-0001, REC-2026-0012"
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Purpose of Certificate *</label>
                  <input
                    type="text"
                    required
                    value={issueForm.purpose}
                    onChange={(e) => setIssueForm({ ...issueForm, purpose: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 outline-none"
                  />
                </div>

                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-[10.5px] text-amber-900 flex items-start gap-2">
                  <QrCode size={16} className="text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Issuing automatically encodes an institutional QR verification token linking to
                    <b> message.rdbacademyedu.in/fee-certificate/[token]</b>.
                  </span>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowIssueModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !selectedCandidate}
                    className="flex items-center gap-1.5 rounded-xl bg-[#17264A] text-white px-6 py-2 font-bold shadow hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <Loader2 size={13} className="animate-spin" />}
                    <span>Issue Certificate</span>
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