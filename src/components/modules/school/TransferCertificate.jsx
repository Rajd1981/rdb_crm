import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  FileText,
  Search,
  Plus,
  Printer,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
  X,
  CreditCard,
  Lock,
  Check,
  AlertTriangle,
  Wallet,
  Coins,
  QrCode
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

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function TransferCertificate({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Apply Modal States
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [studentSearchTerm, setStudentSearchTerm] = useState("");
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [eligibleList, setEligibleList] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);

  // Fee Clearing State
  const [clearingDue, setClearingDue] = useState(false);
  const [duePayMode, setDuePayMode] = useState("Cash");
  const [dueTxnRef, setDueTxnRef] = useState("");

  const [applyForm, setApplyForm] = useState({
    reason_for_leaving: "Parent Request / Relocation",
    apply_date: new Date().toISOString().split("T")[0],
    tc_charge: 200.0,
    prep_duration_days: 3,
    payment_mode: "Cash",
    transaction_ref: ""
  });
  const [submitting, setSubmitting] = useState(false);

  // Issue TC Confirmation Modal States
  const [issueTarget, setIssueTarget] = useState(null);
  const [issueForm, setIssueForm] = useState({
    issue_date: new Date().toISOString().split("T")[0],
    remark: "Passed and Promoted"
  });
  const [issuing, setIssuing] = useState(false);

  // Load Applications Scoped to Current Academic Session
  const loadApplications = async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/transfer_certificate.php?action=list_applications&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const d = await res.json();
      if (d.status === "success") {
        setApplications(d.data || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load TC applications." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, [branchId, sessionId]);

  const searchCandidates = async (term) => {
    if (!term.trim()) {
      setEligibleList([]);
      return;
    }
    setSearchingStudents(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/transfer_certificate.php?action=check_student_eligibility&term=${encodeURIComponent(
          term
        )}&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const d = await res.json();
      if (d.status === "success") {
        setEligibleList(d.data || []);
      }
    } catch {
    } finally {
      setSearchingStudents(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => searchCandidates(studentSearchTerm), 300);
    return () => clearTimeout(timer);
  }, [studentSearchTerm, branchId, sessionId]);

  const handleSelectCandidate = (item) => {
    if (!item.eligible) {
      alert(`Cannot apply: ${item.reason}`);
      return;
    }
    setSelectedCandidate(item);
    setApplyForm((prev) => ({
      ...prev,
      tc_charge: Number(item.tc_charge) || 200.0,
      prep_duration_days: Number(item.prep_duration_days) || 3
    }));
  };

  // Submit Due Payment into fee_payments
  const submitDueClearanceRecord = async (payMode, refNo) => {
    try {
      const res = await fetch(`${API_BASE_URL}/transfer_certificate.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "clear_student_due",
          branch_id: branchId,
          session_id: sessionId,
          student_id: selectedCandidate.student.id,
          due_amount_paid: selectedCandidate.outstanding_due,
          payment_mode: payMode,
          transaction_ref: refNo,
          created_by: authUser.name || "Admin"
        })
      });

      const d = await res.json();
      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
        setSelectedCandidate((prev) => ({
          ...prev,
          outstanding_due: 0.0,
          has_fee_due: false
        }));
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to record due payment." });
    }
  };

  // Handle Due Clearance (Cash, UPI, or Razorpay)
  const handleClearDue = async () => {
    if (!selectedCandidate || selectedCandidate.outstanding_due <= 0) return;

    if (duePayMode === "Razorpay") {
      setClearingDue(true);
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        alert("Razorpay SDK failed to load. Check your internet connection.");
        setClearingDue(false);
        return;
      }

      try {
        const orderRes = await fetch(`${API_BASE_URL}/transfer_certificate.php`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Session-Id": String(sessionId)
          },
          body: JSON.stringify({
            action: "create_razorpay_order",
            branch_id: branchId,
            session_id: sessionId,
            amount: selectedCandidate.outstanding_due,
            student_uid: selectedCandidate.student.uid || "STU",
            order_type: "DUE"
          })
        });
        const orderData = await orderRes.json();

        if (orderData.status !== "success") {
          alert(orderData.message || "Failed to create Razorpay Order.");
          setClearingDue(false);
          return;
        }

        const options = {
          key: orderData.key_id,
          amount: orderData.amount,
          currency: "INR",
          name: "R.D.B. Academy",
          description: `Clearance of Due Fees - ${selectedCandidate.student.name}`,
          order_id: orderData.order_id,
          handler: async function (response) {
            await submitDueClearanceRecord("Razorpay", response.razorpay_payment_id);
            setClearingDue(false);
          },
          prefill: {
            name: selectedCandidate.student.name,
            contact: selectedCandidate.student.primary_contact || ""
          },
          theme: { color: "#17264A" },
          modal: {
            ondismiss: function () {
              setClearingDue(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      } catch (err) {
        alert("Error launching Razorpay gateway.");
        setClearingDue(false);
      }
      return;
    }

    setClearingDue(true);
    await submitDueClearanceRecord(duePayMode, dueTxnRef);
    setClearingDue(false);
  };

  // Submit TC Application Record
  const handleApplySubmit = async (e) => {
    e.preventDefault();
    if (!selectedCandidate) return;

    if (selectedCandidate.has_fee_due) {
      alert("Fee dues must be cleared first before applying for a Transfer Certificate.");
      return;
    }

    if (applyForm.payment_mode === "Razorpay") {
      setSubmitting(true);
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        alert("Razorpay SDK failed to load. Check your internet connection.");
        setSubmitting(false);
        return;
      }

      try {
        const orderRes = await fetch(`${API_BASE_URL}/transfer_certificate.php`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Session-Id": String(sessionId)
          },
          body: JSON.stringify({
            action: "create_razorpay_order",
            branch_id: branchId,
            session_id: sessionId,
            amount: applyForm.tc_charge,
            student_uid: selectedCandidate.student.uid || "STU",
            order_type: "TC_FEE"
          })
        });
        const orderData = await orderRes.json();

        if (orderData.status !== "success") {
          alert(orderData.message || "Failed to create Razorpay Order for TC.");
          setSubmitting(false);
          return;
        }

        const options = {
          key: orderData.key_id,
          amount: orderData.amount,
          currency: "INR",
          name: "R.D.B. Academy",
          description: `Transfer Certificate Fee - ${selectedCandidate.student.name}`,
          order_id: orderData.order_id,
          handler: async function (response) {
            await executeFinalApplyTc("Razorpay", response.razorpay_payment_id);
            setSubmitting(false);
          },
          prefill: {
            name: selectedCandidate.student.name,
            contact: selectedCandidate.student.primary_contact || ""
          },
          theme: { color: "#17264A" },
          modal: {
            ondismiss: function () {
              setSubmitting(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      } catch {
        alert("Error launching Razorpay gateway.");
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    await executeFinalApplyTc(applyForm.payment_mode, applyForm.transaction_ref);
    setSubmitting(false);
  };

  const executeFinalApplyTc = async (payMode, refNo) => {
    try {
      const res = await fetch(`${API_BASE_URL}/transfer_certificate.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "apply_tc",
          branch_id: branchId,
          session_id: sessionId,
          scholar_id: selectedCandidate.scholar.id,
          student_id: selectedCandidate.student.id,
          leaving_class_id: selectedCandidate.leaving_class_id,
          reason_for_leaving: applyForm.reason_for_leaving,
          payment_mode: payMode,
          transaction_ref: refNo,
          apply_date: applyForm.apply_date,
          applied_by: authUser.name || "Admin"
        })
      });

      const d = await res.json();
      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
        setShowApplyModal(false);
        setSelectedCandidate(null);
        setStudentSearchTerm("");
        loadApplications();
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to apply for TC." });
    }
  };

  // Open Issue Confirmation Modal (prompts for Remark)
  const handleOpenIssueModal = (app) => {
    setIssueTarget(app);
    setIssueForm({
      issue_date: new Date().toISOString().split("T")[0],
      remark: app.remark || "Passed and Promoted"
    });
  };

  // Execute Final Issue with Remark and Token Generation
  const handleConfirmIssueTc = async (e) => {
    e.preventDefault();
    if (!issueTarget) return;

    try {
      setIssuing(true);
      const res = await fetch(`${API_BASE_URL}/transfer_certificate.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "issue_tc",
          branch_id: branchId,
          session_id: sessionId,
          application_id: issueTarget.id,
          issue_date: issueForm.issue_date,
          remark: issueForm.remark
        })
      });
      const d = await res.json();
      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
        setIssueTarget(null);
        loadApplications();
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      alert("Error issuing TC.");
    } finally {
      setIssuing(false);
    }
  };

  // Foolscap Folio Print Engine with QR Code
  const handlePrintTc = async (appId) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/transfer_certificate.php?action=get_tc_dossier&application_id=${appId}&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status !== "success") {
        alert(data.message || "Failed to load TC dossier.");
        return;
      }

      const { student, scholar, application, branch_details, class_name, verification_url, tc_token } = data;

      const printWin = window.open("", "_blank", "width=900,height=1100");
      if (!printWin) {
        alert("Please enable pop-ups to print the Transfer Certificate.");
        return;
      }

      const logoUrl = branch_details?.school_logo ? `${API_BASE_URL}/${branch_details.school_logo}` : "";
      const principalSignUrl = branch_details?.principal_sign ? `${API_BASE_URL}/${branch_details.principal_sign}` : "";
      const qrCodeUrl = verification_url
        ? `https://quickchart.io/qr?text=${encodeURIComponent(verification_url)}&size=120&margin=1`
        : "";

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8" />
          <title>Transfer_Certificate_${scholar.sr_no}_${student.name}</title>
          <style>
            @page {
              size: 216mm 343mm; /* Foolscap Folio Dimensions */
              margin: 10mm 15mm;
            }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            body {
              margin: 0;
              padding: 0;
              font-family: 'Times New Roman', Times, serif;
              color: #111;
              background: #fff;
              font-size: 11pt;
              line-height: 1.48;
            }
            .border-wrap {
              border: 3.5px double #17264A;
              padding: 10mm 14mm;
              min-height: 318mm;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              position: relative;
            }
            .header-top {
              text-align: center;
              border-bottom: 2px solid #17264A;
              padding-bottom: 8px;
              margin-bottom: 10px;
            }
            .school-logo {
              max-height: 75px;
              max-width: 120px;
              object-fit: contain;
              display: block;
              margin: 0 auto 5px;
            }
            .school-name {
              font-size: 23pt;
              font-weight: bold;
              text-transform: uppercase;
              color: #17264A;
              letter-spacing: 0.5px;
              margin: 0;
            }
            .school-sub {
              font-size: 9.5pt;
              margin: 2px 0;
              color: #333;
            }
            .cbse-title {
              display: inline-block;
              background: #17264A;
              color: #fff;
              font-family: Arial, sans-serif;
              font-size: 12.5pt;
              font-weight: bold;
              padding: 4px 20px;
              border-radius: 20px;
              margin-top: 6px;
              letter-spacing: 1px;
            }
            .meta-bar {
              display: flex;
              justify-content: space-between;
              margin: 8px 0;
              font-size: 10pt;
              font-weight: bold;
            }
            .tc-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 4px;
            }
            .tc-table td {
              padding: 5.5px 4px;
              vertical-align: top;
            }
            .tc-table td.num {
              width: 28px;
              font-weight: bold;
            }
            .tc-table td.lbl {
              width: 52%;
              color: #333;
            }
            .tc-table td.dots {
              width: 8px;
            }
            .tc-table td.val {
              font-weight: bold;
              color: #000;
              border-bottom: 1px dotted #666;
            }
            .footer-bottom {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              margin-top: 25px;
              padding-top: 10px;
              border-top: 1px dashed #CBD5E1;
            }
            .qr-col {
              text-align: center;
              width: 130px;
            }
            .qr-img {
              width: 95px;
              height: 95px;
              display: block;
              margin: 0 auto 3px;
              border: 1px solid #CBD5E1;
              padding: 2px;
            }
            .sign-col {
              text-align: center;
              width: 180px;
            }
            .sign-col img {
              max-height: 48px;
              display: block;
              margin: 0 auto 3px;
            }
            .sign-border {
              border-top: 1.5px solid #000;
              padding-top: 4px;
              font-weight: bold;
              font-size: 9pt;
            }
          </style>
        </head>
        <body>
          <div class="border-wrap">
            <div>
              <div class="header-top">
                ${logoUrl ? `<img src="${logoUrl}" class="school-logo" />` : ""}
                <h1 class="school-name">${branch_details?.branch_name || "R.D.B. ACADEMY"}</h1>
                <p class="school-sub">${branch_details?.branch_slogan || "Affiliated to State Board & Secondary Authorities"}</p>
                <p class="school-sub" style="font-family:monospace; font-size: 9pt;">
                  UDISE CODE: <b>${branch_details?.udise_code || "—"}</b> | AFFILIATION NO: <b>${branch_details?.affiliation_number || "—"}</b>
                </p>
                <div class="cbse-title">TRANSFER CERTIFICATE</div>
              </div>

              <div class="meta-bar">
                <span>TC No: <b style="font-family:monospace;">TC-${scholar.sr_no}</b></span>
                <span>Scholar SR No: <b style="font-family:monospace;">${scholar.sr_no}</b></span>
                <span>Student PEN: <b style="font-family:monospace;">${scholar.pen_number || "—"}</b></span>
              </div>

              <table class="tc-table">
                <tr>
                  <td class="num">1.</td><td class="lbl">Name of the Student</td><td class="dots">:</td>
                  <td class="val" style="text-transform:uppercase;">${student.name}</td>
                </tr>
                <tr>
                  <td class="num">2.</td><td class="lbl">Father's / Guardian's Name</td><td class="dots">:</td>
                  <td class="val" style="text-transform:uppercase;">${student.father_name || "—"}</td>
                </tr>
                <tr>
                  <td class="num">3.</td><td class="lbl">Mother's Name</td><td class="dots">:</td>
                  <td class="val" style="text-transform:uppercase;">${student.mother_name || "—"}</td>
                </tr>
                <tr>
                  <td class="num">4.</td><td class="lbl">Nationality</td><td class="dots">:</td>
                  <td class="val">${student.nationality || "Indian"}</td>
                </tr>
                <tr>
                  <td class="num">5.</td><td class="lbl">Whether Candidate belongs to SC / ST / OBC</td><td class="dots">:</td>
                  <td class="val">${student.category || "General"}</td>
                </tr>
                <tr>
                  <td class="num">6.</td><td class="lbl">Date of Admission in School </td><td class="dots">:</td>
                  <td class="val">${formatDate(scholar.admission_date)} </td>
                </tr>
                <tr>
                  <td class="num">7.</td><td class="lbl">Date of Birth According to Register</td><td class="dots">:</td>
                  <td class="val" style="font-family:monospace;">${formatDate(student.dob)}</td>
                </tr>
                <tr>
                  <td class="num">8.</td><td class="lbl">Class in Which Pupil Last Studied</td><td class="dots">:</td>
                  <td class="val">${class_name}</td>
                </tr>
                <tr>
                  <td class="num">9.</td><td class="lbl">School / Board Annual Examination Last Taken with Result</td><td class="dots">:</td>
                  <td class="val">Promoted </td>
                </tr>
                <tr>
                  <td class="num">10.</td><td class="lbl">Whether Failed, if so Once / Twice in Same Class</td><td class="dots">:</td>
                  <td class="val">No</td>
                </tr>
                <tr>
                  <td class="num">11.</td><td class="lbl">Month Upto Which Pupil Has Paid School Dues</td><td class="dots">:</td>
                  <td class="val">Cleared Upto Date of Leaving</td>
                </tr>
                <tr>
                  <td class="num">12.</td><td class="lbl">Any Fee Concession Availed of; if so, Nature of Concession</td><td class="dots">:</td>
                  <td class="val">No</td>
                </tr>
                <tr>
                  <td class="num">13.</td><td class="lbl">Date on Which Pupil's Name Was Struck off the Rolls</td><td class="dots">:</td>
                  <td class="val">${formatDate(application.apply_date)}</td>
                </tr>
                <tr>
                  <td class="num">14.</td><td class="lbl">Reason for Leaving the Institution</td><td class="dots">:</td>
                  <td class="val">${application.reason_for_leaving || "Parent Request"}</td>
                </tr>
                <tr>
                  <td class="num">15.</td><td class="lbl">Date of Issue of Certificate</td><td class="dots">:</td>
                  <td class="val" style="font-weight:bold;">${formatDate(application.issued_date || new Date().toISOString().split("T")[0])}</td>
                </tr>
                <tr>
                  <td class="num">16.</td><td class="lbl">General Conduct and Character</td><td class="dots">:</td>
                  <td class="val">${scholar.character_remarks || "Good"}</td>
                </tr>
                <tr>
                  <td class="num">17.</td><td class="lbl">Any Other Remarks</td><td class="dots">:</td>
                  <td class="val" style="color:#17264A;">${scholar.remark || "Passed and Promoted"}</td>
                </tr>
              </table>
            </div>

            <!-- Footer: QR Code for Public Verification & Signatures -->
            <div class="footer-bottom">
              <div class="qr-col">
                ${qrCodeUrl ? `<img src="${qrCodeUrl}" class="qr-img" alt="QR" />` : ""}
                <div style="font-size:7.5pt;font-family:monospace;color:#475569;">Scan to Verify TC</div>
              </div>

              <div class="sign-col">
                <div class="sign-border">Class Teacher</div>
              </div>

              <div class="sign-col">
                <div class="sign-border">Checked By (Clerk/Registrar)</div>
              </div>

              <div class="sign-col">
                ${principalSignUrl ? `<img src="${principalSignUrl}" />` : ""}
                <div class="sign-border">Principal (With School Seal)</div>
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
      }, 1000);
    } catch {
      alert("Error printing Transfer Certificate.");
    }
  };

  const filteredApps = applications.filter(
    (a) =>
      a.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      a.sr_no?.toLowerCase().includes(search.toLowerCase()) ||
      a.pen_number?.toLowerCase().includes(search.toLowerCase())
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
            <FileText size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Transfer Certificate Desk — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Promoted Session Enforcement • QR Code Public Verification Token & Foolscap Folio Print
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
              placeholder="Search Student, SR, PEN..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowApplyModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#17264A] text-white px-4 py-2 font-bold shadow hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Apply For TC</span>
          </button>
        </div>
      </div>

      {/* Applications Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[11px] font-bold text-[#17264A]">
                <th className="p-3">SR No</th>
                <th className="p-3">Student Name</th>
                <th className="p-3">Class Left</th>
                <th className="p-3">Apply Date (Leaving)</th>
                <th className="p-3">Reason / Remarks</th>
                <th className="p-3">TC Fee</th>
                <th className="p-3">Current Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Loading TC processing register for session...</span>
                  </td>
                </tr>
              ) : filteredApps.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">
                    No Transfer Certificate applications found in this session.
                  </td>
                </tr>
              ) : (
                filteredApps.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-[#17264A]">{row.sr_no}</td>
                    <td className="p-3">
                      <b className="text-slate-900 block uppercase">{row.student_name}</b>
                      <span className="text-[10px] text-slate-400 font-mono">PEN: {row.pen_number}</span>
                    </td>
                    <td className="p-3 font-semibold text-slate-800">{row.leaving_class_name}</td>
                    <td className="p-3 font-mono text-slate-600">{formatDate(row.apply_date)}</td>
                    <td className="p-3 text-slate-600 max-w-xs">
                      <div className="truncate font-semibold text-slate-800">{row.reason_for_leaving}</div>
                      {row.remark && (
                        <div className="text-[10px] text-indigo-700 italic">Remark: {row.remark}</div>
                      )}
                    </td>
                    <td className="p-3 font-mono font-bold text-slate-900">
                      ₹{Number(row.tc_charge).toFixed(2)}
                      <span className="block text-[9.5px] text-emerald-600 font-sans font-normal">
                        Paid ({row.payment_mode})
                      </span>
                    </td>
                    <td className="p-3">
                      {row.tc_status === "Preparing" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                          <Clock size={11} /> Preparing TC ({row.days_remaining}d left)
                        </span>
                      ) : row.tc_status === "Ready" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200">
                          <CheckCircle2 size={11} /> Ready to Issue
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                          <Check size={11} /> Issued ({formatDate(row.issued_date)})
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {row.tc_status !== "Issued" && (
                          <button
                            type="button"
                            onClick={() => handleOpenIssueModal(row)}
                            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-xs font-bold shadow-sm transition-colors cursor-pointer"
                          >
                            Issue TC
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePrintTc(row.id)}
                          className="flex items-center gap-1 rounded-xl bg-[#17264A] hover:bg-slate-800 text-white px-3 py-1 text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <Printer size={12} />
                          <span>Print TC</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 1. Apply For TC Modal */}
      {showApplyModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <FileText size={15} className="text-[#17264A]" />
                  Transfer Certificate Application — Session {activeSession?.session_name || "Current"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                    Search Student (Registration No / Name / ID) *
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input
                      type="text"
                      value={studentSearchTerm}
                      onChange={(e) => setStudentSearchTerm(e.target.value)}
                      placeholder="Type registration number or student name..."
                      className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#17264A]"
                    />
                    {searchingStudents && (
                      <Loader2 size={13} className="absolute right-3 top-2.5 animate-spin text-slate-400" />
                    )}
                  </div>

                  {eligibleList.length > 0 && !selectedCandidate && (
                    <div className="mt-1 border border-slate-200 rounded-xl bg-slate-50 divide-y divide-slate-100 max-h-48 overflow-y-auto">
                      {eligibleList.map((item) => (
                        <div
                          key={item.student.id}
                          onClick={() => handleSelectCandidate(item)}
                          className={`p-2.5 flex items-center justify-between transition-colors cursor-pointer ${
                            item.eligible ? "hover:bg-indigo-50/60" : "opacity-60 bg-slate-100 cursor-not-allowed"
                          }`}
                        >
                          <div>
                            <b className="text-slate-900 block uppercase">{item.student.name}</b>
                            <span className="text-[10px] text-slate-500 font-mono">
                              Reg: {item.student.reg_no} • Class: {item.leaving_class_name || "—"}
                            </span>
                          </div>
                          <div>
                            {item.eligible ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full text-[9.5px] font-bold px-2 py-0.5 ${
                                  item.has_fee_due
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {item.has_fee_due ? `Due ₹${item.outstanding_due.toFixed(2)}` : "Eligible in this session"}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 text-[9.5px] font-bold px-2 py-0.5">
                                {item.reason}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selectedCandidate && (
                  <div className="space-y-3">
                    <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl space-y-2">
                      <div className="flex items-center justify-between border-b border-indigo-100 pb-1.5">
                        <b className="text-indigo-950 uppercase">{selectedCandidate.student.name}</b>
                        <span className="font-mono text-indigo-700 font-semibold">
                          Scholar SR: {selectedCandidate.scholar.sr_no}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                        <div>
                          <span className="text-slate-500 block">Class Left:</span>
                          <b>{selectedCandidate.leaving_class_name}</b>
                        </div>
                        <div>
                          <span className="text-slate-500 block">PEN Number:</span>
                          <b className="font-mono">{selectedCandidate.scholar.pen_number || "—"}</b>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Preparation Window:</span>
                          <b>{selectedCandidate.prep_duration_days} Days</b>
                        </div>
                      </div>
                    </div>

                    {selectedCandidate.has_fee_due ? (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-rose-800 font-bold">
                          <AlertTriangle size={16} />
                          <span>Outstanding Fee Due: ₹{selectedCandidate.outstanding_due.toFixed(2)}</span>
                        </div>
                        <p className="text-[11px] text-rose-700">
                          Transfer Certificate application cannot proceed while the student has an outstanding fee
                          balance. Pay the due fees via Cash, UPI, or Razorpay to unlock application.
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-rose-200/60">
                          <div className="grid grid-cols-3 gap-1.5">
                            {["Cash", "Online", "Razorpay"].map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setDuePayMode(m)}
                                className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                  duePayMode === m
                                    ? "bg-rose-700 text-white border-rose-800"
                                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                }`}
                              >
                                {m}
                              </button>
                            ))}
                          </div>

                          {duePayMode === "Online" && (
                            <input
                              type="text"
                              placeholder="Transaction UTR / Ref"
                              value={dueTxnRef}
                              onChange={(e) => setDueTxnRef(e.target.value)}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none"
                            />
                          )}

                          <button
                            type="button"
                            disabled={clearingDue}
                            onClick={handleClearDue}
                            className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-1.5 font-bold shadow-sm cursor-pointer disabled:opacity-50 ml-auto"
                          >
                            {clearingDue ? <Loader2 size={13} className="animate-spin" /> : <Wallet size={13} />}
                            <span>
                              {duePayMode === "Razorpay"
                                ? `Pay ₹${selectedCandidate.outstanding_due.toFixed(2)} via Razorpay`
                                : `Record Due Payment (₹${selectedCandidate.outstanding_due.toFixed(2)})`}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 flex items-center gap-2 text-xs font-semibold">
                        <CheckCircle2 size={15} className="text-emerald-600" />
                        <span>All institutional fee dues cleared. Ready to submit TC application.</span>
                      </div>
                    )}
                  </div>
                )}

                {selectedCandidate && !selectedCandidate.has_fee_due && (
                  <form onSubmit={handleApplySubmit} className="space-y-4 pt-1">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                          TC Application Date (Date of Leaving) *
                        </label>
                        <input
                          type="date"
                          required
                          value={applyForm.apply_date}
                          onChange={(e) => setApplyForm({ ...applyForm, apply_date: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Reason for Leaving *</label>
                        <select
                          value={applyForm.reason_for_leaving}
                          onChange={(e) => setApplyForm({ ...applyForm, reason_for_leaving: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 outline-none"
                        >
                          <option value="Parent Request / Relocation">Parent Request / Relocation</option>
                          <option value="Higher Education / Board Shift">Higher Education / Board Shift</option>
                          <option value="Passed Highest Class of Institution">Passed Highest Class of Institution</option>
                          <option value="Personal Reasons">Personal Reasons</option>
                        </select>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-3.5 space-y-3 bg-slate-50/50">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                        <div>
                          <span className="font-bold text-slate-800 block">Transfer Certificate Fee</span>
                          <span className="text-[9.5px] text-slate-500">Configured in session TC settings</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Lock size={12} className="text-slate-400" />
                          <b className="text-sm font-mono text-[#17264A]">₹{Number(applyForm.tc_charge).toFixed(2)}</b>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Payment Mode *</label>
                        <div className="grid grid-cols-3 gap-2">
                          {["Cash", "Online", "Razorpay"].map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setApplyForm({ ...applyForm, payment_mode: mode })}
                              className={`py-1.5 rounded-xl border font-bold text-xs transition-all cursor-pointer ${
                                applyForm.payment_mode === mode
                                  ? "border-[#17264A] bg-[#17264A] text-white shadow-sm"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      {applyForm.payment_mode === "Online" && (
                        <div>
                          <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                            Transaction Ref / UTR *
                          </label>
                          <input
                            type="text"
                            required
                            value={applyForm.transaction_ref}
                            onChange={(e) => setApplyForm({ ...applyForm, transaction_ref: e.target.value })}
                            placeholder="Enter 12 digit UPI transaction ID..."
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono outline-none"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setShowApplyModal(false)}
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
                        <span>
                          {applyForm.payment_mode === "Razorpay"
                            ? `Pay ₹${Number(applyForm.tc_charge).toFixed(2)} via Razorpay & Apply`
                            : "Submit Application & Record Fee"}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 2. Issue TC Modal (Prompts for Remark & Generates Verification Token) */}
      {issueTarget &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  Issue Transfer Certificate & Generate QR Token
                </span>
                <button
                  type="button"
                  onClick={() => setIssueTarget(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleConfirmIssueTc} className="p-5 space-y-3.5 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <b className="text-slate-900 block uppercase">{issueTarget.student_name}</b>
                  <div className="text-[10.5px] text-slate-500 font-mono">
                    Scholar SR: <b>{issueTarget.sr_no}</b> • Class: <b>{issueTarget.leaving_class_name}</b>
                  </div>
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                    Official Issue Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={issueForm.issue_date}
                    onChange={(e) => setIssueForm({ ...issueForm, issue_date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none focus:border-[#17264A]"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                    Remark (Saved in Scholar Register & printed on TC) *
                  </label>
                  <input
                    type="text"
                    required
                    value={issueForm.remark}
                    onChange={(e) => setIssueForm({ ...issueForm, remark: e.target.value })}
                    placeholder="e.g. Passed and Promoted to Class VI / Good character"
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 outline-none focus:border-[#17264A]"
                  />
                </div>

                <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl text-[10.5px] text-indigo-900 flex items-start gap-2">
                  <QrCode size={16} className="text-indigo-700 shrink-0 mt-0.5" />
                  <span>
                    Issuing will generate a secure QR verification token. Anyone scanning the QR code will view the
                    authentic certificate at <b>message.rdbacademyedu.in/tc/[token]</b>.
                  </span>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIssueTarget(null)}
                    className="rounded-xl border border-slate-200 px-4 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={issuing}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-1.5 font-bold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {issuing && <Loader2 size={13} className="animate-spin" />}
                    <span>Confirm & Issue TC</span>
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