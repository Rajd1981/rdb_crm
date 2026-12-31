import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Ban,
  Search,
  Plus,
  Printer,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
  X,
  FileText,
  AlertTriangle,
  RotateCcw,
  Clock,
  ShieldAlert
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

export default function StudentRustication({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Issue Dialog States
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [studentSearchTerm, setStudentSearchTerm] = useState("");
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [candidateList, setCandidateList] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);

  const [issueForm, setIssueForm] = useState({
    rustication_type: "Temporary",
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
    reason: "Gross indiscipline / Violation of institution code of conduct",
    incident_details: ""
  });
  const [orderFile, setOrderFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Revoke Dialog State
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState("Disciplinary probation completed / Written apology accepted");
  const [revoking, setRevoking] = useState(false);

  const loadRecords = async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/student_rustication.php?action=list&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const d = await res.json();
      if (d.status === "success") {
        setRecords(d.data || []);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load rustication records." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, [branchId, sessionId]);

  // Live Student Search
  useEffect(() => {
    if (!studentSearchTerm.trim()) {
      setCandidateList([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingStudents(true);
      try {
        const res = await fetch(
          `${API_BASE_URL}/student_rustication.php?action=search_students&term=${encodeURIComponent(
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
  };

  const handleIssueSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCandidate) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "issue_rustication");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("student_id", selectedCandidate.student_id);
      formData.append("scholar_id", selectedCandidate.scholar_id || "");
      formData.append("class_id", selectedCandidate.class_id);
      formData.append("rustication_type", issueForm.rustication_type);
      formData.append("start_date", issueForm.start_date);
      formData.append("end_date", issueForm.rustication_type === "Temporary" ? issueForm.end_date : "");
      formData.append("reason", issueForm.reason);
      formData.append("incident_details", issueForm.incident_details);
      formData.append("issued_by", authUser.name || "Principal");
      if (orderFile) formData.append("order_doc", orderFile);

      const res = await fetch(`${API_BASE_URL}/student_rustication.php`, {
        method: "POST",
        headers: { "X-Session-Id": String(sessionId) },
        body: formData
      });

      const d = await res.json();
      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
        setShowIssueModal(false);
        setSelectedCandidate(null);
        setStudentSearchTerm("");
        setOrderFile(null);
        loadRecords();
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to issue rustication order." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRevoke = async (e) => {
    e.preventDefault();
    if (!revokeTarget) return;

    try {
      setRevoking(true);
      const formData = new FormData();
      formData.append("action", "revoke_rustication");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("id", revokeTarget.id);
      formData.append("revocation_reason", revokeReason);
      formData.append("revoked_by", authUser.name || "Principal");

      const res = await fetch(`${API_BASE_URL}/student_rustication.php`, {
        method: "POST",
        headers: { "X-Session-Id": String(sessionId) },
        body: formData
      });

      const d = await res.json();
      if (d.status === "success") {
        setFeedback({ type: "success", message: d.message });
        setRevokeTarget(null);
        loadRecords();
      } else {
        setFeedback({ type: "error", message: d.message });
      }
    } catch {
      alert("Error revoking rustication.");
    } finally {
      setRevoking(false);
    }
  };

  // Official Notice Print Engine
  const handlePrintOrder = async (id) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/student_rustication.php?action=get_notice_dossier&id=${id}&branch_id=${branchId}&session_id=${sessionId}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status !== "success") {
        alert(data.message || "Failed to load order dossier.");
        return;
      }

      const { rustication, student, scholar, branch_details, class_name } = data;

      const printWin = window.open("", "_blank", "width=900,height=1100");
      if (!printWin) {
        alert("Please enable pop-ups in your browser to print the Disciplinary Notice.");
        return;
      }

      const logoUrl = branch_details?.school_logo ? `${API_BASE_URL}/${branch_details.school_logo}` : "";
      const principalSignUrl = branch_details?.principal_sign ? `${API_BASE_URL}/${branch_details.principal_sign}` : "";

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8" />
          <title>Rustication_Order_${rustication.order_no}_${student.name}</title>
          <style>
            @page { size: A4 portrait; margin: 15mm 18mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            body { font-family: 'Times New Roman', Times, serif; color: #111; line-height: 1.6; font-size: 11pt; }
            .header-top { text-align: center; border-bottom: 2px solid #991b1b; padding-bottom: 8px; margin-bottom: 15px; }
            .school-logo { max-height: 70px; object-fit: contain; margin-bottom: 4px; }
            .school-name { font-size: 22pt; font-weight: bold; text-transform: uppercase; color: #17264A; margin: 0; }
            .school-sub { font-size: 9pt; color: #4B5563; margin: 2px 0; }
            .order-title { display: inline-block; background: #991b1b; color: #fff; font-family: Arial, sans-serif; font-size: 12pt; font-weight: bold; padding: 4px 22px; border-radius: 4px; margin-top: 8px; text-transform: uppercase; letter-spacing: 1px; }
            .meta-strip { display: flex; justify-content: space-between; border-bottom: 1px solid #CBD5E1; padding-bottom: 6px; margin-bottom: 15px; font-weight: bold; font-size: 10pt; }
            .content-body { text-align: justify; margin: 15px 0; font-size: 11pt; }
            .info-table { width: 100%; border-collapse: collapse; margin: 12px 0; }
            .info-table td { padding: 5px 8px; border: 1px solid #CBD5E1; }
            .info-table td.lbl { width: 35%; background: #F8FAFC; font-weight: bold; }
            .sign-strip { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 60px; padding-top: 10px; }
            .sign-box { text-align: center; width: 200px; }
            .sign-box img { max-height: 50px; display: block; margin: 0 auto 4px; }
            .sign-border { border-top: 1.5px solid #000; padding-top: 4px; font-weight: bold; font-size: 9pt; }
          </style>
        </head>
        <body>
          <div class="header-top">
            ${logoUrl ? `<img src="${logoUrl}" class="school-logo" alt="Logo" />` : ""}
            <h1 class="school-name">${branch_details?.branch_name || "R.D.B. ACADEMY"}</h1>
            <p class="school-sub">${branch_details?.branch_slogan || "Disciplinary Committee & Proctorial Board"}</p>
            <p class="school-sub" style="font-family:monospace;">UDISE: <b>${branch_details?.udise_code || "—"}</b> | AFFILIATION: <b>${branch_details?.affiliation_number || "—"}</b></p>
            <div class="order-title">OFFICIAL DISCIPLINARY SUSPENSION / RUSTICATION ORDER</div>
          </div>

          <div class="meta-strip">
            <span>Order No: <b style="font-family:monospace; color:#991b1b;">${rustication.order_no}</b></span>
            <span>Date: <b>${formatDate(rustication.start_date)}</b></span>
          </div>

          <div class="content-body">
            By the order of the Disciplinary Committee and Proctorial Board of <b>${branch_details?.branch_name || "the Institution"}</b>, notice is hereby served regarding the formal rustication / suspension of the student specified below:
          </div>

          <table class="info-table">
            <tr><td class="lbl">Student Name:</td><td><b style="text-transform:uppercase;">${student.name}</b></td></tr>
            <tr><td class="lbl">Father's Name:</td><td>${student.father_name || "—"}</td></tr>
            <tr><td class="lbl">Registration Number:</td><td style="font-family:monospace; font-weight:bold;">${student.reg_no}</td></tr>
            <tr><td class="lbl">Scholar SR Number:</td><td style="font-family:monospace;">${scholar?.sr_no || "—"}</td></tr>
            <tr><td class="lbl">Enrolled Class:</td><td>${class_name}</td></tr>
            <tr><td class="lbl">Rustication Category:</td><td><b style="color:#991b1b;">${rustication.rustication_type} Rustication</b></td></tr>
            <tr>
              <td class="lbl">Effective Period:</td>
              <td style="font-weight:bold; color:#991b1b;">
                ${
                  rustication.rustication_type === "Temporary"
                    ? `From ${formatDate(rustication.start_date)} to${formatDate(rustication.end_date)}`
                    : `Permanently Expelled (Effective ${formatDate(rustication.start_date)})`
                }
              </td>
            </tr>
            <tr><td class="lbl">Disciplinary Cause / Violation:</td><td>${rustication.reason}</td></tr>
            ${rustication.incident_details ? `<tr><td class="lbl">Committee Findings:</td><td>${rustication.incident_details}</td></tr>` : ""}
          </table>

          <div class="content-body">
            During this period of rustication, the student is strictly barred from entering the school campus, attending regular classes, and representing the institution in any academic or extracurricular activities. Any unauthorized presence will be treated as institutional trespass.
          </div>

          <div class="sign-strip">
            <div class="sign-box">
              <div class="sign-border">Convener, Disciplinary Board</div>
            </div>
            <div class="sign-box">
              ${principalSignUrl ? `<img src="${principalSignUrl}" alt="Sign" />` : ""}
              <div class="sign-border">Principal / Head of Institution</div>
              <small>${branch_details?.branch_name || "RDB Academy"}</small>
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
    } catch {
      alert("Error generating rustication print order.");
    }
  };

  const filteredRecords = records.filter(
    (r) =>
      r.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.order_no?.toLowerCase().includes(search.toLowerCase()) ||
      r.reg_no?.toLowerCase().includes(search.toLowerCase()) ||
      r.sr_no?.toLowerCase().includes(search.toLowerCase())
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
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-900 text-white shadow-sm">
            <Ban size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Student Disciplinary & Rustication Desk — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Manage Date-to-Date Suspensions • Automatic Scholar Audit Trail • Proctorial Board Print Orders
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
              placeholder="Search Student, Order No, Reg No..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-rose-900"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowIssueModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-rose-900 text-white px-4 py-2 font-bold shadow hover:bg-rose-950 transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Issue Rustication Order</span>
          </button>
        </div>
      </div>

      {/* Rustication Records Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-rose-50/70 text-[11px] font-bold text-rose-950">
                <th className="p-3">Order No</th>
                <th className="p-3">Student Name</th>
                <th className="p-3">Class</th>
                <th className="p-3">Reg No</th>
                <th className="p-3">Category</th>
                <th className="p-3">Effective Duration</th>
                <th className="p-3">Reason / Findings</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-rose-900" />
                    <span>Loading disciplinary records...</span>
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    No rustication orders issued in this session.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-rose-900">{row.order_no}</td>
                    <td className="p-3 font-bold text-slate-900 uppercase">{row.student_name}</td>
                    <td className="p-3 font-semibold text-slate-800">{row.class_name}</td>
                    <td className="p-3 font-mono font-bold text-slate-700">{row.reg_no}</td>
                    <td className="p-3">
                      <span className="font-semibold text-slate-800">{row.rustication_type}</span>
                    </td>
                    <td className="p-3 font-mono text-slate-700">
                      {row.rustication_type === "Temporary" ? (
                        <span>{formatDate(row.start_date)} → {formatDate(row.end_date)}</span>
                      ) : (
                        <span className="text-rose-700 font-bold">Permanently Expelled</span>
                      )}
                    </td>
                    <td className="p-3 text-slate-600 max-w-xs truncate">{row.reason}</td>
                    <td className="p-3">
                      {row.status === "Active" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                          <ShieldAlert size={11} /> Rusticated
                        </span>
                      ) : row.status === "Revoked" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200">
                          <RotateCcw size={11} /> Revoked Early
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-200">
                          <CheckCircle2 size={11} /> Completed
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {row.status === "Active" && (
                          <button
                            type="button"
                            onClick={() => {
                              setRevokeTarget(row);
                              setRevokeReason("Disciplinary probation completed / Written apology accepted");
                            }}
                            className="rounded-xl bg-slate-800 hover:bg-slate-900 text-white px-2.5 py-1 text-xs font-bold shadow-sm transition-colors cursor-pointer"
                          >
                            Revoke
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePrintOrder(row.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-900 hover:bg-rose-950 text-white px-3 py-1 text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <Printer size={12} />
                          <span>Print Order</span>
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

      {/* Modal 1: Issue Rustication Order */}
      {showIssueModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-rose-50/70">
                <span className="text-xs font-bold text-rose-950 flex items-center gap-2">
                  <Ban size={16} className="text-rose-700" />
                  Issue Disciplinary Rustication / Suspension Order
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
                    Search Student (Registration No / Name) *
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input
                      type="text"
                      value={studentSearchTerm}
                      onChange={(e) => setStudentSearchTerm(e.target.value)}
                      placeholder="Type registration number or name..."
                      className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-rose-900"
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
                          className="p-2.5 flex items-center justify-between hover:bg-rose-50/70 cursor-pointer transition-colors"
                        >
                          <div>
                            <b className="text-slate-900 block uppercase">{cand.name}</b>
                            <span className="text-[10px] text-slate-500 font-mono">
                              Reg: {cand.reg_no} • Class: {cand.class_name} • Status: {cand.current_status}
                            </span>
                          </div>
                          <span className="text-[10px] text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                            Select
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Candidate Bio Snapshot */}
                {selectedCandidate && (
                  <div className="p-3.5 bg-rose-50/60 border border-rose-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between border-b border-rose-100 pb-1">
                      <b className="text-rose-950 uppercase">{selectedCandidate.name}</b>
                      <span className="font-mono text-rose-700 font-bold">
                        Scholar SR: {selectedCandidate.sr_no}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                      <div><span className="text-slate-500 block">Father:</span><b>{selectedCandidate.father_name || "—"}</b></div>
                      <div><span className="text-slate-500 block">Class:</span><b>{selectedCandidate.class_name}</b></div>
                      <div><span className="text-slate-500 block">Registration No:</span><b className="font-mono">{selectedCandidate.reg_no}</b></div>
                    </div>
                  </div>
                )}

                {/* 3. Duration & Type Selection */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Rustication Type *</label>
                    <select
                      value={issueForm.rustication_type}
                      onChange={(e) => setIssueForm({ ...issueForm, rustication_type: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 outline-none font-bold"
                    >
                      <option value="Temporary">Temporary Suspension</option>
                      <option value="Permanent">Permanent Expulsion</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Start Date *</label>
                    <input
                      type="date"
                      required
                      value={issueForm.start_date}
                      onChange={(e) => setIssueForm({ ...issueForm, start_date: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none"
                    />
                  </div>

                  {issueForm.rustication_type === "Temporary" && (
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-700 block mb-1">End Date *</label>
                      <input
                        type="date"
                        required
                        value={issueForm.end_date}
                        onChange={(e) => setIssueForm({ ...issueForm, end_date: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Disciplinary Reason *</label>
                  <input
                    type="text"
                    required
                    value={issueForm.reason}
                    onChange={(e) => setIssueForm({ ...issueForm, reason: e.target.value })}
                    placeholder="e.g. Physical altercation / Code of conduct breach"
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 outline-none font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Committee Findings & Remarks</label>
                  <textarea
                    rows={2}
                    value={issueForm.incident_details}
                    onChange={(e) => setIssueForm({ ...issueForm, incident_details: e.target.value })}
                    placeholder="Provide incident details and Disciplinary Committee meeting notes..."
                    className="w-full rounded-xl border border-slate-200 p-2.5 outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                    Attach Inquiry Report / Committee Notice (PDF / Image)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => setOrderFile(e.target.files[0] || null)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs"
                  />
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
                    className="flex items-center gap-1.5 rounded-xl bg-rose-900 text-white px-6 py-2 font-bold shadow hover:bg-rose-950 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <Loader2 size={13} className="animate-spin" />}
                    <span>Issue Rustication Order</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Modal 2: Revoke Rustication Early */}
      {revokeTarget &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <RotateCcw size={16} className="text-blue-700" />
                  Revoke Rustication & Restore Student
                </span>
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleConfirmRevoke} className="p-5 space-y-3.5 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <b className="text-slate-900 block uppercase">{revokeTarget.student_name}</b>
                  <div className="text-[10.5px] text-slate-500 font-mono">
                    Order: <b>{revokeTarget.order_no}</b> • Class: <b>{revokeTarget.class_name}</b>
                  </div>
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                    Revocation Justification / Order Reason *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-blue-700"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRevokeTarget(null)}
                    className="rounded-xl border border-slate-200 px-4 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={revoking}
                    className="flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-black text-white px-5 py-1.5 font-bold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {revoking && <Loader2 size={13} className="animate-spin" />}
                    <span>Confirm Revocation & Restore</span>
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