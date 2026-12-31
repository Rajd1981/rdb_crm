import React, { useState, useEffect } from "react";
import {
  CreditCard,
  Search,
  Printer,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Layers,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  X,
  MessageSquare,
  FileWarning
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

const MONTH_OPTIONS = [
  { value: "apr", label: "Apr" },
  { value: "may", label: "May" },
  { value: "jun", label: "Jun" },
  { value: "jul", label: "Jul" },
  { value: "aug", label: "Aug" },
  { value: "sep", label: "Sep" },
  { value: "oct", label: "Oct" },
  { value: "nov", label: "Nov" },
  { value: "dec_m", label: "Dec" },
  { value: "jan", label: "Jan" },
  { value: "feb", label: "Feb" },
  { value: "mar", label: "Mar" }
];

export default function FeeDueList({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Dropdown States
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [streams, setStreams] = useState([]);
  const [branchDetails, setBranchDetails] = useState({});

  // Filter States
  const [tillMonth, setTillMonth] = useState("mar");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedStream, setSelectedStream] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Ledger Data & Summary
  const [dueList, setDueList] = useState([]);
  const [summary, setSummary] = useState({
    total_fee_sum: 0,
    paid_fee_sum: 0,
    due_fee_sum: 0,
    total_students: 0
  });

  const [loading, setLoading] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Load Metadata
  useEffect(() => {
    fetch(`${API_BASE_URL}/fee_due_list.php?action=get_metadata&branch_id=${branchId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.status === "success") {
          setClasses(d.classes || []);
          setSections(d.sections || []);
          setStreams(d.streams || []);
          setBranchDetails(d.branch_details || {});
        }
      })
      .catch(() => {});
  }, [branchId]);

  // Load Filtered Due List
  const fetchDueList = async () => {
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });

      const url = `${API_BASE_URL}/fee_due_list.php?action=list&branch_id=${branchId}&session_id=${sessionId}&till_month=${tillMonth}&class_id=${selectedClass}&section_id=${selectedSection}&stream_id=${selectedStream}`;
      const res = await fetch(url, { headers: { "X-Session-Id": String(sessionId) } });
      const d = await res.json();

      if (d.status === "success") {
        setDueList(d.data || []);
        setSummary(d.summary || { total_fee_sum: 0, paid_fee_sum: 0, due_fee_sum: 0, total_students: 0 });
      } else {
        setFeedback({ type: "error", message: d.message || "Failed to load fee due list." });
      }
    } catch {
      setFeedback({ type: "error", message: "Server connection failed while loading due list." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDueList();
  }, [tillMonth, selectedClass, selectedSection, selectedStream]);

  // Sub-filter cascades
  const filteredSections = sections.filter(
    (s) => !selectedClass || String(s.class_id) === String(selectedClass)
  );
  const filteredStreams = streams.filter(
    (st) => !selectedClass || String(st.class_id) === String(selectedClass)
  );

  const displayedList = dueList
    .filter((s) => {
      const q = searchQuery.toLowerCase();
      return (
        s.name?.toLowerCase().includes(q) ||
        s.reg_no?.toLowerCase().includes(q) ||
        s.sr_no?.toLowerCase().includes(q) ||
        s.roll_no?.toLowerCase().includes(q) ||
        s.mobile?.includes(q)
      );
    })
    .sort((a, b) => {
      const aNum = parseInt(String(a.sr_no).replace(/\D/g, ""), 10);
      const bNum = parseInt(String(b.sr_no).replace(/\D/g, ""), 10);
      if (!isNaN(aNum) && !isNaN(bNum) && aNum !== bNum) return aNum - bNum;
      return String(a.sr_no ?? "").localeCompare(String(b.sr_no ?? ""), undefined, { numeric: true });
    });

  // Batch WhatsApp Dispatch
  const handleSendBatchWhatsApp = async () => {
    if (displayedList.length === 0) return;
    if (!window.confirm(`Send WhatsApp fee due reminder to ${displayedList.length} students?`)) return;

    try {
      setSendingWa(true);
      const res = await fetch(`${API_BASE_URL}/fee_due_list.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Session-Id": String(sessionId) },
        body: JSON.stringify({
          action: "send_whatsapp",
          branch_id: branchId,
          recipients: displayedList
        })
      });
      const d = await res.json();
      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed sending WhatsApp due alerts." });
    } finally {
      setSendingWa(false);
    }
  };

  // Single WhatsApp Dispatch
  const handleSendSingleWhatsApp = async (student) => {
    try {
      setSendingWa(true);
      const res = await fetch(`${API_BASE_URL}/fee_due_list.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Session-Id": String(sessionId) },
        body: JSON.stringify({
          action: "send_whatsapp",
          branch_id: branchId,
          recipients: [student]
        })
      });
      const d = await res.json();
      if (d.status === "success" && d.sent_count > 0) {
        setFeedback({ type: "success", message: `Reminder dispatched to ${student.name} (${student.mobile})!` });
      } else {
        setFeedback({ type: "error", message: "Could not deliver WhatsApp message. Check phone number." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error sending reminder." });
    } finally {
      setSendingWa(false);
    }
  };

  // A4 Landscape Print Engine
  const handlePrintDueReport = () => {
    const printWin = window.open("", "_blank", "width=1350,height=850");
    if (!printWin) {
      alert("Please allow pop-ups to open the Print Report.");
      return;
    }

    const schoolHeaderImg = branchDetails?.school_header
      ? `${API_BASE_URL}/${branchDetails.school_header}`
      : "";
    const schoolLogoImg = branchDetails?.school_logo
      ? `${API_BASE_URL}/${branchDetails.school_logo}`
      : "";

    const selectedMonthLabel = MONTH_OPTIONS.find((m) => m.value === tillMonth)?.label || "Mar";
    const sessionLabel = activeSession?.session_name || "2026-27";

    const targetClassName = selectedClass
      ? classes.find((c) => String(c.id) === String(selectedClass))?.class_name || "ALL"
      : "ALL";
    const targetSectionName = selectedSection
      ? sections.find((s) => String(s.id) === String(selectedSection))?.section_name || ""
      : "";
    const targetStreamName = selectedStream
      ? streams.find((st) => String(st.id) === String(selectedStream))?.stream_name || "General"
      : "General";

    const classDisplay =
      targetClassName === "ALL"
        ? "ALL"
        : `${targetClassName}${targetSectionName ? " - " + targetSectionName : ""}`;

    const now = new Date();
    const formattedDate =
      now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) +
      " " +
      now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>Student_Fee_Dues_Report_${classDisplay}_${sessionLabel}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 6mm 8mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          body {
            margin: 0;
            padding: 0;
            font-family: Arial, Helvetica, sans-serif;
            color: #000000;
            background: #ffffff;
            font-size: 8pt;
            line-height: 1.25;
          }
          .page-container {
            width: 100%;
            border: 1px solid #000;
            padding: 4px;
            background: #fff;
          }
          .school-header-img {
            width: 100%;
            object-fit: contain;
            display: block;
            margin: 0 auto 4px;
          }
          .custom-header-box {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 2px 8px;
            margin-bottom: 4px;
          }
          .custom-header-box .logo-box img {
            height: 60px;
            width: 60px;
            object-fit: contain;
          }
          .custom-header-box .center-title {
            text-align: center;
            flex: 1;
            padding: 0 10px;
          }
          .custom-header-box h1 {
            font-size: 20pt;
            font-weight: 900;
            letter-spacing: 1.5px;
            margin: 0;
            color: #2D3748;
            text-transform: uppercase;
          }
          .custom-header-box p {
            margin: 1px 0;
            font-size: 8.5pt;
            font-weight: bold;
          }
          .blue-banner-bar {
            background: #17264A;
            color: #fff;
            text-align: center;
            font-size: 8pt;
            font-weight: bold;
            padding: 2.5px 0;
            margin-top: 2px;
          }
          .report-meta-bar {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            margin: 5px 0 3px;
          }
          .title-badge {
            background: #E2E8F0;
            border: 1px solid #718096;
            padding: 2px 8px;
            font-weight: bold;
            font-size: 8.5pt;
            color: #1A202C;
          }
          .session-text {
            font-weight: bold;
            font-size: 8.5pt;
          }
          .criteria-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 4px;
          }
          .criteria-table td {
            border: 1px solid #000;
            padding: 3px 6px;
            font-size: 8pt;
          }
          .criteria-table td b {
            margin-right: 4px;
          }
          .data-table {
            width: 100%;
            border-collapse: collapse;
          }
          .data-table th {
            background: #DCE6F1;
            color: #000;
            font-weight: bold;
            border: 1px solid #000;
            padding: 4px 4px;
            font-size: 7.5pt;
            text-align: left;
          }
          .data-table td {
            border: 1px solid #000;
            padding: 3px 4px;
            font-size: 7pt;
            vertical-align: middle;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .font-mono { font-family: 'Courier New', Courier, monospace; }
          .font-bold { font-weight: bold; }
          .summary-table {
            width: 100%;
            border-collapse: collapse;
            border-top: none;
          }
          .summary-table td {
            border: 1px solid #000;
            padding: 4px 6px;
            font-size: 8pt;
            font-weight: bold;
          }
          .footer-note {
            display: flex;
            justify-content: space-between;
            font-size: 6.5pt;
            color: #4A5568;
            margin-top: 5px;
            padding-top: 2px;
          }
        </style>
      </head>
      <body>
        <div class="page-container">
          ${
            schoolHeaderImg
              ? `<img src="${schoolHeaderImg}" class="school-header-img" alt="School Header" />`
              : `
              <div class="custom-header-box">
                <div class="logo-box">
                  ${schoolLogoImg ? `<img src="${schoolLogoImg}" alt="Logo" />` : ""}
                </div>
                <div class="center-title">
                  <h1>${branchDetails?.branch_name || "R.D.B. ACADEMY"}</h1>
                  <p>An English Medium Co-Educational Institution <span style="color:#C53030;">Residential</span></p>
                </div>
                <div class="logo-box">
                  ${schoolLogoImg ? `<img src="${schoolLogoImg}" alt="Logo" />` : ""}
                </div>
              </div>
              <div class="blue-banner-bar">
                ${branchDetails?.branch_details || branchDetails?.branch_slogan || "Mathiya Mahaval Mahuapatan Bazar Deoria"}
              </div>
            `
          }

          <div class="report-meta-bar">
            <div class="title-badge">Report Title - Student Fee Dues Report</div>
            <div class="session-text">Session : ${sessionLabel}</div>
          </div>

          <table class="criteria-table">
            <tr>
              <td style="width: 25%;"><b>Shift :</b> General</td>
              <td style="width: 25%;"><b>Stream :</b> ${targetStreamName}</td>
              <td style="width: 28%;"><b>Class :</b> <span style="text-transform:uppercase;">${classDisplay}</span></td>
              <td style="width: 22%;"><b>Month :</b> Apr - ${selectedMonthLabel}</td>
            </tr>
          </table>

          <table class="data-table">
            <thead>
              <tr>
                <th style="width: 5%;" class="text-center">Reg No</th>
                <th style="width: 5%;" class="text-center">Sr No</th>
                <th style="width: 5%;" class="text-center">Roll No</th>
                <th style="width: 14%;">Student's Name</th>
                <th style="width: 13%;">Father's Name</th>
                <th style="width: 8%;" class="text-center">Contact No</th>
                <th style="width: 15%;">Paid Month</th>
                <th style="width: 13%;">Dues Month</th>
                <th style="width: 7%;" class="text-right">Total</th>
                <th style="width: 7%;" class="text-right">Paid</th>
                <th style="width: 8%;" class="text-right">Dues</th>
              </tr>
            </thead>
            <tbody>
              ${displayedList
                .map(
                  (row) => `
                <tr>
                  <td class="text-center font-mono">${row.reg_no}</td>
                  <td class="text-center font-mono">${row.sr_no}</td>
                  <td class="text-center font-mono">${row.roll_no}</td>
                  <td style="text-transform:uppercase;" class="font-bold">${row.name}</td>
                  <td style="text-transform:uppercase;">${row.father_name}</td>
                  <td class="text-center font-mono">${row.mobile}</td>
                  <td><small>${row.paid_months}</small></td>
                  <td><small>${row.due_months}</small></td>
                  <td class="text-right font-mono">${Number(row.total_fee).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td class="text-right font-mono">${Number(row.paid_amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td class="text-right font-mono font-bold">${Number(row.due_amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>

          <table class="summary-table">
            <tr>
              <td style="width: 68%;">Total Fee Amount :</td>
              <td style="width: 7.7%;" class="text-right font-mono">${summary.total_fee_sum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="width: 7.7%;" class="text-right font-mono">${summary.paid_fee_sum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="width: 8.8%;" class="text-right font-mono">${summary.due_fee_sum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
          </table>

          <div class="footer-note">
            <div>Design By RDB Tech Team</div>
            <div>Print Date &amp; Time - ${formattedDate}</div>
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
    }, 800);
  };

  // Fee Due Notice Printer
  const handlePrintNotices = (students) => {
    if (!students || students.length === 0) return;

    const printWin = window.open("", "_blank", "width=1350,height=850");
    if (!printWin) {
      alert("Please allow pop-ups to open the Notice Print.");
      return;
    }

    const branchName =
      branchDetails?.branch_name || branchDetails?.school_name || "R.D.B. ACADEMY";
    const branchAddress =
      branchDetails?.branch_details ||
      branchDetails?.branch_address ||
      branchDetails?.address ||
      "Mathiya Mahaval Mahuapatan Bazar Deoria";
    const branchContact =
      branchDetails?.contact_no ||
      [branchDetails?.contact_no_1, branchDetails?.contact_no_2]
        .filter(Boolean)
        .join(", ") ||
      "";
    const branchEmail = branchDetails?.email || branchDetails?.branch_email || "";
    const schoolLogoImg = branchDetails?.school_logo
      ? `${API_BASE_URL}/${branchDetails.school_logo}`
      : "";
    const principalSignImg = branchDetails?.principal_sign
      ? `${API_BASE_URL}/${branchDetails.principal_sign}`
      : "";

    const now = new Date();
    const formattedDate = now.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
    const deadlineDate = new Date(now);
    deadlineDate.setDate(deadlineDate.getDate() + 7);
    const formattedDeadline = deadlineDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });

    const selectedMonthLabel = MONTH_OPTIONS.find((m) => m.value === tillMonth)?.label || "Mar";

    const renderNoticeBox = (row) => {
      const classText = `${row.class_name || ""}${row.section_name ? " - " + row.section_name : ""}`;
      return `
        <div class="notice-box">
          <div class="notice-header">
            <div class="logo-box">
              ${schoolLogoImg ? `<img src="${schoolLogoImg}" alt="Logo" />` : ""}
            </div>
            <div class="header-text">
              <h1>${branchName}</h1>
            </div>
          </div>
          <div class="branch-info">
            ${branchAddress ? `${branchAddress}` : ""}${branchContact ? `&nbsp;&nbsp;Contact no : ${branchContact}` : ""}${branchEmail ? `&nbsp;&nbsp;Email id : ${branchEmail}` : ""}
          </div>

          <table class="detail-row">
            <tr>
              <td style="width:20%;"><b>Reg No :</b> ${row.reg_no || ""}</td>
              <td style="width:35%;"><b>Student Name :</b> ${(row.name || "").toUpperCase()}</td>
              <td style="width:30%;"><b>Father Name :</b> ${(row.father_name || "").toUpperCase()}</td>
              <td style="width:15%;"><b>Contact No :</b> ${row.mobile || ""}</td>
            </tr>
          </table>

          <div class="notice-body">
            <p>This is to inform you that your ward <b>${(row.name || "").toUpperCase()}</b> S/O or D/O <b>${(row.father_name || "").toUpperCase()}</b> is the student of class <b>${classText}</b></p>
            <p>His/Her fee is due upto the month of <b>${selectedMonthLabel}</b> and the amount is <b>&#8377;${Number(row.due_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></p>
            <p>Clear this due fee before date <b>${formattedDeadline}</b> to avoid inconvenience.</p>
          </div>

          <div class="notice-footer">
            <div class="print-date">Print Date : ${formattedDate}</div>
            <div class="thank-you">! Thank You !</div>
            <div class="signature-block">
              ${principalSignImg ? `<img src="${principalSignImg}" class="signature-img" alt="Principal Signature" />` : `<div class="signature-line"></div>`}
              <span>Principal</span>
            </div>
          </div>
        </div>
      `;
    };

    const NOTICES_PER_PAGE = 3;
    const pages = [];
    for (let i = 0; i < students.length; i += NOTICES_PER_PAGE) {
      pages.push(students.slice(i, i + NOTICES_PER_PAGE));
    }

    const noticesHtml = pages
      .map(
        (pageStudents, pageIdx) => `
        <div class="notice-page${pageIdx === pages.length - 1 ? " last-page" : ""}">
          ${pageStudents.map((row) => renderNoticeBox(row)).join("")}
        </div>
      `
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>Fee_Due_Notices_${sessionId || ""}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 6mm 10mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          html, body {
            height: 100%;
          }
          body {
            margin: 0;
            padding: 0;
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
            color: #000000;
            background: #ffffff;
            line-height: 1.25;
          }
          .notice-page {
            page-break-after: always;
            width: 100%;
            height: 190mm;
            display: flex;
            flex-direction: column;
            gap: 4mm;
          }
          .notice-page.last-page {
            page-break-after: auto;
          }
          .notice-box {
            border: 2px solid #000000;
            width: 100%;
            height: 60mm;
            flex: 0 0 auto;
            display: flex;
            flex-direction: column;
            overflow: hidden;
          }
          .notice-header {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 5px 12px;
            border-bottom: 1.5px solid #000000;
          }
          .notice-header .logo-box {
            width: 44px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .notice-header .logo-box img {
            height: 40px;
            width: 40px;
            object-fit: contain;
          }
          .notice-header .header-text {
            flex: 1;
            text-align: center;
          }
          .notice-header h1 {
            margin: 0;
            font-size: 18pt;
            font-weight: 900;
            letter-spacing: 0.5px;
            color: #000000;
            text-transform: uppercase;
          }
          .branch-info {
            text-align: center;
            padding: 3px 12px;
            font-size: 9.5pt;
            font-weight: 600;
            border-bottom: 1.5px solid #000000;
          }
          .detail-row {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 1.5px solid #000000;
          }
          .detail-row td {
            padding: 5px 12px;
            font-size: 10pt;
            border-right: 1px solid #000000;
          }
          .detail-row td:last-child {
            border-right: none;
          }
          .detail-row b {
            font-weight: 800;
          }
          .notice-body {
            padding: 6px 14px 2px;
            font-size: 9.8pt;
            flex: 1;
          }
          .notice-body p {
            margin: 3px 0;
          }
          .notice-body b {
            font-weight: 800;
          }
          .notice-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 4px 14px 6px;
            border-top: 1.5px solid #000000;
          }
          .print-date {
            font-size: 8pt;
            width: 25%;
          }
          .thank-you {
            font-weight: 800;
            font-size: 10.5pt;
            width: 50%;
            text-align: center;
          }
          .signature-block {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 2px;
            width: 25%;
          }
          .signature-block span {
            font-weight: 800;
            font-size: 9pt;
          }
          .signature-img {
            height: 30px;
            max-width: 110px;
            object-fit: contain;
          }
          .signature-line {
            width: 110px;
            border-bottom: 1.5px solid #000000;
            height: 22px;
          }
        </style>
      </head>
      <body>
        ${noticesHtml}
      </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();

    setTimeout(() => {
      printWin.focus();
      printWin.print();
    }, 800);
  };

  return (
    <div className="space-y-3.5 p-2 text-slate-800 font-sans text-xs">
      {/* Alert Banner */}
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span className="font-semibold">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <CreditCard size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Student Fee Due List & Recovery Desk — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Filter by Till Month, dispatch WhatsApp due notifications, and generate A4 Landscape due reports
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={sendingWa || displayedList.length === 0}
            onClick={handleSendBatchWhatsApp}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 font-bold shadow-sm cursor-pointer disabled:opacity-50 transition-colors"
          >
            {sendingWa ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            <span>WhatsApp Reminders ({displayedList.length})</span>
          </button>

          <button
            type="button"
            disabled={displayedList.length === 0}
            onClick={handlePrintDueReport}
            className="flex items-center gap-1.5 rounded-xl bg-[#17264A] hover:bg-slate-800 text-white px-3.5 py-1.5 font-bold shadow-sm cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Printer size={13} />
            <span>Print List</span>
          </button>

          <button
            type="button"
            disabled={displayedList.length === 0}
            onClick={() => handlePrintNotices(displayedList)}
            className="flex items-center gap-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white px-3.5 py-1.5 font-bold shadow-sm cursor-pointer disabled:opacity-50 transition-colors"
          >
            <FileWarning size={13} />
            <span>Print Notices ({displayedList.length})</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
        {/* Till Month Dropdown */}
        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Due Till Month *</label>
          <select
            value={tillMonth}
            onChange={(e) => setTillMonth(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold outline-none text-xs text-[#17264A]"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                April to {m.label}
              </option>
            ))}
          </select>
        </div>

        {/* Class Filter */}
        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Class</label>
          <select
            value={selectedClass}
            onChange={(e) => {
              setSelectedClass(e.target.value);
              setSelectedSection("");
              setSelectedStream("");
            }}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 font-semibold outline-none text-xs"
          >
            <option value="">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.class_name}
              </option>
            ))}
          </select>
        </div>

        {/* Section Filter */}
        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Section</label>
          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 font-semibold outline-none text-xs"
          >
            <option value="">All Sections</option>
            {filteredSections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.section_name}
              </option>
            ))}
          </select>
        </div>

        {/* Stream Filter */}
        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Stream (If Applicable)</label>
          <select
            value={selectedStream}
            onChange={(e) => setSelectedStream(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 font-semibold outline-none text-xs"
          >
            <option value="">All Streams</option>
            {filteredStreams.map((st) => (
              <option key={st.id} value={st.id}>
                {st.stream_name}
              </option>
            ))}
          </select>
        </div>

        {/* Search Input */}
        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Search Student</label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
            <input
              type="text"
              placeholder="Name, Reg, Roll, Phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-2.5 py-1.5 outline-none text-xs"
            />
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
            <Layers size={18} />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">Students with Due</span>
            <b className="text-sm text-slate-900">{summary.total_students} Students</b>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-700">
            <DollarSign size={18} />
          </div>
          <div>
            <span className="text-[10px] text-indigo-700 font-bold uppercase block">Total Fee Expected</span>
            <b className="text-sm text-indigo-950 font-mono">₹{summary.total_fee_sum.toFixed(2)}</b>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
            <TrendingUp size={18} />
          </div>
          <div>
            <span className="text-[10px] text-emerald-700 font-bold uppercase block">Total Fee Paid</span>
            <b className="text-sm text-emerald-950 font-mono">₹{summary.paid_fee_sum.toFixed(2)}</b>
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3 shadow-sm flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-rose-200/80 flex items-center justify-center text-rose-800">
            <AlertTriangle size={18} />
          </div>
          <div>
            <span className="text-[10px] text-rose-800 font-bold uppercase block">Grand Total Outstanding</span>
            <b className="text-sm text-rose-950 font-mono">₹{summary.due_fee_sum.toFixed(2)}</b>
          </div>
        </div>
      </div>

      {/* Main Ledger Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[10.5px] font-bold text-[#17264A]">
                <th className="p-3">Reg No</th>
                <th className="p-3">Sr No</th>
                <th className="p-3">Roll No</th>
                <th className="p-3">Student's Name</th>
                <th className="p-3">Father's Name</th>
                <th className="p-3">Class & Sec</th>
                <th className="p-3">Contact No</th>
                <th className="p-3">Paid Month</th>
                <th className="p-3">Dues Month</th>
                <th className="p-3 text-right">Total Fee</th>
                <th className="p-3 text-right">Paid Amount</th>
                <th className="p-3 text-right">Due Amount</th>
                <th className="p-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={13} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Calculating fee dues till {MONTH_OPTIONS.find((m) => m.value === tillMonth)?.label}...</span>
                  </td>
                </tr>
              ) : displayedList.length === 0 ? (
                <tr>
                  <td colSpan={13} className="p-10 text-center text-slate-400">
                    No student dues found for the selected criteria.
                  </td>
                </tr>
              ) : (
                displayedList.map((row) => (
                  <tr key={row.student_id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono text-slate-800 font-bold">{row.reg_no}</td>
                    <td className="p-3 font-mono text-slate-800">{row.sr_no}</td>
                    <td className="p-3 font-mono text-slate-800">{row.roll_no}</td>
                    <td className="p-3 font-bold text-slate-900 uppercase">{row.name}</td>
                    <td className="p-3 uppercase text-slate-600">{row.father_name}</td>
                    <td className="p-3 font-semibold text-slate-800">
                      {row.class_name} {row.section_name ? `(${row.section_name})` : ""}
                    </td>
                    <td className="p-3 font-mono">{row.mobile}</td>
                    <td className="p-3">
                      <span className="text-[10px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-medium">
                        {row.paid_months}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="text-[10px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 font-medium">
                        {row.due_months}
                      </span>
                    </td>
                    <td className="p-3 text-right font-mono font-semibold text-slate-800">
                      ₹{Number(row.total_fee).toFixed(2)}
                    </td>
                    <td className="p-3 text-right font-mono font-semibold text-emerald-700">
                      ₹{Number(row.paid_amount).toFixed(2)}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-rose-700">
                      ₹{Number(row.due_amount).toFixed(2)}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSendSingleWhatsApp(row)}
                          title="Send WhatsApp Due Reminder"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-bold shadow-xs cursor-pointer transition-colors"
                        >
                          <MessageSquare size={12} />
                          <span>Send</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintNotices([row])}
                          title="Print Fee Due Notice"
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-2.5 py-1 text-[11px] font-bold shadow-xs cursor-pointer transition-colors"
                        >
                          <FileWarning size={12} />
                          <span>Notice</span>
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
    </div>
  );
}