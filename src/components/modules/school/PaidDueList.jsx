import React, { useState, useEffect } from "react";
import {
  Receipt,
  Search,
  Printer,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Layers,
  DollarSign,
  TrendingUp,
  X,
  CreditCard
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function PaidDueList({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Dropdown Metadata
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [streams, setStreams] = useState([]);
  const [branchDetails, setBranchDetails] = useState({});

  // Filter States (No till month!)
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedStream, setSelectedStream] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Ledger Data & Summary
  const [paidList, setPaidList] = useState([]);
  const [summary, setSummary] = useState({
    total_paid_sum: 0,
    total_students_paid: 0
  });

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Load Metadata
  useEffect(() => {
    fetch(`${API_BASE_URL}/paid_due_list.php?action=get_metadata&branch_id=${branchId}`)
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

  // Load Paid List
  const fetchPaidList = async () => {
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });

      const url = `${API_BASE_URL}/paid_due_list.php?action=list&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClass}&section_id=${selectedSection}&stream_id=${selectedStream}`;
      const res = await fetch(url, { headers: { "X-Session-Id": String(sessionId) } });
      const d = await res.json();

      if (d.status === "success") {
        setPaidList(d.data || []);
        setSummary(d.summary || { total_paid_sum: 0, total_students_paid: 0 });
      } else {
        setFeedback({ type: "error", message: d.message || "Failed to load fee paid list." });
      }
    } catch {
      setFeedback({ type: "error", message: "Server connection failed while loading paid list." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaidList();
  }, [selectedClass, selectedSection, selectedStream]);

  // Sub-filter cascades
  const filteredSections = sections.filter(
    (s) => !selectedClass || String(s.class_id) === String(selectedClass)
  );
  const filteredStreams = streams.filter(
    (st) => !selectedClass || String(st.class_id) === String(selectedClass)
  );

  // Search filter and numeric SR sort
  const displayedList = paidList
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

  // Dedicated A4 Landscape Print Engine — styled to match the Fee Due List report
  const handlePrintPaidReport = () => {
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

    const branchName = branchDetails?.branch_name || branchDetails?.school_name || "SCHOOL NAME";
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
        <title>Student_Fee_Paid_Report_${classDisplay}_${sessionLabel}</title>
        <style>
          @page {
            size: A4 landscape; /* 297mm x 210mm */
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
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
            color: #000000;
            background: #ffffff;
            font-size: 12pt;
            line-height: 1.35;
          }

          /* Outer Framing container */
          .page-container {
            width: 100%;
            border: 2px solid #17264A;
            padding: 8px 10px 6px;
            background: #fff;
          }

          /* Top School Header */
          .school-header-img {
            width: 100%;
            object-fit: contain;
            display: block;
            margin: 0 auto 5px;
          }
          .custom-header-box {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 6px 10px 10px;
            margin-bottom: 6px;
            border-bottom: 3px solid #17264A;
          }
          .custom-header-box .logo-box {
            width: 80px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .custom-header-box .logo-box img {
            height: 74px;
            width: 74px;
            object-fit: contain;
          }
          .custom-header-box .center-title {
            text-align: center;
            flex: 1;
            padding: 0 10px;
          }
          .custom-header-box h1 {
            font-size: 30pt;
            font-weight: 900;
            letter-spacing: 1.5px;
            margin: 0;
            color: #17264A;
            text-transform: uppercase;
          }
          .custom-header-box p {
            margin: 4px 0 0;
            font-size: 13pt;
            font-weight: 700;
            color: #000000;
          }
          .custom-header-box .sub-slogan {
            font-size: 11pt;
            font-weight: 400;
            color: #333333;
            margin-top: 3px;
          }

          /* Title & Session Row */
          .report-meta-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin: 6px 0 5px;
          }
          .title-badge {
            border: 2px solid #17264A;
            color: #17264A;
            padding: 5px 16px;
            font-weight: 800;
            font-size: 14pt;
            letter-spacing: 0.5px;
          }
          .session-text {
            font-weight: 700;
            font-size: 13pt;
            color: #000000;
            border: 2px solid #17264A;
            padding: 5px 16px;
          }

          /* Criteria Grid Strip */
          .criteria-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 6px;
          }
          .criteria-table td {
            border: 1.5px solid #17264A;
            padding: 6px 10px;
            font-size: 12pt;
            color: #000000;
          }
          .criteria-table td b {
            color: #17264A;
          }

          /* Main Paid Ledger Table */
          .data-table {
            width: 100%;
            border-collapse: collapse;
            border: 2px solid #17264A;
          }
          .data-table th {
            background: #17264A;
            color: #ffffff;
            font-weight: 700;
            border: 1.5px solid #17264A;
            padding: 8px 6px;
            font-size: 11.5pt;
            text-align: left;
            text-transform: uppercase;
            letter-spacing: 0.3px;
          }
          .data-table td {
            border: 1.5px solid #17264A;
            padding: 7px 6px;
            font-size: 12pt;
            vertical-align: middle;
          }
          .data-table tbody tr:nth-child(even) {
            background: #f2f2f2;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .font-mono { font-family: 'Courier New', Courier, monospace; }
          .font-bold { font-weight: bold; }

          .paid-chip {
            display: inline-block;
            border: 1.5px solid #17264A;
            padding: 2px 6px;
            font-size: 11pt;
          }

          /* Summary Row */
          .summary-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
          }
          .summary-table td {
            border: 2px solid #17264A;
            padding: 8px 12px;
            font-size: 13pt;
            font-weight: 800;
          }
          .summary-table .label-cell {
            background: #17264A;
            color: #ffffff;
          }
          .summary-table .paid-cell {
            background: #ffffff;
            color: #000000;
            text-align: right;
            font-family: 'Courier New', Courier, monospace;
          }

          /* Footer Notice */
          .footer-note {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 10.5pt;
            color: #000000;
            margin-top: 8px;
            padding-top: 6px;
            border-top: 1.5px solid #17264A;
          }
          .credit-line {
            text-align: center;
            font-size: 10.5pt;
            color: #333333;
            margin-top: 4px;
            letter-spacing: 0.3px;
          }
          .credit-line b {
            color: #17264A;
            font-weight: 700;
          }
        </style>
      </head>
      <body>
        <div class="page-container">
          <!-- Institutional Header Image or Dual-Logo Fallback -->
          ${
            schoolHeaderImg
              ? `<img src="${schoolHeaderImg}" class="school-header-img" alt="School Header" />`
              : `
              <div class="custom-header-box">
                <div class="logo-box">
                  ${schoolLogoImg ? `<img src="${schoolLogoImg}" alt="Logo" />` : ""}
                </div>
                <div class="center-title">
                  <h1>${branchName}</h1>
                  <p>An English Medium Co-Educational Institution &middot; <span>Residential</span></p>
                  <p class="sub-slogan">${branchDetails?.branch_details || branchDetails?.branch_slogan || "Mathiya Mahaval Mahuapatan Bazar Deoria"}</p>
                </div>
                <div class="logo-box">
                  ${schoolLogoImg ? `<img src="${schoolLogoImg}" alt="Logo" />` : ""}
                </div>
              </div>
            `
          }

          <!-- Report Title & Session Strip -->
          <div class="report-meta-bar">
            <div class="title-badge">STUDENT FEE PAID REPORT</div>
            <div class="session-text">Session : ${sessionLabel}</div>
          </div>

          <!-- Filter Criteria Grid Strip -->
          <table class="criteria-table">
            <tr>
              <td style="width: 25%;"><b>Shift :</b> General</td>
              <td style="width: 25%;"><b>Stream :</b> ${targetStreamName}</td>
              <td style="width: 30%;"><b>Class :</b> <span style="text-transform:uppercase;">${classDisplay}</span></td>
              <td style="width: 20%;"><b>Status :</b> Verified Realized Fees</td>
            </tr>
          </table>

          <!-- Main Paid Ledger Table (No Due Months, No Due Amount) -->
          <table class="data-table">
            <thead>
              <tr>
                <th style="width: 5%;" class="text-center">Reg No</th>
                <th style="width: 5%;" class="text-center">Sr No</th>
                <th style="width: 5%;" class="text-center">Roll No</th>
                <th style="width: 17%;">Student's Name</th>
                <th style="width: 16%;">Father's Name</th>
                <th style="width: 10%;" class="text-center">Contact No</th>
                <th style="width: 27%;">Paid Month(s) / Cleared Dues</th>
                <th style="width: 15%;" class="text-right">Total Paid Amount</th>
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
                  <td><span class="paid-chip">${row.paid_months}</span></td>
                  <td class="text-right font-mono font-bold">&#8377;${Number(row.paid_amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>

          <!-- Grand Summary Row -->
          <table class="summary-table">
            <tr>
              <td class="label-cell" style="width: 85%;">Total Realized Collection Amount (Selected Students : ${displayedList.length})</td>
              <td class="paid-cell" style="width: 15%;">&#8377;${summary.total_paid_sum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
          </table>

          <!-- Footer Audit Strip -->
          <div class="footer-note">
            <div>Scope : Paid Fee Collections &amp; Cleared Previous Session Dues</div>
            <div>Print Date &amp; Time - ${formattedDate}</div>
          </div>
          <div class="credit-line">Design by <b>RDB Tech Team</b></div>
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
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 text-white shadow-sm">
            <Receipt size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Student Fee Paid Due List — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Audited fee realization register • Tracks paid fee months, dues payments, and prints institutional collection reports
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={displayedList.length === 0}
          onClick={handlePrintPaidReport}
          className="flex items-center gap-1.5 rounded-xl bg-[#17264A] hover:bg-slate-800 text-white px-4 py-2 font-bold shadow-sm cursor-pointer disabled:opacity-50 transition-colors"
        >
          <Printer size={13} />
          <span>Print List</span>
        </button>
      </div>

      {/* Filter Bar (No Till Month) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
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
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
            <Layers size={18} />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">Students with Paid Fee</span>
            <b className="text-sm text-slate-900">{summary.total_students_paid} Students</b>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 shadow-sm flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-emerald-200/80 flex items-center justify-center text-emerald-800">
            <TrendingUp size={18} />
          </div>
          <div>
            <span className="text-[10px] text-emerald-800 font-bold uppercase block">Total Realized Collection</span>
            <b className="text-sm text-emerald-950 font-mono">₹{summary.total_paid_sum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
          </div>
        </div>
      </div>

      {/* Main Table */}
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
                <th className="p-3">Paid Months / Cleared Dues</th>
                <th className="p-3 text-right">Paid Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Loading realized fee collections...</span>
                  </td>
                </tr>
              ) : displayedList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    No student payment records found for the selected criteria.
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
                      <span className="text-[10px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {row.paid_months}
                      </span>
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-emerald-700 text-sm">
                      ₹{Number(row.paid_amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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