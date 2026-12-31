import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Coins,
  Receipt,
  Printer,
  Sparkles,
  ShieldAlert,
  User,
  Calendar,
  Check,
  Lock,
  X,
  Bus,
  Home,
  MapPin,
  HelpCircle,
  ShoppingBag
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

export default function FeePayment({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loadingStudent, setLoadingStudent] = useState(false);

  const [ledger, setLedger] = useState(null);
  const [inventoryDue, setInventoryDue] = useState(0.00);
  const [branchDetails, setBranchDetails] = useState(null);
  const [selectedMonths, setSelectedMonths] = useState([]);
  const [payDueOnly, setPayDueOnly] = useState(false);

  const [discountInput, setDiscountInput] = useState("");
  const [paidInput, setPaidInput] = useState("");
  const [discountDoc, setDiscountDoc] = useState(null);
  const [discountReason, setDiscountReason] = useState("");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [transactionRef, setTransactionRef] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [receiptData, setReceiptData] = useState(null);

  const searchResultsRef = useRef(null);

  // Search Students
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!searchTerm.trim()) {
        setSearchResults([]);
        setHighlightedIndex(0);
        return;
      }
      try {
        const res = await fetch(
          `${API_BASE_URL}/fee_payment.php?action=search_students&branch_id=${branchId}&session_id=${sessionId}&term=${encodeURIComponent(searchTerm)}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          const list = data.data || [];
          setSearchResults(list);
          setHighlightedIndex(0);
        }
      } catch (err) {
        console.error(err);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, branchId, sessionId]);

  // Load student ledger, inventory dues & branch settings
  const handleSelectStudent = async (student) => {
    if (!student) return;
    setSelectedStudent(student);
    setSearchResults([]);
    setSearchTerm("");
    setHighlightedIndex(0);
    setLoadingStudent(true);
    setFeedback({ type: "", message: "" });
    setDiscountInput("");
    setDiscountDoc(null);
    setDiscountReason("");
    setPayDueOnly(false);
    setInventoryDue(0.00);

    try {
      const [feeRes, invRes] = await Promise.all([
        fetch(
          `${API_BASE_URL}/fee_payment.php?action=get_student_fee_details&branch_id=${branchId}&session_id=${sessionId}&student_id=${student.student_id}`,
          { headers: { "X-Session-Id": sessionId } }
        ),
        fetch(
          `${API_BASE_URL}/inventory_sale_action.php?action=get_student_due&branch_id=${branchId}&session_id=${sessionId}&student_id=${student.student_id}`,
          { headers: { "X-Session-Id": sessionId } }
        ).catch(() => null)
      ]);

      const data = await feeRes.json();
      if (data.status === "success") {
        setLedger(data);
        if (data.branch_details) {
          setBranchDetails(data.branch_details);
        }

        const paidSet = new Set(data.paid_months || []);
        const firstUnpaid = ACADEMIC_MONTHS.find((m) => !paidSet.has(m.key));
        setSelectedMonths(firstUnpaid ? [firstUnpaid.key] : []);
      } else {
        setFeedback({ type: "error", message: data.message });
      }

      if (invRes) {
        const invData = await invRes.json();
        if (invData && invData.status === "success") {
          setInventoryDue(parseFloat(invData.total_due || 0));
        }
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to fetch student fee ledger." });
    } finally {
      setLoadingStudent(false);
    }
  };

  // Keyboard navigation for search results (Arrow Up / Down / Enter)
  const handleSearchKeyDown = (e) => {
    if (searchResults.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < searchResults.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : searchResults.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (searchResults[highlightedIndex]) {
        handleSelectStudent(searchResults[highlightedIndex]);
      }
    } else if (e.key === "Escape") {
      setSearchResults([]);
    }
  };

  const paidMonthsSet = new Set(ledger?.paid_months || []);
  const availableUnpaidMonths = ACADEMIC_MONTHS.filter((m) => !paidMonthsSet.has(m.key));

  // Toggle "Pay Due Only": completely clears or restores month selection
  const handleTogglePayDueOnly = () => {
    const nextState = !payDueOnly;
    setPayDueOnly(nextState);

    if (nextState) {
      setSelectedMonths([]);
    } else {
      const firstUnpaid = ACADEMIC_MONTHS.find((m) => !paidMonthsSet.has(m.key));
      setSelectedMonths(firstUnpaid ? [firstUnpaid.key] : []);
    }
  };

  const toggleMonth = (mKey) => {
    if (payDueOnly || paidMonthsSet.has(mKey)) return;
    if (selectedMonths.includes(mKey)) {
      setSelectedMonths(selectedMonths.filter((m) => m !== mKey));
    } else {
      setSelectedMonths([...selectedMonths, mKey]);
    }
  };

  const handleSelectAllRemaining = () => {
    if (payDueOnly) return;
    const unpaidKeys = availableUnpaidMonths.map((m) => m.key);
    if (selectedMonths.length === unpaidKeys.length) {
      setSelectedMonths([]);
    } else {
      setSelectedMonths(unpaidKeys);
    }
  };

  const previousDue = ledger?.current_due ? parseFloat(ledger.current_due) : 0.00;
  const canMakePayment = payDueOnly ? previousDue > 0 : selectedMonths.length > 0;

  const isFullYear = !payDueOnly && selectedMonths.length === 12 && paidMonthsSet.size === 0;
  const juneWaiverAmount = isFullYear && ledger?.breakdown?.jun?.tuition ? parseFloat(ledger.breakdown.jun.tuition) : 0.00;

  let monthsGross = 0;
  if (!payDueOnly) {
    selectedMonths.forEach((m) => {
      if (!paidMonthsSet.has(m) && ledger?.breakdown?.[m]) {
        monthsGross += parseFloat(ledger.breakdown[m].total || 0);
      }
    });
  }

  const grossPayable = payDueOnly ? previousDue : monthsGross + previousDue;

  const enteredDiscount = parseFloat(discountInput || 0);
  const totalDiscount = enteredDiscount + juneWaiverAmount;
  const discountPercentage = grossPayable > 0 ? (totalDiscount / grossPayable) * 100 : 0;
  const isSpecialDiscount = discountPercentage > 5.00;

  const netPayable = Math.max(0, grossPayable - totalDiscount);
  const actualPaidAmount = paidInput !== "" ? parseFloat(paidInput) : netPayable;
  const remainingDue = Math.max(0, netPayable - actualPaidAmount);

  // Razorpay Gateway Flow
  const handleRazorpayOnline = async (amountToPay, onComplete) => {
    const isLoaded = await loadRazorpayScript();
    if (!isLoaded) {
      alert("Razorpay SDK failed to load. Check your internet connection.");
      return;
    }

    try {
      const orderData = new FormData();
      orderData.append("action", "create_razorpay_order");
      orderData.append("branch_id", branchId);
      orderData.append("session_id", sessionId);
      orderData.append("amount", amountToPay.toFixed(2));
      orderData.append("student_uid", selectedStudent?.uid || "STU");

      const res = await fetch(`${API_BASE_URL}/fee_payment.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: orderData,
      });
      const data = await res.json();

      if (data.status !== "success" || !data.order_id) {
        alert(data.message || "Failed to initialize Razorpay payment order.");
        return;
      }

      const options = {
        key: data.key_id,
        amount: data.amount,
        currency: "INR",
        name: "School Fee Payment",
        description: `Fee for ${selectedStudent?.name} (${selectedStudent?.uid})`,
        order_id: data.order_id,
        handler: function (response) {
          if (response && response.razorpay_payment_id) {
            onComplete(response.razorpay_payment_id);
          } else {
            alert("Payment completed but no transaction reference returned.");
          }
        },
        prefill: {
          name: selectedStudent?.name || "",
          contact: selectedStudent?.contact || "",
        },
        theme: { color: "#151b28" },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.on("payment.failed", (resp) => {
        alert("Payment Failed: " + (resp.error?.description || "Transaction declined"));
      });
      paymentObject.open();
    } catch (err) {
      alert("Payment error: " + err.message);
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();

    if (!canMakePayment || grossPayable <= 0) {
      setFeedback({
        type: "error",
        message: payDueOnly
          ? "There is no outstanding due balance for this student."
          : "Please select at least one fee month or toggle 'Pay Due Only' to proceed."
      });
      return;
    }

    if (isSpecialDiscount && !discountDoc) {
      setFeedback({
        type: "error",
        message: "Discount exceeds 5%! An Income Certificate or written authorization document is required."
      });
      return;
    }

    if (paymentMode === "Online Payment") {
      handleRazorpayOnline(actualPaidAmount, (razorpayTxnId) => {
        executeBackendSave(razorpayTxnId);
      });
      return;
    }

    executeBackendSave(transactionRef);
  };

  const executeBackendSave = async (finalTxnRef) => {
    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("action", "submit_payment");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("student_id", selectedStudent.student_id);
      formData.append("gross_amount", grossPayable.toFixed(2));
      formData.append("discount_amount", enteredDiscount.toFixed(2));
      formData.append("is_full_year", isFullYear ? "1" : "0");
      formData.append("june_discount_amount", juneWaiverAmount.toFixed(2));
      formData.append("discount_reason", discountReason);
      formData.append("paid_amount", actualPaidAmount.toFixed(2));
      formData.append("payment_mode", paymentMode);
      formData.append("transaction_ref", finalTxnRef);
      formData.append("selected_months", payDueOnly ? "DUE_CLEARANCE" : selectedMonths.join(","));
      formData.append("created_by", authUser.name || "Accountant");

      if (discountDoc) {
        formData.append("discount_doc", discountDoc);
      }

      const res = await fetch(`${API_BASE_URL}/fee_payment.php`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: formData
      });
      const data = await res.json();

      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });

        const headTotals = {};
        if (!payDueOnly) {
          selectedMonths.forEach((m) => {
            const mData = ledger?.breakdown?.[m];
            if (mData?.heads) {
              mData.heads.forEach((h) => {
                headTotals[h.head] = (headTotals[h.head] || 0) + Number(h.amount);
              });
            }
          });
        }

        setReceiptData({
          ...data,
          student: selectedStudent,
          selected_months: payDueOnly ? [] : selectedMonths,
          head_totals: headTotals,
          due_fee: previousDue,
          amount_in_words: convertNumberToWords(actualPaidAmount),
          current_time: new Date().toLocaleTimeString("en-GB")
        });
        handleSelectStudent(selectedStudent);
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to communicate with payment server." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex h-full flex-col space-y-4 p-1 text-slate-800 font-sans">
      {/* Alert Header */}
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

      {/* Search Input Bar with Keyboard Navigation */}
      <div className="relative rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative max-w-xl">
          <Search className="absolute left-3.5 top-3 text-slate-400" size={15} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search student by Name, Reg No, UID, or Phone (Use Arrow keys & Enter)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-4 py-2 text-xs text-slate-800 outline-none focus:border-slate-800"
          />

          {searchResults.length > 0 && (
            <div
              ref={searchResultsRef}
              className="absolute left-0 right-0 top-11 z-30 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl"
            >
              {searchResults.map((stu, index) => {
                const isHighlighted = index === highlightedIndex;
                return (
                  <div
                    key={stu.student_id}
                    onClick={() => handleSelectStudent(stu)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`flex items-center justify-between border-b border-slate-100 p-2.5 cursor-pointer transition-colors ${
                      isHighlighted ? "bg-slate-100/90 border-l-4 border-l-[#151b28]" : "hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <span className="font-bold text-slate-800 text-xs">{stu.name}</span>
                      <span className="text-[11px] text-slate-400 block font-mono">
                        UID: {stu.uid} | Reg: {stu.reg_no} | Class: {stu.class_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                        {stu.transport_type}
                      </span>
                      <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                        {stu.fee_category_name}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {loadingStudent && (
        <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-400">
          <Loader2 size={24} className="animate-spin text-[#151b28] mb-2" />
          <span className="text-xs">Loading student ledger and monthly breakdown...</span>
        </div>
      )}

      {/* Main Billing Workspace */}
      {!loadingStudent && selectedStudent && ledger && (
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {/* Student & Transport Facility Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-900 to-slate-800 text-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-white/10 flex items-center justify-center font-bold text-amber-400 text-lg border border-white/20 overflow-hidden shrink-0">
                {selectedStudent.photo ? (
                  <img src={`${API_BASE_URL}/${selectedStudent.photo}`} alt="Student" className="h-full w-full object-cover" />
                ) : (
                  <User size={24} />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white tracking-wide">{selectedStudent.name}</h3>
                  <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-white/10">
                    {selectedStudent.transport_type === "By Bus" ? (
                      <Bus size={10} />
                    ) : selectedStudent.transport_type === "Hostel" ? (
                      <Home size={10} />
                    ) : null}
                    <span>{selectedStudent.transport_type}</span>
                    {selectedStudent.transport_type === "By Bus" && ledger.transport_fare > 0 && (
                      <span className="text-white/80">(@₹{ledger.transport_fare}/m)</span>
                    )}
                    {selectedStudent.transport_type === "Hostel" && ledger.hostel_fee > 0 && (
                      <span className="text-white/80">(@₹{ledger.hostel_fee}/m)</span>
                    )}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-2 mt-0.5">
                  <span>UID: <b className="font-mono text-amber-400">{selectedStudent.uid}</b></span>
                  <span>•</span>
                  <span>Class: <b>{selectedStudent.class_name}</b></span>
                  <span>•</span>
                  <span>Category: <b>{selectedStudent.fee_category_name}</b></span>
                  <span>•</span>
                  <span>Father: <b>{selectedStudent.father_name}</b></span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Only show Inventory Due if balance exists */}
              {inventoryDue > 0 && (
                <div className="text-right bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-amber-300 flex items-center justify-end gap-1">
                    <ShoppingBag size={11} /> Inventory Due
                  </span>
                  <span className="text-sm font-bold font-mono text-amber-300">
                    ₹{inventoryDue.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="text-right border-l border-white/20 pl-3">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Current Outstanding Due</span>
                <span className="text-sm font-bold font-mono text-rose-400">₹{ledger.current_due.toFixed(2)}</span>
              </div>
              <div className="text-right border-l border-white/20 pl-3">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Paid This Session</span>
                <span className="text-sm font-bold font-mono text-emerald-400">₹{ledger.total_paid_so_far.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Months Matrix */}
            <div className="lg:col-span-2 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Calendar size={15} className="text-slate-700" />
                    <span className="text-xs font-bold text-slate-800">
                      {payDueOnly ? "Due Fee Clearance Mode Active" : "Academic Fee Months & Itemized Realization"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePayDueOnly}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                        payDueOnly
                          ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {payDueOnly ? "✓ Pay Due Only Active" : "Pay Due Only"}
                    </button>

                    {!payDueOnly && paidMonthsSet.size === 0 && (
                      <button
                        type="button"
                        onClick={handleSelectAllRemaining}
                        className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles size={12} />
                        <span>{isFullYear ? "Deselect Full Year" : "Select 1 Year (June Free)"}</span>
                      </button>
                    )}
                  </div>
                </div>

                {payDueOnly ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center space-y-1">
                    <span className="text-xs font-bold text-amber-900 block">
                      Month Selection Ignored & Disabled
                    </span>
                    <p className="text-[11.5px] text-amber-700">
                      You are clearing the previous balance due of <b>₹{previousDue.toFixed(2)}</b>. Monthly fee additions will not be billed in this payment.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {ACADEMIC_MONTHS.map((m) => {
                      const monthData = ledger.breakdown[m.key];
                      const isAlreadyPaid = paidMonthsSet.has(m.key);
                      const isSelected = selectedMonths.includes(m.key);

                      return (
                        <button
                          key={m.key}
                          type="button"
                          disabled={isAlreadyPaid}
                          onClick={() => toggleMonth(m.key)}
                          className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all relative ${
                            isAlreadyPaid
                              ? "bg-slate-100/90 border-slate-200 opacity-65 cursor-not-allowed text-slate-500"
                              : isSelected
                              ? "bg-[#151b28] text-white border-slate-900 shadow-md cursor-pointer ring-2 ring-[#151b28]/20"
                              : "bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-1">
                            <span className={`font-bold text-xs ${isAlreadyPaid ? "line-through text-slate-400" : ""}`}>
                              {m.name}
                            </span>
                            {isAlreadyPaid ? (
                              <span className="flex items-center gap-0.5 text-[9px] font-bold uppercase text-emerald-600 bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200">
                                <Lock size={8} /> Paid
                              </span>
                            ) : isSelected ? (
                              <Check size={13} className="text-amber-400" />
                            ) : null}
                          </div>

                          {/* Itemized Heads Mini Breakdown */}
                          <div className={`text-[10px] space-y-0.5 mb-1.5 w-full ${isSelected ? "text-slate-300" : "text-slate-500"}`}>
                            <div className="flex justify-between">
                              <span>Tuition:</span>
                              <span className="font-mono">₹{monthData?.tuition ? monthData.tuition.toFixed(0) : "0"}</span>
                            </div>
                            {monthData?.transport > 0 && (
                              <div className="flex justify-between text-indigo-400 font-semibold">
                                <span>Bus Fare:</span>
                                <span className="font-mono">+₹{monthData.transport.toFixed(0)}</span>
                              </div>
                            )}
                            {monthData?.hostel > 0 && (
                              <div className="flex justify-between text-amber-400 font-semibold">
                                <span>Hostel:</span>
                                <span className="font-mono">+₹{monthData.hostel.toFixed(0)}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between w-full pt-1 border-t border-slate-200/50">
                            <span className="text-[9.5px] uppercase font-semibold text-slate-400">Total</span>
                            <span className="font-mono text-xs font-bold">
                              ₹{monthData ? monthData.total.toFixed(0) : "0"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {!payDueOnly && isFullYear && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs font-medium">
                    <Sparkles size={14} className="text-emerald-600 shrink-0" />
                    <span>
                      <b>Full Year Advance Benefit:</b> June month tuition fee of <b>₹{juneWaiverAmount.toFixed(2)}</b> is automatically discounted!
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Payment Form */}
            <div className="space-y-4">
              <form onSubmit={handlePaymentSubmit} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3.5">
                <span className="text-xs font-bold text-slate-800 block border-b border-slate-100 pb-2">
                  Payment Summary & Checkout
                </span>

                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Gross Fee Payable:</span>
                    <span className="font-bold font-mono text-slate-800">₹{grossPayable.toFixed(2)}</span>
                  </div>

                  {!payDueOnly && juneWaiverAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>June Advance Discount:</span>
                      <span className="font-bold font-mono">-₹{juneWaiverAmount.toFixed(2)}</span>
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">Accountant Discount (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono outline-none focus:border-slate-800"
                    />
                    <span className="text-[10.5px] text-slate-400 block mt-0.5">
                      Total Discount: <b>{discountPercentage.toFixed(1)}%</b> {discountPercentage <= 5 ? "(Within 5% Limit)" : ""}
                    </span>
                  </div>

                  {isSpecialDiscount && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 space-y-2 text-xs">
                      <div className="flex items-center gap-1 text-amber-800 font-bold">
                        <ShieldAlert size={14} />
                        <span>Discount &gt; 5%: Approval Document Required</span>
                      </div>
                      <p className="text-[10.5px] text-amber-700">
                        Upload Income Certificate or Principal's written letter to validate this discount.
                      </p>
                      <input
                        type="file"
                        required
                        accept="image/*,.pdf"
                        onChange={(e) => setDiscountDoc(e.target.files[0])}
                        className="text-[11px] file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[10px] file:bg-amber-600 file:text-white"
                      />
                      <input
                        type="text"
                        required
                        value={discountReason}
                        onChange={(e) => setDiscountReason(e.target.value)}
                        placeholder="Discount justification reference..."
                        className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs outline-none"
                      />
                    </div>
                  )}

                  <div className="flex justify-between pt-2 border-t border-slate-100 font-bold text-slate-900">
                    <span>Net Payable:</span>
                    <span className="text-sm font-mono text-[#151b28]">₹{netPayable.toFixed(2)}</span>
                  </div>

                  {/* Payment Mode Selector */}
                  <div className="pt-2">
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">Payment Method</label>
                    <div className="grid grid-cols-3 gap-1">
                      {["Cash", "UPI", "Online Payment"].map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPaymentMode(mode)}
                          className={`py-1 text-[10.5px] font-bold rounded-lg border cursor-pointer ${
                            paymentMode === mode ? "bg-[#151b28] text-white border-slate-900" : "bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                        >
                          {mode === "Online Payment" ? "Online" : mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMode === "UPI" && (
                    <div>
                      <label className="text-[11px] font-semibold text-slate-700 block mb-1">12-Digit UTR / Ref Number *</label>
                      <input
                        type="text"
                        required
                        value={transactionRef}
                        onChange={(e) => setTransactionRef(e.target.value)}
                        placeholder="Transaction UTR number..."
                        className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono outline-none"
                      />
                    </div>
                  )}

                  {paymentMode === "Online Payment" && (
                    <div className="rounded-xl border border-sky-100 bg-sky-50 p-2 text-[11px] text-sky-800">
                      Razorpay Gateway will launch upon clicking Confirm.
                    </div>
                  )}

                  <div className="pt-2">
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">Paid Amount (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={paidInput}
                      onChange={(e) => setPaidInput(e.target.value)}
                      placeholder={netPayable.toFixed(2)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-slate-800"
                    />
                  </div>

                  <div className="flex justify-between text-rose-600 font-semibold pt-1">
                    <span>Remaining Balance Due:</span>
                    <span className="font-mono">₹{remainingDue.toFixed(2)}</span>
                  </div>
                </div>

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={submitting || !canMakePayment}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 shadow-md disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  title={!canMakePayment ? "Select at least one month or active 'Pay Due Only'" : ""}
                >
                  {submitting ? <Loader2 size={14} className="animate-spin" /> : <Coins size={14} />}
                  <span>
                    {!canMakePayment
                      ? "Select Month or Due to Proceed"
                      : paymentMode === "Online Payment"
                      ? "Pay via Razorpay"
                      : "Confirm & Generate Receipt"}
                  </span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loadingStudent && !selectedStudent && (
        <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-400">
          <Receipt size={36} className="mb-2 text-slate-300" />
          <h4 className="text-xs font-bold text-slate-700">No Student Selected</h4>
          <p className="text-[11px] text-slate-400 max-w-sm mt-0.5">
            Use the search bar above to look up any active student by UID, Reg No, or Name (navigate using arrow keys and press Enter).
          </p>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2-UP A4 Side-by-Side Printable Receipt Modal              */}
      {/* ========================================================= */}
      {receiptData && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-full">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Receipt size={14} /> Fee Receipt Preview ({receiptData.receipt_no})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => printReceipt(`Fee Receipt - ${receiptData.receipt_no}`)}
                  className="flex items-center gap-1 bg-[#151b28] text-white px-3.5 py-1.5 rounded-xl text-xs font-bold hover:bg-slate-800 cursor-pointer shadow-sm"
                >
                  <Printer size={13} /> Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptData(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* A4 sheet: Student Copy + School Copy side by side */}
            <div className="p-4 overflow-auto bg-slate-100 flex justify-center">
              <ReceiptSheet
                data={receiptData}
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