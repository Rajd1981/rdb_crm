import React, { useState, useEffect } from "react";
import {
  CreditCard,
  Search,
  Printer,
  Calendar,
  Layers,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Receipt,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  User,
  Phone,
  Clock,
  ArrowRight,
  ShieldCheck,
  Bus,
  Home
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function StudentFeeReport({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Search State
  const [searchTerm, setSearchTerm] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(null);

  // Report Data
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Expanded Receipt Item Accordion
  const [expandedReceiptId, setExpandedReceiptId] = useState(null);

  // Autocomplete Student Search
  useEffect(() => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await fetch(
          `${API_BASE_URL}/student_fee_report.php?action=search_students&term=${encodeURIComponent(
            searchTerm
          )}&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": String(sessionId) } }
        );
        const d = await res.json();
        if (d.status === "success") {
          setSearchResults(d.data || []);
        }
      } catch {
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [searchTerm, branchId, sessionId]);

  // Load Detailed Statement
  const fetchStudentStatement = async (sid) => {
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });
      setSelectedStudentId(sid);
      setSearchResults([]);

      const res = await fetch(
        `${API_BASE_URL}/student_fee_report.php?action=report&student_id=${sid}&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const d = await res.json();

      if (d.status === "success") {
        setReportData(d);
      } else {
        setFeedback({ type: "error", message: d.message || "Could not retrieve fee statement." });
      }
    } catch {
      setFeedback({ type: "error", message: "Server connection failed." });
    } finally {
      setLoading(false);
    }
  };

  // Toggle itemized receipt details
  const toggleReceiptDetails = (pid) => {
    setExpandedReceiptId(expandedReceiptId === pid ? null : pid);
  };

  // A4 Landscape Print Dossier with Dynamic Facility Rules
  const handlePrintDossier = () => {
    if (!reportData) return;

    const printWin = window.open("", "_blank", "width=1350,height=850");
    if (!printWin) {
      alert("Please allow pop-ups to open the Print Statement.");
      return;
    }

    const { student, financial_summary, monthly_schedule, payments_history, branch_details } = reportData;

    const schoolHeaderImg = branch_details?.school_header
      ? `${API_BASE_URL}/${branch_details.school_header}`
      : "";
    const schoolLogoImg = branch_details?.school_logo
      ? `${API_BASE_URL}/${branch_details.school_logo}`
      : "";
    const branchName = branch_details?.branch_name || "R.D.B. ACADEMY";
    const sessionLabel = activeSession?.session_name || "2026-27";

    // Detect if student ever used Transport or Hostel across monthly schedule
    const hasTransportHistory = monthly_schedule.some((m) => m.transport > 0);
    const hasHostelHistory = monthly_schedule.some((m) => m.hostel > 0);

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
        <title>Fee_Statement_${student.reg_no}_${student.name}</title>
        <style>
          @page { size: A4 landscape; margin: 6mm 8mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body { margin: 0; padding: 0; font-family: 'Segoe UI', Arial, sans-serif; color: #000; font-size: 8pt; line-height: 1.3; }
          .page-frame { border: 2px solid #17264A; padding: 8px 10px; background: #fff; }
          .school-header-img { width: 100%; margin: 0 auto 4px; display: block; max-height: 90px; }
          .header-box { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #17264A; padding-bottom: 4px; margin-bottom: 6px; }
          .header-title h1 { margin: 0; font-size: 20pt; text-transform: uppercase; color: #17264A; text-align: center; }
          .header-title p { margin: 2px 0 0; text-align: center; font-size: 8.5pt; font-weight: bold; }
          
          .meta-strip { display: flex; justify-content: space-between; align-items: center; margin: 4px 0 6px; }
          .badge { border: 1.5px solid #17264A; padding: 3px 10px; font-weight: bold; font-size: 9pt; background: #DCE6F1; }

          .bio-table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
          .bio-table td { border: 1px solid #17264A; padding: 4px 6px; font-size: 7.5pt; }
          .bio-table td b { color: #17264A; }

          .kpi-row { display: flex; gap: 8px; margin-bottom: 6px; }
          .kpi-card { flex: 1; border: 1px solid #17264A; padding: 4px 8px; text-align: center; background: #F8FAFC; }
          .kpi-card span { font-size: 7pt; text-transform: uppercase; font-weight: bold; color: #555; display: block; }
          .kpi-card b { font-size: 10.5pt; font-family: monospace; color: #000; }

          .section-heading { font-weight: bold; font-size: 8.5pt; text-transform: uppercase; background: #17264A; color: #fff; padding: 3px 6px; margin: 6px 0 3px; }

          .data-table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
          .data-table th { background: #DCE6F1; border: 1px solid #17264A; padding: 4px; font-size: 7pt; text-align: left; }
          .data-table td { border: 1px solid #17264A; padding: 3px 4px; font-size: 7pt; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .font-mono { font-family: monospace; }

          .footer-strip { display: flex; justify-content: space-between; font-size: 6.5pt; color: #444; border-top: 1px solid #17264A; padding-top: 4px; margin-top: 6px; }
        </style>
      </head>
      <body>
        <div class="page-frame">
          ${
            schoolHeaderImg
              ? `<img src="${schoolHeaderImg}" class="school-header-img" alt="Header" />`
              : `
              <div class="header-box">
                ${schoolLogoImg ? `<img src="${schoolLogoImg}" style="height:55px; width:55px; object-fit:contain;" />` : "<div></div>"}
                <div class="header-title">
                  <h1>${branchName}</h1>
                  <p>Comprehensive Student Fee Dossier &amp; Payment Statement</p>
                  <small style="display:block; text-align:center;">${branch_details?.branch_details || branch_details?.branch_slogan || ""}</small>
                </div>
                ${schoolLogoImg ? `<img src="${schoolLogoImg}" style="height:55px; width:55px; object-fit:contain;" />` : "<div></div>"}
              </div>
            `
          }

          <div class="meta-strip">
            <span class="badge">STUDENT FEE STATEMENT &amp; ACCOUNT LEDGER</span>
            <b>Academic Session: ${sessionLabel}</b>
          </div>

          <!-- Student Demographic Card -->
          <table class="bio-table">
            <tr>
              <td style="width:25%;"><b>Reg No:</b> ${student.reg_no}</td>
              <td style="width:25%;"><b>Scholar SR:</b> ${student.sr_no}</td>
              <td style="width:25%;"><b>UID:</b> ${student.uid}</td>
              <td style="width:25%;"><b>Admission No:</b> ${student.admission_no}</td>
            </tr>
            <tr>
              <td><b>Student Name:</b> ${student.name.toUpperCase()}</td>
              <td><b>Father's Name:</b> ${student.father_name.toUpperCase()}</td>
              <td><b>Class &amp; Sec:</b> ${student.class_name} ${student.section_name ? `(${student.section_name})` : ""}</td>
              <td><b>Roll No:</b> ${student.roll_no}</td>
            </tr>
            <tr>
              <td><b>Contact Mobile:</b> ${student.contact}</td>
              <td><b>Current Transport Mode:</b> ${student.transport}</td>
              <td colspan="2"><b>Residential Address:</b> ${student.address}</td>
            </tr>
          </table>

          <!-- Financial Snapshot KPIs -->
          <div class="kpi-row">
            <div class="kpi-card">
              <span>Total Session Expected</span>
              <b>&#8377;${financial_summary.session_fee_expected.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</b>
            </div>
            <div class="kpi-card">
              <span>Carried Previous Dues</span>
              <b>&#8377;${financial_summary.previous_session_due.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</b>
            </div>
            <div class="kpi-card">
              <span>Discounts Granted</span>
              <b style="color:#2563EB;">&#8377;${financial_summary.total_discount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</b>
            </div>
            <div class="kpi-card">
              <span>Total Amount Paid</span>
              <b style="color:#047857;">&#8377;${financial_summary.total_paid.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</b>
            </div>
            <div class="kpi-card" style="background:#FFF5F5;">
              <span>Net Outstanding Balance</span>
              <b style="color:#B91C1C;">&#8377;${financial_summary.outstanding_due.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</b>
            </div>
          </div>

          <!-- Chronological Payment Register -->
          <div class="section-heading">Fee Receipts &amp; Realized Payment Transactions</div>
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:14%;">Receipt No</th>
                <th style="width:10%;">Date</th>
                <th style="width:8%;">Mode</th>
                <th style="width:12%;">Txn Ref</th>
                <th style="width:26%;">Months Covered</th>
                <th style="width:10%;" class="text-right">Gross</th>
                <th style="width:10%;" class="text-right">Discount</th>
                <th style="width:10%;" class="text-right">Paid Amount</th>
              </tr>
            </thead>
            <tbody>
              ${
                payments_history.length === 0
                  ? `<tr><td colspan="8" class="text-center">No payment transactions recorded for this session.</td></tr>`
                  : payments_history
                      .map(
                        (p) => `
                <tr>
                  <td class="font-mono"><b>${p.receipt_no}</b></td>
                  <td>${p.payment_date}</td>
                  <td>${p.payment_mode}</td>
                  <td class="font-mono">${p.transaction_ref || "—"}</td>
                  <td>${p.months_covered || "Dues Clearance"}</td>
                  <td class="text-right font-mono">&#8377;${Number(p.gross_amount).toFixed(2)}</td>
                  <td class="text-right font-mono" style="color:#2563EB;">&#8377;${Number(p.discount_amount).toFixed(2)}</td>
                  <td class="text-right font-mono" style="font-weight:bold; color:#047857;">&#8377;${Number(p.paid_amount).toFixed(2)}</td>
                </tr>
              `
                      )
                      .join("")
              }
            </tbody>
          </table>

          <!-- Monthly Academic Schedule (Facility columns render dynamically based on utilization) -->
          <div class="section-heading">Academic Year Monthly Billing Schedule</div>
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:15%;">Month</th>
                <th class="text-right">Tuition Fee</th>
                ${hasTransportHistory ? `<th class="text-right">Bus Transport</th>` : ""}
                ${hasHostelHistory ? `<th class="text-right">Hostel Accommodation</th>` : ""}
                <th style="width:15%;" class="text-right">Total Payable</th>
                <th style="width:10%;" class="text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              ${monthly_schedule
                .map(
                  (m) => `
                <tr>
                  <td><b>${m.month_label}</b></td>
                  <td class="text-right font-mono">&#8377;${m.tuition.toFixed(2)}</td>${hasTransportHistory ? `<td class="text-right font-mono">&#8377;${m.transport.toFixed(2)}</td>` : ""}
                  ${hasHostelHistory ? `<td class="text-right font-mono">&#8377;${m.hostel.toFixed(2)}</td>` : ""}
                  <td class="text-right font-mono"><b>&#8377;${m.month_total.toFixed(2)}</b></td>
                  <td class="text-center font-bold" style="color: ${m.is_paid ? "#047857" : "#B91C1C"};">
                    ${m.is_paid ? "PAID" : "UNPAID"}
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>

          <div class="footer-strip">
            <span>Design By RDB Tech Team</span>
            <span>Printed on: ${formattedDate}</span>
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
    }, 700);
  };

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs max-w-6xl mx-auto">
      {/* Alert Notifications */}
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

      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <Receipt size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Student Fee Report &amp; Payment Dossier — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Complete chronological audit trail • Track receipts, monthly fee realization, facility changes, and outstanding balances
            </p>
          </div>
        </div>

        {reportData && (
          <button
            type="button"
            onClick={handlePrintDossier}
            className="flex items-center gap-1.5 rounded-xl bg-[#17264A] hover:bg-slate-800 text-white px-4 py-2 font-bold shadow-sm cursor-pointer transition-colors"
          >
            <Printer size={13} />
            <span>Print Report</span>
          </button>
        )}
      </div>

      {/* Student Search & Quick Lookup Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm relative">
        <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
          Search Student (Name, Registration No, UID, Admission No, or Mobile Phone)
        </label>
        <div className="relative">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Type student name or ID to load fee ledger..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-8 py-2 text-xs font-semibold outline-none focus:border-[#17264A] focus:bg-white"
          />
          {searching && <Loader2 size={14} className="animate-spin absolute right-3 top-2.5 text-slate-400" />}
        </div>

        {/* Autocomplete Dropdown */}
        {searchResults.length > 0 && (
          <div className="absolute left-3.5 right-3.5 top-16 z-20 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {searchResults.map((stu) => (
              <div
                key={stu.student_id}
                onClick={() => fetchStudentStatement(stu.student_id)}
                className="p-2.5 hover:bg-indigo-50/60 cursor-pointer flex items-center justify-between transition-colors"
              >
                <div>
                  <b className="text-slate-900 block uppercase">{stu.name}</b>
                  <span className="text-[10px] text-slate-500 font-mono">
                    Reg: <b>{stu.reg_no}</b> &middot; Class: <b>{stu.class_name} {stu.section_name ? `(${stu.section_name})` : ""}</b> &middot; Father: {stu.father_name}
                  </span>
                </div>
                <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded border border-slate-200">
                  Select
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400">
          <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
          <span>Compiling student account transactions...</span>
        </div>
      ) : reportData ? (
        <div className="space-y-4">
          {/* Student Profile Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-12 w-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                {reportData.student.photo ? (
                  <img
                    src={`${API_BASE_URL}/${reportData.student.photo}`}
                    alt="Student"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User size={22} className="text-slate-400" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 uppercase">{reportData.student.name}</h3>
                  <span className="rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[9.5px] font-mono font-bold text-indigo-800">
                    {reportData.student.uid}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[9.5px] font-bold text-slate-700">
                    {reportData.student.transport === "By Bus" && <Bus size={10} />}
                    {reportData.student.transport === "Hostel" && <Home size={10} />}
                    <span>{reportData.student.transport}</span>
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 space-x-3">
                  <span>Class: <b>{reportData.student.class_name} {reportData.student.section_name ? `(${reportData.student.section_name})` : ""}</b></span>
                  <span>Father: <b>{reportData.student.father_name}</b></span>
                  <span>Reg No: <b className="font-mono">{reportData.student.reg_no}</b></span>
                  <span>Contact: <b className="font-mono">{reportData.student.contact}</b></span>
                </div>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] text-slate-400 block uppercase font-bold">Academic Cycle</span>
              <b className="text-xs text-[#17264A]">{activeSession?.session_name || "2026-27"}</b>
            </div>
          </div>

          {/* 5 Financial Snapshot KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Session Fee</span>
              <b className="text-sm text-slate-900 font-mono">
                &#8377;{reportData.financial_summary.session_fee_expected.toFixed(2)}
              </b>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Previous Dues</span>
              <b className="text-sm text-amber-900 font-mono">
                &#8377;{reportData.financial_summary.previous_session_due.toFixed(2)}
              </b>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Discounts</span>
              <b className="text-sm text-indigo-700 font-mono">
                &#8377;{reportData.financial_summary.total_discount.toFixed(2)}
              </b>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 shadow-sm">
              <span className="text-[10px] text-emerald-800 uppercase font-bold block">Total Paid</span>
              <b className="text-sm text-emerald-950 font-mono">
                &#8377;{reportData.financial_summary.total_paid.toFixed(2)}
              </b>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3 shadow-sm">
              <span className="text-[10px] text-rose-800 uppercase font-bold block">Outstanding Balance</span>
              <b className="text-sm text-rose-950 font-mono">
                &#8377;{reportData.financial_summary.outstanding_due.toFixed(2)}
              </b>
            </div>
          </div>

          {/* Chronological Payment Receipts Section */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <b className="text-xs text-slate-900 flex items-center gap-1.5">
                <Receipt size={15} className="text-emerald-700" />
                <span>Payment Receipts &amp; Realized Collections ({reportData.payments_history.length})</span>
              </b>
              <span className="text-[10.5px] text-slate-500">Click a receipt to view itemized heads breakdown</span>
            </div>

            {reportData.payments_history.length === 0 ? (
              <div className="p-6 text-center text-slate-400">
                No fee payment transactions have been logged for this student yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {reportData.payments_history.map((pay) => {
                  const isExpanded = expandedReceiptId === pay.id;
                  return (
                    <div key={pay.id} className="py-2.5">
                      <div
                        onClick={() => toggleReceiptDetails(pay.id)}
                        className="flex flex-wrap items-center justify-between gap-2 p-2 hover:bg-slate-50 rounded-xl cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold">
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-900">{pay.receipt_no}</span>
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[9.5px] font-semibold text-slate-600">
                                {pay.payment_mode}
                              </span>
                              {pay.transaction_ref && (
                                <span className="font-mono text-[9.5px] text-slate-400">
                                  Ref: {pay.transaction_ref}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-500 font-medium">
                              Paid Date: <b>{pay.payment_date}</b> &middot; Covered:{" "}
                              <b className="text-indigo-950">{pay.months_covered || "Dues Payment"}</b>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-right">
                          <div>
                            <span className="text-[10px] text-slate-400 block font-bold">Amount Paid</span>
                            <b className="text-sm font-mono text-emerald-800">
                              &#8377;{Number(pay.paid_amount).toFixed(2)}
                            </b>
                          </div>

                          {pay.receipt_token && (
                            <a
                              href={`https://message.rdbacademyedu.in/receipt/${pay.receipt_token}`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100"
                            >
                              <ExternalLink size={11} />
                              <span>Receipt</span>
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Itemized Heads Dropdown Breakdown */}
                      {isExpanded && (
                        <div className="mt-2 ml-11 p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5 animate-in fade-in">
                          <b className="text-[10.5px] text-slate-700 block">Itemized Fee Heads:</b>
                          {pay.items && pay.items.length > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {pay.items.map((itm, i) => (
                                <div key={i} className="p-2 bg-white rounded-lg border border-slate-200">
                                  <span className="text-[9.5px] text-slate-400 block">{itm.item_name} ({itm.month})</span>
                                  <b className="text-xs font-mono text-slate-800">&#8377;{Number(itm.amount).toFixed(2)}</b>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[10.5px] text-slate-400 italic">No head breakdown available.</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Academic Year Monthly Schedule Grid */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <b className="text-xs text-slate-900 flex items-center gap-1.5">
                <Calendar size={15} className="text-[#17264A]" />
                <span>Monthly Billing Matrix (April to March)</span>
              </b>
              <span className="text-[10.5px] text-slate-500">Green chips denote cleared months</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {reportData.monthly_schedule.map((m) => (
                <div
                  key={m.month_key}
                  className={`p-2.5 rounded-xl border flex flex-col justify-between transition-all ${
                    m.is_paid
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                    <b className="text-xs text-slate-900">{m.month_label}</b>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                        m.is_paid
                          ? "bg-emerald-600 text-white"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {m.is_paid ? "PAID" : "UNPAID"}
                    </span>
                  </div>
                  <div className="mt-2 space-y-0.5 text-[10px]">
                    <div className="flex justify-between text-slate-500">
                      <span>Tuition:</span>
                      <span className="font-mono">&#8377;{m.tuition.toFixed(2)}</span>
                    </div>
                    {m.transport > 0 && (
                      <div className="flex justify-between text-indigo-700 font-semibold">
                        <span>Bus:</span>
                        <span className="font-mono">+&#8377;{m.transport.toFixed(2)}</span>
                      </div>
                    )}
                    {m.hostel > 0 && (
                      <div className="flex justify-between text-amber-700 font-semibold">
                        <span>Hostel:</span>
                        <span className="font-mono">+&#8377;{m.hostel.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-slate-800 pt-1 border-t border-slate-100">
                      <span>Total:</span>
                      <span className="font-mono">&#8377;{m.month_total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-400 space-y-2">
          <Search size={32} className="mx-auto text-slate-300" />
          <b className="text-xs text-slate-700 block">No Student Selected</b>
          <p className="text-[11px] max-w-sm mx-auto">
            Use the search box above to lookup any student by name, registration number, or UID to generate their complete fee report.
          </p>
        </div>
      )}
    </div>
  );
}