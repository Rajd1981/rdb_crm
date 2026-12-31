import React, { useState, useEffect } from "react";
import {
  DollarSign,
  Plus,
  Search,
  Calendar,
  Filter,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  ExternalLink,
  Trash2,
  X,
  CreditCard,
  Banknote,
  Globe
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ExpenseEntry({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Data states
  const [expenses, setExpenses] = useState([]);
  const [types, setTypes] = useState([]);
  const [totalExpense, setTotalExpense] = useState(0.0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Filter states
  const [fromDate, setFromDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0]
  );
  const [toDate, setToDate] = useState(new Date().toISOString().split("T")[0]);
  const [filterType, setFilterType] = useState("");
  const [search, setSearch] = useState("");

  // Modal / Form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({
    expense_type_id: "",
    amount: "",
    expense_date: new Date().toISOString().split("T")[0],
    payee_name: "",
    payment_mode: "Cash",
    transaction_ref: "",
    note: "",
    invoice_file: null
  });

  const loadExpenses = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/expense.php?action=list_expenses&branch_id=${branchId}&session_id=${sessionId}&from_date=${fromDate}&to_date=${toDate}&type_id=${filterType}`,
        { headers: { "X-Session-Id": String(sessionId) } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setExpenses(data.data || []);
        setTotalExpense(data.total_expense || 0.0);
        if (data.types) setTypes(data.types);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load expenses." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [branchId, sessionId, fromDate, toDate, filterType]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.expense_type_id || parseFloat(form.amount) <= 0 || !form.payee_name.trim()) {
      alert("Please select expense head, enter a valid amount and payee name.");
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "create_expense");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("expense_type_id", form.expense_type_id);
      formData.append("amount", form.amount);
      formData.append("expense_date", form.expense_date);
      formData.append("payee_name", form.payee_name);
      formData.append("payment_mode", form.payment_mode);
      formData.append("transaction_ref", form.transaction_ref);
      formData.append("note", form.note);
      formData.append("created_by", authUser.name || "Accountant");

      if (form.invoice_file) {
        formData.append("invoice_file", form.invoice_file);
      }

      const res = await fetch(`${API_BASE_URL}/expense.php`, {
        method: "POST",
        headers: { "X-Session-Id": String(sessionId) },
        body: formData
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowAddModal(false);
        setForm({
          expense_type_id: "",
          amount: "",
          expense_date: new Date().toISOString().split("T")[0],
          payee_name: "",
          payment_mode: "Cash",
          transaction_ref: "",
          note: "",
          invoice_file: null
        });
        loadExpenses();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to save expense voucher." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, voucher) => {
    if (!window.confirm(`Delete expense voucher '${voucher}'?`)) return;
    try {
      await fetch(`${API_BASE_URL}/expense.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Session-Id": String(sessionId) },
        body: JSON.stringify({ action: "delete_expense", id, branch_id: branchId })
      });
      setFeedback({ type: "success", message: "Voucher deleted successfully." });
      loadExpenses();
    } catch {
      setFeedback({ type: "error", message: "Failed to delete voucher." });
    }
  };

  const displayedExpenses = expenses.filter(
    (item) =>
      item.voucher_no?.toLowerCase().includes(search.toLowerCase()) ||
      item.type_name?.toLowerCase().includes(search.toLowerCase()) ||
      item.payee_name?.toLowerCase().includes(search.toLowerCase()) ||
      item.transaction_ref?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs max-w-6xl mx-auto">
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
            <DollarSign size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Expense Voucher &amp; Entry Desk — Session {activeSession?.session_name || "Current"}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Record school operating expenses, upload bills, and track payees
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 rounded-xl bg-[#17264A] text-white px-4 py-2 font-bold shadow hover:bg-slate-800 cursor-pointer transition-all"
        >
          <Plus size={14} />
          <span>New Expense Entry</span>
        </button>
      </div>

      {/* Filter Bar & Summary KPI */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-8 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="text-[10px] font-bold text-slate-600 block mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-600 block mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-600 block mb-1">Expense Head</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none"
            >
              <option value="">All Expense Heads</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.type_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-600 block mb-1">Quick Search</label>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
              <input
                type="text"
                placeholder="Voucher, Payee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-2 py-1.5 text-xs outline-none"
              />
            </div>
          </div>
        </div>

        <div className="md:col-span-4 rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-rose-800 uppercase block">Total Expenses In Period</span>
            <b className="text-lg font-mono font-bold text-rose-950">₹{totalExpense.toFixed(2)}</b>
          </div>
          <span className="rounded-full bg-rose-200/80 px-2.5 py-1 text-[10.5px] font-bold text-rose-900">
            {expenses.length} Vouchers
          </span>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F1F3F9] text-[10.5px] font-bold text-[#17264A]">
                <th className="p-3">Voucher No</th>
                <th className="p-3">Date</th>
                <th className="p-3">Expense Head</th>
                <th className="p-3">Payee Name</th>
                <th className="p-3">Mode &amp; Ref</th>
                <th className="p-3 text-right">Amount (₹)</th>
                <th className="p-3 text-center">Invoice</th>
                <th className="p-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-1 text-[#17264A]" />
                    <span>Loading expense vouchers...</span>
                  </td>
                </tr>
              ) : displayedExpenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">
                    No expense records found for this period.
                  </td>
                </tr>
              ) : (
                displayedExpenses.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-slate-900">{row.voucher_no}</td>
                    <td className="p-3 font-mono text-slate-600">{row.expense_date}</td>
                    <td className="p-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-800 border border-slate-200">
                        {row.type_name}
                      </span>
                    </td>
                    <td className="p-3 font-bold text-slate-900 uppercase">{row.payee_name}</td>
                    <td className="p-3">
                      <span className="font-semibold text-slate-800">{row.payment_mode}</span>
                      {row.transaction_ref && (
                        <span className="block font-mono text-[9.5px] text-slate-400">Ref: {row.transaction_ref}</span>
                      )}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-rose-700">
                      ₹{Number(row.amount).toFixed(2)}
                    </td>
                    <td className="p-3 text-center">
                      {row.invoice_file ? (
                        <a
                          href={`${API_BASE_URL}/${row.invoice_file}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-bold"
                        >
                          <FileText size={12} />
                          <span>View</span>
                        </a>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDelete(row.id, row.voucher_no)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create Expense Voucher */}
      {showAddModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
                <DollarSign size={16} className="text-[#17264A]" />
                Record School Expense Voucher
              </span>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Expense Head *</label>
                  <select
                    required
                    value={form.expense_type_id}
                    onChange={(e) => setForm({ ...form, expense_type_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#17264A]"
                  >
                    <option value="">Select Expense Head</option>
                    {types.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.type_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono font-bold text-slate-900 outline-none focus:border-[#17264A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={form.expense_date}
                    onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Payee Name *</label>
                  <input
                    type="text"
                    required
                    value={form.payee_name}
                    onChange={(e) => setForm({ ...form, payee_name: e.target.value })}
                    placeholder="Vendor / Staff / Shop Name"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none uppercase font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Payment Mode *</label>
                <div className="grid grid-cols-3 gap-2">
                  {["Cash", "UPI", "Bank Transfer"].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setForm({ ...form, payment_mode: mode })}
                      className={`py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        form.payment_mode === mode
                          ? "border-[#17264A] bg-[#17264A] text-white shadow-sm"
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {form.payment_mode !== "Cash" && (
                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-1">UTR / Reference No</label>
                  <input
                    type="text"
                    value={form.transaction_ref}
                    onChange={(e) => setForm({ ...form, transaction_ref: e.target.value })}
                    placeholder="12-digit transaction UTR"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono outline-none"
                  />
                </div>
              )}

              <div>
                <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                  Upload Invoice / Bill Receipt (.pdf, .jpg, .png)
                </label>
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => setForm({ ...form, invoice_file: e.target.files[0] })}
                  className="w-full rounded-xl border border-slate-200 p-1.5 text-[11px] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-100 file:font-semibold"
                />
              </div>

              <div>
                <label className="text-[10.5px] font-bold text-slate-700 block mb-1">Expense Remarks / Note</label>
                <textarea
                  rows={2}
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="Additional details..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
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
                  <span>Save Expense Voucher</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}