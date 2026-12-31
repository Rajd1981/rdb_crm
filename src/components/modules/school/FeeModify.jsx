import React, { useState, useEffect } from "react";
import {
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Receipt,
  Printer,
  Edit,
  Trash2,
  Lock,
  X,
  AlertTriangle,
  CalendarCheck
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";
import { ReceiptSheet, printReceipt } from "./ReceiptPrint";

const ACADEMIC_MONTHS = [
  { key: "apr", name: "Apr" },
  { key: "may", name: "May" },
  { key: "jun", name: "Jun" },
  { key: "jul", name: "Jul" },
  { key: "aug", name: "Aug" },
  { key: "sep", name: "Sep" },
  { key: "oct", name: "Oct" },
  { key: "nov", name: "Nov" },
  { key: "dec_m", name: "Dec" },
  { key: "jan", name: "Jan" },
  { key: "feb", name: "Feb" },
  { key: "mar", name: "Mar" }
];

function convertNumberToWords(num) {
  const a = [
    "", "one ", "two ", "three ", "four ", "five ", "six ", "seven ", "eight ", "nine ", "ten ",
    "eleven ", "twelve ", "thirteen ", "fourteen ", "fifteen ", "sixteen ", "seventeen ", "eighteen ", "nineteen "
  ];
  const b = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

  num = Math.floor(Number(num) || 0);
  if (num === 0) return "zero rupees only.";
  if (num.toString().length > 9) return "overflow";

  const n = ("000000000" + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return "";
  let str = "";
  str += Number(n[1]) !== 0 ? (a[Number(n[1])] || b[n[1][0]] + " " + a[n[1][1]]) + "crore " : "";
  str += Number(n[2]) !== 0 ? (a[Number(n[2])] || b[n[2][0]] + " " + a[n[2][1]]) + "lakh " : "";
  str += Number(n[3]) !== 0 ? (a[Number(n[3])] || b[n[3][0]] + " " + a[n[3][1]]) + "thousand " : "";
  str += Number(n[4]) !== 0 ? (a[Number(n[4])] || b[n[4][0]] + " " + a[n[4][1]]) + "hundred " : "";
  str += Number(n[5]) !== 0 ? ((str !== "" ? "and " : "") + (a[Number(n[5])] || b[n[5][0]] + " " + a[n[5][1]])) : "";
  return str.trim() + " rupees only.";
}

export default function FeeModify({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [permissions, setPermissions] = useState({ can_edit: 0, can_delete: 0 });
  const [branchDetails, setBranchDetails] = useState(null);

  // Modal States
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    paid_amount: "",
    discount_amount: "",
    payment_mode: "Cash",
    transaction_ref: "",
    discount_reason: ""
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [receiptPrintTarget, setReceiptPrintTarget] = useState(null);

  const loadPayments = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/fee_modify.php?action=list&branch_id=${branchId}&session_id=${sessionId}&user_id=${authUser.id || 0}&term=${encodeURIComponent(searchTerm)}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setRecords(data.data || []);
        if (data.permissions) setPermissions(data.permissions);
        if (data.branch_details) setBranchDetails(data.branch_details);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to connect to fee modification API." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, [branchId, sessionId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPayments();
    }, 280);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleOpenEdit = (item) => {
    if (!item.is_editable) {
      alert("Modification Locked: Transactions can only be modified on the same calendar day before 11:59:59 PM.");
      return;
    }
    setEditTarget(item);
    setEditForm({
      paid_amount: item.paid_amount,
      discount_amount: item.discount_amount,
      payment_mode: item.payment_mode,
      transaction_ref: item.transaction_ref || "",
      discount_reason: item.discount_reason || ""
    });
  };

  const handleUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "update_payment");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);
      formData.append("payment_id", editTarget.id);
      formData.append("paid_amount", editForm.paid_amount);
      formData.append("discount_amount", editForm.discount_amount);
      formData.append("payment_mode", editForm.payment_mode);
      formData.append("transaction_ref", editForm.transaction_ref);
      formData.append("discount_reason", editForm.discount_reason);

      const res = await fetch(`${API_BASE_URL}/fee_modify.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setEditTarget(null);
        loadPayments();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to update fee record." });
    } finally {
      setSubmitting(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "delete_payment");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);
      formData.append("payment_id", deleteTarget.id);

      const res = await fetch(`${API_BASE_URL}/fee_modify.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setDeleteTarget(null);
        loadPayments();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to delete fee transaction." });
    } finally {
      setSubmitting(false);
    }
  };

  // Open identical 2-UP A4 Side-by-Side Printable Receipt Modal
  const handleOpenPrint = (item) => {
    setReceiptPrintTarget({
      ...item,
      selected_months: item.selected_months || [],
      head_totals: item.head_totals || {},
      due_fee: item.due_amount || 0.00,
      amount_in_words: convertNumberToWords(item.paid_amount),
      current_time: new Date(item.created_at || Date.now()).toLocaleTimeString("en-GB")
    });
  };

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1 text-slate-800 font-sans">
      {/* Alert Feedback Banner */}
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

      {/* Top Search & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-2.5 text-slate-400" size={14} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Receipt No, Student Name, UID, Phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-1.5 text-xs text-slate-800 outline-none focus:border-slate-800"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Total: {records.length}</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 border border-emerald-200">
            <CalendarCheck size={12} className="text-emerald-600" /> Active Session: {activeSession?.session_name || "N/A"}
          </span>
        </div>
      </div>

      {/* Main Transactions Grid */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3">Receipt No</th>
                <th className="py-2.5 px-3">Payment Date</th>
                <th className="py-2.5 px-3">Student Name</th>
                <th className="py-2.5 px-3">Months Covered</th>
                <th className="py-2.5 px-3 text-right">Gross</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Due Balance</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#151b28]" />
                    <span>Loading fee transactions...</span>
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No fee payment records found.
                  </td>
                </tr>
              ) : (
                records.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {row.receipt_no}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {row.payment_date}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-800">{row.student?.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {row.student?.uid} • {row.student?.class_name}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 uppercase text-[10.5px]">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                        {row.months_covered === "DUE_CLEARANCE" ? "Due Clearance" : row.months_covered}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold">
                      ₹{Number(row.gross_amount).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                      ₹{Number(row.paid_amount).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                      ₹{Number(row.due_amount).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {row.is_editable ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={10} /> Editable For Now
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500 border border-slate-200">
                          <Lock size={10} /> Locked 
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {/* Print Button */}
                        <button
                          type="button"
                          onClick={() => handleOpenPrint(row)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                          title="Print Receipt"
                        >
                          <Printer size={13} />
                        </button>

                        {/* Edit Button */}
                        {Boolean(permissions.can_edit) && (
                          <button
                            type="button"
                            disabled={!row.is_editable}
                            onClick={() => handleOpenEdit(row)}
                            className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                              row.is_editable
                                ? "text-indigo-600 hover:bg-indigo-50"
                                : "text-slate-300 opacity-40 cursor-not-allowed"
                            }`}
                            title={row.is_editable ? "Edit Fee Entry" : "Locked: Can only be edited on the same day"}
                          >
                            <Edit size={13} />
                          </button>
                        )}

                        {/* Delete Button */}
                        {Boolean(permissions.can_delete) && (
                          <button
                            type="button"
                            disabled={!row.is_editable}
                            onClick={() => setDeleteTarget(row)}
                            className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                              row.is_editable
                                ? "text-rose-600 hover:bg-rose-50"
                                : "text-slate-300 opacity-40 cursor-not-allowed"
                            }`}
                            title={row.is_editable ? "Delete Fee Entry" : "Locked: Can only be deleted on the same day"}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 1. Modal: Edit Fee Payment                                */}
      {/* ========================================================= */}
      {editTarget && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-xs font-bold text-slate-800">Edit Fee Payment (Same-Day Window)</h3>
                <p className="text-[11px] font-mono text-slate-400">
                  {editTarget.receipt_no} • {editTarget.student?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Gross Payable (Read-only)</label>
                <input
                  type="text"
                  readOnly
                  value={`₹${Number(editTarget.gross_amount).toFixed(2)}`}
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 font-mono font-bold text-slate-600 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600">Discount Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editForm.discount_amount}
                  onChange={(e) => setEditForm({ ...editForm, discount_amount: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none focus:border-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600">Paid Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editForm.paid_amount}
                  onChange={(e) => setEditForm({ ...editForm, paid_amount: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono font-bold text-slate-900 outline-none focus:border-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600">Payment Mode</label>
                <select
                  value={editForm.payment_mode}
                  onChange={(e) => setEditForm({ ...editForm, payment_mode: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 outline-none"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Online Payment">Online Payment</option>
                </select>
              </div>

              {editForm.payment_mode !== "Cash" && (
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Transaction UTR / Ref</label>
                  <input
                    type="text"
                    value={editForm.transaction_ref}
                    onChange={(e) => setEditForm({ ...editForm, transaction_ref: e.target.value })}
                    placeholder="Enter Reference Number"
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-slate-600">Modification / Discount Note</label>
                <input
                  type="text"
                  value={editForm.discount_reason}
                  onChange={(e) => setEditForm({ ...editForm, discount_reason: e.target.value })}
                  placeholder="Reason for change..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. Modal: Delete Payment Confirmation                     */}
      {/* ========================================================= */}
      {deleteTarget && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-rose-100 bg-white p-5 shadow-2xl text-center space-y-3.5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <AlertTriangle size={24} />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900">Delete Fee Payment?</h4>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete receipt <b>{deleteTarget.receipt_no}</b> (₹{Number(deleteTarget.paid_amount).toFixed(2)}) for <b>{deleteTarget.student?.name}</b>?
              </p>
              <p className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-lg mt-2">
                Deleting this will re-open the covered months ({deleteTarget.months_covered}) for new billing.
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDelete}
                disabled={submitting}
                className="flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 size={13} className="animate-spin" />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. Modal: 2-UP A4 Side-by-Side Printable Receipt Modal   */}
      {/* ========================================================= */}
      {receiptPrintTarget && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-full">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Receipt size={14} /> Fee Receipt Preview ({receiptPrintTarget.receipt_no})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => printReceipt(`Fee Receipt - ${receiptPrintTarget.receipt_no}`)}
                  className="flex items-center gap-1 bg-[#151b28] text-white px-3.5 py-1.5 rounded-xl text-xs font-bold hover:bg-slate-800 cursor-pointer shadow-sm"
                >
                  <Printer size={13} /> Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptPrintTarget(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* A4 sheet: Student Copy + School Copy rendered identically to FeePayment */}
            <div className="p-4 overflow-auto bg-slate-100 flex justify-center">
              <ReceiptSheet
                data={receiptPrintTarget}
                branchDetails={branchDetails}
                authUser={authUser}
                activeSession={activeSession}
                apiBaseUrl={API_BASE_URL}
                months={ACADEMIC_MONTHS}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}