import React, { useState, useEffect } from "react";
import {
  UserPlus,
  Plus,
  Search,
  Phone,
  Coins,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Camera,
  Image as ImageIcon,
  Banknote,
  QrCode,
  CreditCard,
  X,
  UserCheck,
  Edit,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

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

export default function StudentEnquiry({ activeSession, onLaunchWindow }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  // Data States
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Permissions state from user role
  const [permissions, setPermissions] = useState({
    can_save: 1,
    can_edit: 0,
    can_delete: 0,
    can_back_date: 0,
    can_future_date: 0,
  });

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(null);
  const [showPayModal, setShowPayModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Metadata
  const [meta, setMeta] = useState({
    classes: [],
    categories: [],
    castes: [],
    fee_categories: [],
    next_enquiry_no: "ENQ-0001",
    branch_config: { prospectus_fee: "0.00", razorpay_key_id: "" },
    today: new Date().toISOString().split("T")[0],
  });

  // Form State
  const [submitting, setSubmitting] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [form, setForm] = useState({
    enquiry_date: new Date().toISOString().split("T")[0],
    student_name: "",
    father_name: "",
    mother_name: "",
    dob: "",
    class_id: "",
    category_id: "",
    caste_id: "",
    mobile_no: "",
    whatsapp_no: "",
    address: "",
    enquiry_type: "Information Only",
    payment_mode: "Cash",
    transaction_ref: "",
    fee_category_id: "",
    prospectus_fee: "0.00",
    valid_days: 30,
  });

  // Quick Pay State
  const [payForm, setPayForm] = useState({
    payment_mode: "Cash",
    transaction_ref: "",
    amount: "0.00",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [metaRes, enqRes] = await Promise.all([
        fetch(
          `${API_BASE_URL}/student_enquiry.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}&user_id=${authUser.id || 0}`
        ),
        fetch(
          `${API_BASE_URL}/student_enquiry.php?action=list&branch_id=${branchId}&session_id=${sessionId}&user_id=${authUser.id || 0}`
        ),
      ]);
      const metaData = await metaRes.json();
      const enqData = await enqRes.json();

      if (metaData.status === "success") {
        setMeta(metaData);
        if (metaData.permissions) setPermissions(metaData.permissions);
        setForm((prev) => ({
          ...prev,
          class_id: prev.class_id || metaData.classes[0]?.id || "",
          category_id: prev.category_id || metaData.categories[0]?.id || "",
          caste_id: prev.caste_id || metaData.castes[0]?.id || "",
          prospectus_fee: metaData.branch_config?.prospectus_fee || "0.00",
          fee_category_id: prev.fee_category_id || metaData.fee_categories[0]?.id || "",
          enquiry_date: metaData.today,
        }));
      }
      if (enqData.status === "success") {
        setEnquiries(enqData.data || []);
        if (enqData.permissions) setPermissions(enqData.permissions);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to connect to enquiry backend." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchId, sessionId]);

  // Razorpay Online Payment Flow
  const handleRazorpayOnline = async (amount, enquiryNo, onSuccessCallback) => {
    const isLoaded = await loadRazorpayScript();
    if (!isLoaded) {
      alert("Razorpay SDK failed to load. Check your internet connection.");
      return;
    }

    const numericAmount = parseFloat(amount || 0);
    if (numericAmount <= 0) {
      alert("Invalid fee amount for online payment.");
      return;
    }

    try {
      const orderData = new FormData();
      orderData.append("action", "create_razorpay_order");
      orderData.append("branch_id", branchId);
      orderData.append("session_id", sessionId);
      orderData.append("amount", numericAmount.toFixed(2));
      orderData.append("enquiry_no", enquiryNo);

      const res = await fetch(`${API_BASE_URL}/student_enquiry.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: orderData,
      });
      const data = await res.json();

      if (data.status !== "success" || !data.order_id) {
        alert(data.message || "Failed to create Razorpay payment order. Check branch Razorpay credentials.");
        return;
      }

      const options = {
        key: data.key_id,
        amount: data.amount,
        currency: "INR",
        name: "School Prospectus Fee",
        description: `Prospectus Payment for ${enquiryNo}`,
        order_id: data.order_id,
        handler: function (response) {
          if (response && response.razorpay_payment_id) {
            onSuccessCallback(response.razorpay_payment_id);
          } else {
            alert("Payment completed but no transaction reference was returned.");
          }
        },
        prefill: {
          name: form.student_name || "",
          contact: form.mobile_no || "",
        },
        theme: { color: "#151b28" },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.on("payment.failed", function (resp) {
        alert("Payment Failed: " + (resp.error?.description || "Transaction declined"));
      });
      paymentObject.open();
    } catch (err) {
      alert("Payment processing encountered an error: " + err.message);
    }
  };

  // Submit New Enquiry
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!form.student_name.trim() || !form.mobile_no.trim() || !form.class_id) {
      setFeedback({ type: "error", message: "Name, Mobile, and Class are required." });
      return;
    }

    if (
      form.enquiry_type === "Prospectus Paid" &&
      form.payment_mode === "Online Payment"
    ) {
      handleRazorpayOnline(form.prospectus_fee, meta.next_enquiry_no, (paymentId) => {
        executeSave(paymentId);
      });
      return;
    }

    executeSave(form.transaction_ref);
  };

  const executeSave = async (txnRef) => {
    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "create_enquiry");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);
      formData.append("created_by", authUser.name || authUser.uid || "Admin");

      Object.keys(form).forEach((k) => formData.append(k, form[k]));
      if (txnRef) formData.set("transaction_ref", txnRef);
      if (imageFile) formData.append("student_image_file", imageFile);

      const res = await fetch(`${API_BASE_URL}/student_enquiry.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowAddModal(false);
        setImageFile(null);
        setImagePreview(null);
        loadData();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Error submitting student enquiry." });
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Edit Enquiry
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!showEditModal) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "edit_enquiry");
      formData.append("enquiry_id", showEditModal.id);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);

      Object.keys(showEditModal).forEach((k) => {
        if (showEditModal[k] !== null && showEditModal[k] !== undefined) {
          formData.append(k, showEditModal[k]);
        }
      });
      if (imageFile) formData.append("student_image_file", imageFile);

      const res = await fetch(`${API_BASE_URL}/student_enquiry.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowEditModal(null);
        setImageFile(null);
        setImagePreview(null);
        loadData();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Error updating student enquiry." });
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Soft Delete to Recycle Bin
  const executeDelete = async () => {
    if (!deleteTarget) return;

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "delete_enquiry");
      formData.append("enquiry_id", deleteTarget.id);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("user_id", authUser.id || 0);
      formData.append("deleted_by", authUser.name || authUser.uid || "Admin");

      const res = await fetch(`${API_BASE_URL}/student_enquiry.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setDeleteTarget(null);
        loadData();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Error deleting enquiry." });
    } finally {
      setSubmitting(false);
    }
  };

  // Process Payment for Unpaid Record
  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!showPayModal) return;

    if (payForm.payment_mode === "Online Payment") {
      handleRazorpayOnline(payForm.amount, showPayModal.enquiry_no, async (paymentId) => {
        await executePayUpdate(paymentId);
      });
      return;
    }

    await executePayUpdate(payForm.transaction_ref);
  };

  const executePayUpdate = async (txnRef) => {
    try {
      const formData = new FormData();
      formData.append("action", "pay_enquiry");
      formData.append("enquiry_id", showPayModal.id);
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("payment_mode", payForm.payment_mode);
      formData.append("transaction_ref", txnRef);
      formData.append("prospectus_fee", payForm.amount);

      const res = await fetch(`${API_BASE_URL}/student_enquiry.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData,
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        setShowPayModal(null);
        loadData();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Error capturing payment." });
    }
  };

  // Filter out admitted students using is_admitted flag only
  const filteredList = enquiries
    .filter((item) => Number(item.is_admitted) !== 1)
    .filter(
      (item) =>
        item.student_name?.toLowerCase().includes(search.toLowerCase()) ||
        item.enquiry_no?.toLowerCase().includes(search.toLowerCase()) ||
        item.mobile_no?.includes(search)
    );

  return (
    <div className="relative flex h-full flex-col space-y-3 p-1">
      {/* Feedback Alert */}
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

      {/* Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative w-full">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student, ENQ no., or phone..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 py-1.5 text-xs text-slate-800 outline-none focus:border-slate-800"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500 font-medium">Pending Enquiries: {filteredList.length}</span>
          {Boolean(permissions.can_save) && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>New Student Enquiry</span>
            </button>
          )}
        </div>
      </div>

      {/* Enquiries Data Table */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3">Enquiry No</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Student & Father</th>
                <th className="py-2.5 px-3">Class</th>
                <th className="py-2.5 px-3">Mobile</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#f2a900]" />
                    <span>Loading student enquiries...</span>
                  </td>
                </tr>
              ) : filteredList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No active student enquiries found.
                  </td>
                </tr>
              ) : (
                filteredList.map((row) => {
                  const isPaid = row.enquiry_type === "Prospectus Paid";

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                        {row.enquiry_no}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                        {row.enquiry_date}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">{row.student_name}</div>
                        <div className="text-[10px] text-slate-400">
                          S/D of {row.father_name || "N/A"}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {row.class_name}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        {row.mobile_no}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={11} />
                            Paid (₹{parseFloat(row.prospectus_fee || 0).toFixed(0)})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 border border-amber-200">
                            <Coins size={11} />
                            Info Only
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isPaid ? (
                            <button
                              type="button"
                              onClick={() => {
                                const formData = new FormData();
                                formData.append("action", "mark_admitted");
                                formData.append("enquiry_id", row.id);
                                formData.append("branch_id", branchId);
                                formData.append("session_id", sessionId);

                                fetch(`${API_BASE_URL}/student_enquiry.php`, {
                                  method: "POST",
                                  headers: { "X-Session-Id": sessionId },
                                  body: formData,
                                }).catch((err) => console.error("Error updating admission state:", err));

                                setEnquiries((prev) => prev.filter((item) => item.id !== row.id));

                                sessionStorage.setItem(
                                  "pending_enquiry_admission",
                                  JSON.stringify({
                                    enquiry_id: row.id,
                                    enquiry_no: row.enquiry_no,
                                    student_name: row.student_name,
                                    father_name: row.father_name || "",
                                    mother_name: row.mother_name || "",
                                    dob: row.dob || "",
                                    class_id: row.class_id,
                                    category_id: row.category_id,
                                    caste_id: row.caste_id,
                                    fee_category_id: row.fee_category_id,
                                    mobile_no: row.mobile_no || "",
                                    whatsapp_no: row.whatsapp_no || row.mobile_no || "",
                                    address: row.address || "",
                                    student_image: row.student_image || "",
                                  })
                                );

                                if (typeof onLaunchWindow === "function") {
                                  onLaunchWindow("student_admission", "Student Admission");
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#151b28] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
                              title="Admit Student"
                            >
                              <UserCheck size={12} />
                              <span>Admit</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPayForm({
                                  payment_mode: "Cash",
                                  transaction_ref: "",
                                  amount: meta.branch_config?.prospectus_fee || "500.00",
                                });
                                setShowPayModal(row);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 shadow-sm transition-colors cursor-pointer"
                              title="Collect Prospectus Fee"
                            >
                              <Coins size={12} />
                              <span>Pay Fee</span>
                            </button>
                          )}

                          {Boolean(permissions.can_edit) && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowEditModal({ ...row });
                                setImagePreview(
                                  row.student_image
                                    ? `${API_BASE_URL}/${row.student_image}`
                                    : null
                                );
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                              title="Edit Enquiry"
                            >
                              <Edit size={13} />
                            </button>
                          )}

                          {Boolean(permissions.can_delete) && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(row)}
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                              title="Move to Recycle Bin"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 1. Modal: New Student Enquiry Form */}
      {showAddModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-4xl max-h-full flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 bg-slate-50/70">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">New Student Admission Enquiry</span>
                <span className="font-mono text-xs font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
                  {meta.next_enquiry_no}
                </span>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Enquiry Date</label>
                      <input
                        type="date"
                        required
                        value={form.enquiry_date}
                        min={!permissions.can_back_date ? meta.today : undefined}
                        max={!permissions.can_future_date ? meta.today : undefined}
                        onChange={(e) => setForm({ ...form, enquiry_date: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Student Name *</label>
                      <input
                        type="text"
                        required
                        value={form.student_name}
                        onChange={(e) => setForm({ ...form, student_name: e.target.value })}
                        placeholder="Aryan Sharma"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Father Name</label>
                      <input
                        type="text"
                        value={form.father_name}
                        onChange={(e) => setForm({ ...form, father_name: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Mother Name</label>
                      <input
                        type="text"
                        value={form.mother_name}
                        onChange={(e) => setForm({ ...form, mother_name: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Date of Birth</label>
                      <input
                        type="date"
                        value={form.dob}
                        onChange={(e) => setForm({ ...form, dob: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Applying Class *</label>
                      <select
                        required
                        value={form.class_id}
                        onChange={(e) => setForm({ ...form, class_id: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">-- Choose Class --</option>
                        {meta.classes.map((c) => (
                          <option key={c.id} value={c.id}>{c.class_name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Category</label>
                      <select
                        value={form.category_id}
                        onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">-- Select Category --</option>
                        {meta.categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>{cat.category_name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Caste</label>
                      <select
                        value={form.caste_id}
                        onChange={(e) => setForm({ ...form, caste_id: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">-- Select Caste --</option>
                        {meta.castes.map((c) => (
                          <option key={c.id} value={c.id}>{c.caste_name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Mobile Phone *</label>
                      <input
                        type="tel"
                        required
                        value={form.mobile_no}
                        onChange={(e) => setForm({ ...form, mobile_no: e.target.value })}
                        placeholder="919876543210"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">WhatsApp Number</label>
                      <input
                        type="tel"
                        value={form.whatsapp_no}
                        onChange={(e) => setForm({ ...form, whatsapp_no: e.target.value })}
                        placeholder="919876543210"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Address</label>
                      <input
                        type="text"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="City, Colony, Street"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3.5 border-l border-slate-100 pl-0 lg:pl-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Enquiry Mode</label>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, enquiry_type: "Information Only" })}
                        className={`py-1 text-[11px] font-semibold rounded-lg cursor-pointer ${
                          form.enquiry_type === "Information Only" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"
                        }`}
                      >
                        Info Only
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, enquiry_type: "Prospectus Paid" })}
                        className={`py-1 text-[11px] font-semibold rounded-lg cursor-pointer ${
                          form.enquiry_type === "Prospectus Paid" ? "bg-[#151b28] text-white shadow-sm" : "text-slate-500"
                        }`}
                      >
                        Prospectus Paid
                      </button>
                    </div>
                  </div>

                  {form.enquiry_type === "Prospectus Paid" && (
                    <div className="space-y-3 rounded-xl border border-amber-100 bg-amber-50/40 p-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">Prospectus Fee (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={form.prospectus_fee}
                          onChange={(e) => setForm({ ...form, prospectus_fee: e.target.value })}
                          className={`${inputClass} font-bold text-slate-900 border-amber-200 bg-white`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">Payment Option</label>
                        <div className="grid grid-cols-3 gap-1">
                          {["Cash", "UPI", "Online Payment"].map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setForm({ ...form, payment_mode: mode, transaction_ref: "" })}
                              className={`rounded-lg border py-1.5 text-[10.5px] font-semibold transition-all cursor-pointer ${
                                form.payment_mode === mode
                                  ? "border-slate-900 bg-slate-900 text-white"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              {mode === "Online Payment" ? "Online" : mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      {form.payment_mode === "UPI" && (
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700">UPI / UTR Ref *</label>
                          <input
                            type="text"
                            required
                            value={form.transaction_ref}
                            onChange={(e) => setForm({ ...form, transaction_ref: e.target.value })}
                            placeholder="12-digit UTR Number"
                            className={`${inputClass} font-mono`}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Validity (Days)</label>
                    <input
                      type="number"
                      value={form.valid_days}
                      onChange={(e) => setForm({ ...form, valid_days: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>{form.payment_mode === "Online Payment" && form.enquiry_type === "Prospectus Paid" ? "Proceed to Razorpay" : "Save Enquiry"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal: Edit Student Enquiry */}
      {showEditModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-2xl max-h-full flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 bg-slate-50/70">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">Edit Student Enquiry</span>
                <span className="font-mono text-xs font-bold bg-slate-200 text-slate-800 px-2 py-0.5 rounded-md">
                  {showEditModal.enquiry_no}
                </span>
              </div>
              <button
                onClick={() => setShowEditModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Student Name *</label>
                  <input
                    type="text"
                    required
                    value={showEditModal.student_name}
                    onChange={(e) =>
                      setShowEditModal({ ...showEditModal, student_name: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Father Name</label>
                  <input
                    type="text"
                    value={showEditModal.father_name || ""}
                    onChange={(e) =>
                      setShowEditModal({ ...showEditModal, father_name: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Applying Class *</label>
                  <select
                    required
                    value={showEditModal.class_id}
                    onChange={(e) =>
                      setShowEditModal({ ...showEditModal, class_id: e.target.value })
                    }
                    className={inputClass}
                  >
                    {meta.classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.class_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Mobile Phone *</label>
                  <input
                    type="tel"
                    required
                    value={showEditModal.mobile_no}
                    onChange={(e) =>
                      setShowEditModal({ ...showEditModal, mobile_no: e.target.value })
                    }
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">WhatsApp Number</label>
                  <input
                    type="tel"
                    value={showEditModal.whatsapp_no || ""}
                    onChange={(e) =>
                      setShowEditModal({ ...showEditModal, whatsapp_no: e.target.value })
                    }
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Residential Address</label>
                <input
                  type="text"
                  value={showEditModal.address || ""}
                  onChange={(e) =>
                    setShowEditModal({ ...showEditModal, address: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Modal: Move to Recycle Bin Confirmation */}
      {deleteTarget && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-rose-100 bg-white p-5 shadow-2xl text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <Trash2 size={24} />
            </div>

            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900">Move to Recycle Bin?</h4>
              <p className="text-xs text-slate-500">
                Are you sure you want to remove <b>{deleteTarget.student_name}</b> (
                {deleteTarget.enquiry_no})? This record will be moved to the Recycle Bin.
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
                <span>Move to Bin</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Modal: Collect Fee for Existing Unpaid Record */}
      {showPayModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="text-xs font-bold text-slate-800">Collect Prospectus Fee</h3>
                <p className="text-[11px] text-slate-400 font-mono">
                  {showPayModal.enquiry_no} — {showPayModal.student_name}
                </p>
              </div>
              <button onClick={() => setShowPayModal(null)} className="text-slate-400 hover:text-slate-800 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handlePaySubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className={`${inputClass} font-bold text-slate-900`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">Select Payment Method</label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPayForm({ ...payForm, payment_mode: "Cash", transaction_ref: "" })}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs font-semibold cursor-pointer ${
                      payForm.payment_mode === "Cash" ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white"
                    }`}
                  >
                    <Banknote size={15} />
                    <span>Cash</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayForm({ ...payForm, payment_mode: "UPI" })}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs font-semibold cursor-pointer ${
                      payForm.payment_mode === "UPI" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200 bg-white"
                    }`}
                  >
                    <QrCode size={15} />
                    <span>UPI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayForm({ ...payForm, payment_mode: "Online Payment" })}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs font-semibold cursor-pointer ${
                      payForm.payment_mode === "Online Payment" ? "border-sky-600 bg-sky-50 text-sky-800" : "border-slate-200 bg-white"
                    }`}
                  >
                    <CreditCard size={15} />
                    <span>Online</span>
                  </button>
                </div>
              </div>

              {payForm.payment_mode === "UPI" && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">12-Digit UTR Number *</label>
                  <input
                    type="text"
                    required
                    value={payForm.transaction_ref}
                    onChange={(e) => setPayForm({ ...payForm, transaction_ref: e.target.value })}
                    placeholder="Enter UPI Reference No."
                    className={`${inputClass} font-mono`}
                  />
                </div>
              )}

              {payForm.payment_mode === "Online Payment" && (
                <div className="rounded-xl border border-sky-100 bg-sky-50 p-2.5 text-[11px] text-sky-700">
                  Razorpay Checkout will open upon confirmation.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPayModal(null)}
                  className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-semibold text-white shadow-md hover:bg-slate-800 cursor-pointer"
                >
                  {payForm.payment_mode === "Online Payment" ? "Pay via Razorpay" : "Confirm Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-[#151b28]";