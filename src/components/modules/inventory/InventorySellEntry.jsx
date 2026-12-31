import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Receipt, Plus, Trash2, Search, CheckCircle2, AlertCircle, 
  Loader2, IndianRupee, ShoppingBag, UserCheck, 
  RefreshCw, X, Printer, Lock, WalletCards 
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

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

export default function InventorySellEntry({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const todayStr = new Date().toISOString().split('T')[0];

  const [activeTab, setActiveTab] = useState('sell');

  // Metadata
  const [invoiceNo, setInvoiceNo] = useState('INV-2026-1');
  const [companyInfo, setCompanyInfo] = useState(null);
  const [classes, setClasses] = useState([]);
  const [itemsPool, setItemsPool] = useState([]);
  const [packagesPool, setPackagesPool] = useState([]);
  const [students, setStudents] = useState([]);

  // Student Selection (Mandatory)
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);
  const [isManualClass, setIsManualClass] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [studentCurrentDue, setStudentCurrentDue] = useState(0);

  // Cart
  const [cartItems, setCartItems] = useState([]);
  const [selectedPackageToAdd, setSelectedPackageToAdd] = useState('');
  const [itemSearchQuery, setItemSearchQuery] = useState('');

  // Payment Options
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [transactionRef, setTransactionRef] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');
  const [remarks, setRemarks] = useState('');

  // Due Payment Form
  const [dueClearAmount, setDueClearAmount] = useState('');

  // States
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [receiptModalData, setReceiptModalData] = useState(null);

  // 1. Fetch Metadata
  const loadMetadata = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_sale_action.php?action=sale_metadata&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setInvoiceNo(json.invoice_no || 'INV-2026-1');
        setCompanyInfo(json.company_info || null);
        setClasses(json.classes || []);
        setItemsPool(json.items || []);
        setPackagesPool(json.packages || []);
        setStudents(json.students || []);
      }
    } catch (e) {
      console.error('Failed to load sale metadata:', e);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  // 2. Fetch Selected Student's Running Due Balance
  const fetchStudentDue = async (studentId) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_sale_action.php?action=get_student_due&student_id=${studentId}&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const dueVal = parseFloat(json.total_due || 0);
        setStudentCurrentDue(dueVal);
        if (activeTab === 'pay_due') {
          setDueClearAmount(String(dueVal));
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectStudent = (stu) => {
    setSelectedStudent(stu);
    setStudentSearch(`${stu.name} (${stu.reg_no})`);
    setShowStudentDropdown(false);
    if (!isManualClass) {
      setSelectedClassId(String(stu.class_id));
    }
    fetchStudentDue(stu.student_id);
  };

  // 3. Cart Actions
  const handleAddPackage = async (packageId) => {
    if (!packageId) return;
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_sale_action.php?action=get_package_items&package_id=${packageId}&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success' && json.data) {
        const pkgObj = packagesPool.find(p => String(p.id) === String(packageId));
        const newLines = json.data.map(it => ({
          cart_uid: `${it.item_id}_${Date.now()}_${Math.random()}`,
          package_id: parseInt(packageId, 10),
          package_name: pkgObj?.package_name || 'Package Kit',
          item_id: it.item_id,
          item_code: it.item_code,
          item_name: it.item_name,
          unit_price: parseFloat(it.unit_price || 0),
          quantity: parseInt(it.quantity, 10) || 1,
          unit: it.unit || 'Pcs',
          remaining_stock: it.stock_quantity
        }));
        setCartItems(prev => [...prev, ...newLines]);
        setSelectedPackageToAdd('');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddIndividualItem = (item) => {
    if (item.stock_quantity <= 0) {
      alert(`Item "${item.item_name}" is OUT OF STOCK.`);
      return;
    }
    const existingIndex = cartItems.findIndex(ci => ci.item_id === item.id && !ci.package_id);
    if (existingIndex > -1) {
      setCartItems(prev => {
        const copy = [...prev];
        const nextQty = copy[existingIndex].quantity + 1;
        if (nextQty > item.stock_quantity) {
          alert(`Cannot exceed stock quantity (${item.stock_quantity}).`);
          return prev;
        }
        copy[existingIndex].quantity = nextQty;
        return copy;
      });
    } else {
      setCartItems(prev => [...prev, {
        cart_uid: `${item.id}_${Date.now()}_${Math.random()}`,
        package_id: 0,
        item_id: item.id,
        item_code: item.item_code,
        item_name: item.item_name,
        unit_price: parseFloat(item.sell_price || 0),
        quantity: 1,
        unit: item.unit || 'Pcs',
        remaining_stock: item.stock_quantity
      }]);
    }
    setItemSearchQuery('');
  };

  const handleQuantityChange = (index, qty) => {
    const val = Math.max(1, parseInt(qty, 10) || 1);
    const item = cartItems[index];
    if (val > item.remaining_stock) {
      alert(`Quantity exceeds available stock (${item.remaining_stock}).`);
      return;
    }
    setCartItems(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], quantity: val };
      return copy;
    });
  };

  const handleRemoveLine = (index) => {
    setCartItems(prev => prev.filter((_, idx) => idx !== index));
  };

  // 4. Financial Calculations: (Invoice Net + Old Due) - Paid = New Due
  const totals = useMemo(() => {
    const subtotal = cartItems.reduce((acc, it) => acc + (it.unit_price * it.quantity), 0);
    const disc = Math.max(0, parseFloat(discountAmount) || 0);
    const invoiceNet = Math.max(0, subtotal - disc);
    const oldDue = Math.max(0, parseFloat(studentCurrentDue) || 0);
    const grossPayable = invoiceNet + oldDue;
    const paid = Math.max(0, parseFloat(paidAmount) || 0);
    const due = Math.max(0, grossPayable - paid);
    const itemCount = cartItems.reduce((acc, it) => acc + it.quantity, 0);

    return { subtotal, disc, invoiceNet, oldDue, grossPayable, paid, due, itemCount };
  }, [cartItems, discountAmount, paidAmount, studentCurrentDue]);

  // 5. Razorpay Online Gateway
  const handleRazorpayOnline = async (amountToPay, onComplete) => {
    const isLoaded = await loadRazorpayScript();
    if (!isLoaded) {
      alert("Razorpay checkout failed to load. Please check your internet connection.");
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/inventory_sale_action.php`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId) 
        },
        body: JSON.stringify({
          action: "create_razorpay_order",
          branch_id: branchId,
          amount: amountToPay,
          student_uid: selectedStudent?.uid || "INV-STU"
        })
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
        name: companyInfo?.company_name || "School Inventory Store",
        description: `Inventory Bill for ${selectedStudent?.name} (${selectedStudent?.reg_no})`,
        order_id: data.order_id,
        handler: function (response) {
          if (response && response.razorpay_payment_id) {
            onComplete(response.razorpay_payment_id);
          } else {
            alert("Payment completed but no reference ID was returned.");
          }
        },
        prefill: {
          name: selectedStudent?.name || "",
          contact: selectedStudent?.primary_contact || ""
        },
        theme: { color: "#17264A" }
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

  // 6. Execute Final Sale
  const executeSaveSale = async (finalRef = "") => {
    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    const currentUserName = authUser.name || authUser.username || 'Staff';

    try {
      const payload = {
        action: 'save_sale',
        branch_id: branchId,
        student_id: selectedStudent.student_id,
        contact_no: selectedStudent.primary_contact || '',
        class_id: selectedClassId ? parseInt(selectedClassId, 10) : selectedStudent.class_id,
        is_manual_class: isManualClass ? 1 : 0,
        sale_date: todayStr,
        payment_mode: paymentMode,
        transaction_ref: finalRef || transactionRef.trim(),
        discount_amount: totals.disc,
        paid_amount: totals.paid,
        remarks: remarks.trim(),
        created_by: currentUserName,
        items: cartItems.map(it => ({
          item_id: it.item_id,
          package_id: it.package_id || 0,
          item_name: it.item_name,
          unit_price: it.unit_price,
          quantity: it.quantity
        }))
      };

      const res = await fetch(`${API_BASE_URL}/inventory_sale_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        const targetClassObj = classes.find(c => String(c.id) === String(selectedClassId));

        setReceiptModalData({
          invoice_no: json.invoice_no,
          sale_date: todayStr,
          customer_name: selectedStudent.name,
          contact_no: selectedStudent.primary_contact,
          class_name: targetClassObj?.class_name || 'Class ' + selectedClassId,
          payment_mode: paymentMode,
          transaction_ref: finalRef || transactionRef.trim(),
          items: [...cartItems],
          subtotal: totals.subtotal,
          discount: totals.disc,
          net_amount: totals.invoiceNet,
          previous_due: totals.oldDue,
          gross_payable: totals.grossPayable,
          paid_amount: totals.paid,
          due_amount: json.due_amount,
          remarks: remarks.trim(),
          created_by: currentUserName,
          is_due_clearance: false
        });

        setCartItems([]);
        setDiscountAmount('0');
        setPaidAmount('0');
        setTransactionRef('');
        setRemarks('');
        fetchStudentDue(selectedStudent.student_id);
        loadMetadata();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Sale could not be saved.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving sale.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaleSubmit = (e) => {
    e.preventDefault();

    if (!selectedStudent) {
      setFeedback({ type: 'error', message: 'Sales are restricted to registered students only. Please select a student.' });
      return;
    }
    if (cartItems.length === 0) {
      setFeedback({ type: 'error', message: 'Please add at least one item or package to the cart.' });
      return;
    }
    if (paymentMode === 'UPI' && !transactionRef.trim()) {
      setFeedback({ type: 'error', message: '12-digit UTR is required for UPI payments.' });
      return;
    }

    if (paymentMode === 'Online Payment') {
      handleRazorpayOnline(totals.paid, (txnId) => {
        executeSaveSale(txnId);
      });
      return;
    }

    executeSaveSale();
  };

  // 7. Due Clearance: Previous Due - Paid = New Due
  const handleClearDuePayment = async (e) => {
    e.preventDefault();

    if (!selectedStudent) {
      setFeedback({ type: 'error', message: 'Please select a registered student with due balance.' });
      return;
    }
    const amt = parseFloat(dueClearAmount);
    if (!amt || amt <= 0) {
      setFeedback({ type: 'error', message: 'Enter a valid amount to clear.' });
      return;
    }
    if (amt > studentCurrentDue) {
      setFeedback({ type: 'error', message: `Cannot clear more than the outstanding due balance (₹${studentCurrentDue.toFixed(2)}).` });
      return;
    }

    if (paymentMode === 'Online Payment') {
      handleRazorpayOnline(amt, (txnId) => {
        executeClearDue(amt, txnId);
      });
      return;
    }

    executeClearDue(amt);
  };

  const executeClearDue = async (amt, finalRef = "") => {
    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    const currentUserName = authUser.name || authUser.username || 'Staff';

    try {
      const payload = {
        action: 'clear_due_payment',
        branch_id: branchId,
        student_id: selectedStudent.student_id,
        clearing_amount: amt,
        payment_mode: paymentMode,
        transaction_ref: finalRef || transactionRef.trim(),
        remarks: remarks.trim() || 'Outstanding due clearance',
        created_by: currentUserName
      };

      const res = await fetch(`${API_BASE_URL}/inventory_sale_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });

        setReceiptModalData({
          invoice_no: json.receipt_no,
          sale_date: todayStr,
          customer_name: selectedStudent.name,
          contact_no: selectedStudent.primary_contact,
          class_name: 'Due Settlement',
          payment_mode: paymentMode,
          transaction_ref: finalRef || transactionRef.trim(),
          items: [{ item_name: 'Outstanding Inventory Due Settlement', unit_price: amt, quantity: 1 }],
          subtotal: 0,
          discount: 0,
          net_amount: 0,
          previous_due: json.previous_due,
          paid_amount: amt,
          due_amount: json.remaining_balance_due,
          remarks: remarks.trim(),
          created_by: currentUserName,
          is_due_clearance: true
        });

        setDueClearAmount('');
        setTransactionRef('');
        setRemarks('');
        fetchStudentDue(selectedStudent.student_id);
        loadMetadata();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Payment failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error clearing dues.' });
    } finally {
      setSubmitting(false);
    }
  };

  // 8. Print Preview Engine
  const handleOpenPrintPreview = () => {
    if (!receiptModalData) return;

    const printWindow = window.open('', '_blank', 'width=850,height=900');
    if (!printWindow) {
      alert("Pop-up blocked. Please allow pop-ups for this site to preview and print.");
      return;
    }

    const isDueClearance = Boolean(receiptModalData.is_due_clearance);

    const itemsRows = receiptModalData.items.map((it, idx) => `
      <tr>
        <td style="border: 1px solid #e2e8f0; padding: 7px 10px; text-align: center;">${idx + 1}</td>
        <td style="border: 1px solid #e2e8f0; padding: 7px 10px;">
          <div style="font-weight: 700; color: #0f172a;">${it.item_name}</div>
          ${it.package_name ? `<div style="font-size: 10px; color: #b45309;">Bundle: ${it.package_name}</div>` : ''}
        </td>
        <td style="border: 1px solid #e2e8f0; padding: 7px 10px; text-align: right; font-family: monospace;">₹${Number(it.unit_price).toFixed(2)}</td>
        <td style="border: 1px solid #e2e8f0; padding: 7px 10px; text-align: center; font-family: monospace;">${it.quantity}</td>
        <td style="border: 1px solid #e2e8f0; padding: 7px 10px; text-align: right; font-weight: 700; font-family: monospace;">₹${(Number(it.unit_price) * Number(it.quantity)).toFixed(2)}</td>
      </tr>
    `).join('');

    const headerHtml = companyInfo?.full_header_url 
      ? `<div style="text-align: center; margin-bottom: 8px;"><img src="${companyInfo.full_header_url}" style="max-width: 100%; object-fit: contain;" /></div>`
      : `<h1 style="margin: 0; font-size: 19px; text-transform: uppercase; color: #0f172a; font-weight: 800;">${companyInfo?.company_name || 'RDB EDUCATIONAL SUPPLIES'}</h1>
         ${companyInfo?.address ? `<p style="margin: 4px 0 0; font-size: 11px; color: #64748b;">${companyInfo.address}</p>` : ''}`;

    const grossTotal = Number(receiptModalData.net_amount) + Number(receiptModalData.previous_due || 0);

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Receipt Preview - ${receiptModalData.invoice_no}</title>
          <style>
            @page { size: auto; margin: 15mm 12mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 24px; color: #1e293b; font-size: 12px; }
            .badge { display: inline-block; padding: 3px 12px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 999px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 6px; }
            .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; padding: 10px 0; margin: 14px 0; font-size: 11.5px; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th { background: #f8fafc; border: 1px solid #e2e8f0; padding: 8px 10px; font-weight: 700; font-size: 11px; text-transform: uppercase; color: #334155; }
            .totals-box { border-top: 2px solid #0f172a; margin-top: 14px; padding-top: 10px; font-size: 12px; }
            .totals-row { display: flex; justify-content: space-between; padding: 3px 0; }
            .due-tag { background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; padding: 6px 12px; border-radius: 8px; font-weight: 700; }
            .footer-sig { display: flex; justify-content: space-between; margin-top: 45px; font-size: 10.5px; color: #64748b; }
          </style>
        </head>
        <body>
          <div style="border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; text-align: center;">
            ${headerHtml}
            <div><span class="badge">${isDueClearance ? 'Due Payment Clearance Receipt' : 'Official Sale Memo / Cash Receipt'}</span></div>
          </div>

          <div class="meta-grid">
            <div><span style="color: #64748b;">Receipt No:</span> <b>${receiptModalData.invoice_no}</b></div>
            <div style="text-align: right;"><span style="color: #64748b;">Date:</span> <b>${receiptModalData.sale_date}</b></div>
            <div><span style="color: #64748b;">Student:</span> <b>${receiptModalData.customer_name}</b> ${receiptModalData.contact_no ? `(${receiptModalData.contact_no})` : ''}</div>
            <div style="text-align: right;"><span style="color: #64748b;">Class:</span> <b>${receiptModalData.class_name}</b></div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 35px; text-align: center;">#</th>
                <th style="text-align: left;">${isDueClearance ? 'Settlement Details' : 'Item Description'}</th>
                <th style="text-align: right; width: 85px;">Price</th>
                <th style="text-align: center; width: 55px;">Qty</th>
                <th style="text-align: right; width: 95px;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsRows}
            </tbody>
          </table>

          <div class="totals-box">
            ${!isDueClearance ? `
              <div class="totals-row"><span style="color: #64748b;">Current Invoice Net:</span> <span style="font-family: monospace;">₹${Number(receiptModalData.net_amount).toFixed(2)}</span></div>${receiptModalData.previous_due > 0 ? `<div class="totals-row" style="color: #b91c1c;"><span>Previous Unpaid Due:</span> <span style="font-family: monospace;">+₹${Number(receiptModalData.previous_due).toFixed(2)}</span></div>` : ''}
              <div class="totals-row" style="font-weight: 800; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-top: 3px;">
                <span>Total Payable :</span>
                <span style="font-family: monospace;">₹${grossTotal.toFixed(2)}</span>
              </div>
            ` : `
              <div class="totals-row" style="color: #b91c1c;"><span>Previous Balance Due:</span> <span style="font-family: monospace;">₹${Number(receiptModalData.previous_due).toFixed(2)}</span></div>
              <div class="totals-row" style="font-weight: 700; color: #15803d;">
                <span>Amount Paid Today:</span>
                <span style="font-family: monospace;">-₹${Number(receiptModalData.paid_amount).toFixed(2)}</span>
              </div>
            `}

            <div class="totals-row" style="color: #15803d; font-weight: 700;">
              <span>Paid Via (${receiptModalData.payment_mode}):</span>
              <span style="font-family: monospace;">₹${Number(receiptModalData.paid_amount).toFixed(2)}</span>
            </div>

            <div class="totals-row due-tag" style="margin-top: 8px;">
              <span>Remaining Balance Due:</span>
              <span style="font-family: monospace;">₹${Number(receiptModalData.due_amount).toFixed(2)}</span>
            </div>
          </div>

          

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
    s.reg_no.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const filteredItems = itemsPool.filter(it =>
    it.item_name.toLowerCase().includes(itemSearchQuery.toLowerCase()) ||
    it.item_code.toLowerCase().includes(itemSearchQuery.toLowerCase())
  );

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Receipt size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Inventory Sell &amp; Due Collection</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Issue books, kits, and uniforms with automatic past due rollover, stock deduction, and payment gateway support
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('sell')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'sell' ? 'bg-[#17264A] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            New Item / Package Sale
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pay_due')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'pay_due' ? 'bg-[#17264A] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <WalletCards size={13} />
            <span>Pay Outstanding Dues</span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`flex items-center gap-2 p-3 rounded-xl border ${feedback.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span className="font-semibold">{feedback.message}</span>
        </div>
      )}

      {/* STUDENT LOOKUP (MANDATORY FOR BOTH TABS) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
            <UserCheck size={14} className="text-[#17264A]" />
            <span>Registered Student Selection (Mandatory)</span>
          </span>

          {activeTab === 'sell' && (
            <label className="flex items-center gap-2 cursor-pointer bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl">
              <input
                type="checkbox"
                checked={isManualClass}
                onChange={(e) => setIsManualClass(e.target.checked)}
                className="rounded accent-[#17264A]"
              />
              <span className="text-[10.5px] font-bold text-amber-900">
                Unrenewed / Manual Class Override (Buy items before renewal)
              </span>
            </label>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <div className="relative">
            <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
              Search Registered Student *
            </label>
            <input
              type="text"
              placeholder="Search Name or Reg No..."
              value={studentSearch}
              onFocus={() => setShowStudentDropdown(true)}
              onChange={(e) => {
                setStudentSearch(e.target.value);
                setShowStudentDropdown(true);
              }}
              className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
            />
            {showStudentDropdown && filteredStudents.length > 0 && (
              <div className="absolute top-full left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg divide-y">
                {filteredStudents.map((stu) => (
                  <div
                    key={stu.student_id}
                    onClick={() => handleSelectStudent(stu)}
                    className="p-2 hover:bg-slate-50 cursor-pointer text-[11px] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-slate-800">{stu.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">Reg: {stu.reg_no}</div>
                    </div>
                    <span className="text-[10px] font-bold bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">Select</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Enrolled Name</label>
            <div className={`border rounded-xl px-3 py-1.5 text-xs font-bold ${selectedStudent ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-100 border-slate-200 text-slate-400'}`}>
              {selectedStudent ? selectedStudent.name : 'No Student Selected'}
            </div>
          </div>

          <div>
            <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
              Class {isManualClass ? '(Manual Override)' : '(Auto)'}
            </label>
            <select
              value={selectedClassId}
              disabled={!isManualClass && Boolean(selectedStudent)}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none disabled:opacity-60"
            >
              <option value="">-- Choose Class --</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.class_name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Current Inventory Due</label>
            <div className={`border rounded-xl px-3 py-1.5 text-xs font-mono font-bold flex items-center justify-between ${studentCurrentDue > 0 ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <span>Balance:</span>
              <span>₹{studentCurrentDue.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* TAB 1: NEW SALE */}
      {activeTab === 'sell' && (
        <form onSubmit={handleSaleSubmit} className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
              <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                <ShoppingBag size={14} className="text-[#17264A]" />
                <span>Cart Items &amp; Package Assembly</span>
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedPackageToAdd}
                  onChange={(e) => {
                    setSelectedPackageToAdd(e.target.value);
                    if (e.target.value) handleAddPackage(e.target.value);
                  }}
                  className="border border-indigo-200 bg-indigo-50 text-indigo-900 rounded-xl px-3 py-1.5 text-xs font-bold outline-none cursor-pointer"
                >
                  <option value="">+ Add Kit / Package...</option>
                  {packagesPool.map(pkg => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.package_name} (₹{pkg.final_amount})
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <input
                    type="text"
                    placeholder="+ Search Individual Item..."
                    value={itemSearchQuery}
                    onChange={(e) => setItemSearchQuery(e.target.value)}
                    className="border border-slate-200 bg-slate-50 rounded-xl px-3 py-1.5 text-xs font-semibold outline-none focus:bg-white w-64"
                  />
                  {itemSearchQuery && (
                    <div className="absolute right-0 top-full z-30 mt-1 w-80 max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl divide-y">
                      {filteredItems.map(it => (
                        <div
                          key={it.id}
                          onClick={() => handleAddIndividualItem(it)}
                          className="p-2 hover:bg-slate-50 cursor-pointer flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-800">{it.item_name}</div>
                            <div className="text-[10px] font-mono text-slate-400">
                              ₹{it.sell_price} | Stock: <b className={it.stock_quantity <= 3 ? 'text-rose-600' : 'text-slate-600'}>{it.stock_quantity}</b> {it.unit}
                            </div>
                          </div>
                          <span className="p-1 rounded bg-[#17264A] text-white"><Plus size={12} /></span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Cart Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              {cartItems.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <ShoppingBag size={24} className="mx-auto mb-2 opacity-40" />
                  <p>Cart is empty. Add a package or search individual items above.</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3">Item Details</th>
                      <th className="py-2.5 px-3">Source</th>
                      <th className="py-2.5 px-3 w-32 text-right">Price (₹)</th>
                      <th className="py-2.5 px-3 w-28 text-center">Quantity</th>
                      <th className="py-2.5 px-3 w-32 text-right">Subtotal (₹)</th>
                      <th className="py-2.5 px-3 w-14 text-center">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {cartItems.map((it, idx) => (
                      <tr key={it.cart_uid} className="hover:bg-slate-50 transition">
                        <td className="py-2.5 px-3 text-center font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{it.item_name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">Stock Left: {it.remaining_stock} {it.unit}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          {it.package_id > 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                              {it.package_name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                              Direct
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">₹it.unit_price.toFixed(2)</td>
                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="number"
                            min="1"
                            max={it.remaining_stock}
                            value={it.quantity}
                            onChange={(e) => handleQuantityChange(idx, e.target.value)}
                            className="w-16 text-center border rounded-lg px-2 py-1 text-xs font-mono font-bold bg-white outline-none"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          ₹{(it.unit_price * it.quantity).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(idx)}
                            className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Payment & Checkout Panel: Math Breakdown explicitly shown */}
          {cartItems.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider block border-b pb-2">
                Step 3: Payment &amp; Student Due Recording
              </span>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">Payment Method *</label>
                  <div className="grid grid-cols-3 gap-1">
                    {['Cash', 'UPI', 'Online Payment'].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPaymentMode(mode)}
                        className={`py-1.5 text-[10.5px] font-bold rounded-lg border transition-all cursor-pointer ${
                          paymentMode === mode
                            ? 'bg-[#17264A] text-white border-slate-900 shadow-sm'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {mode === 'Online Payment' ? 'Online' : mode}
                      </button>
                    ))}
                  </div>

                  {paymentMode === 'UPI' && (
                    <div className="mt-2.5">
                      <label className="text-[10px] font-bold text-slate-700 block mb-1">12-Digit UTR Number *</label>
                      <input
                        type="text"
                        required
                        value={transactionRef}
                        onChange={(e) => setTransactionRef(e.target.value)}
                        placeholder="e.g. 4239XXXXXXXX"
                        className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono outline-none"
                      />
                    </div>
                  )}

                  {paymentMode === 'Online Payment' && (
                    <div className="mt-2.5 rounded-xl border border-sky-100 bg-sky-50 p-2 text-[10.5px] text-sky-800">
                      Razorpay Gateway will open on clicking confirm.
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Discount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold bg-slate-50 focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Paid / Collected Amount (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    placeholder={totals.grossPayable.toFixed(2)}
                    className="w-full border border-emerald-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-emerald-800 bg-emerald-50/50 focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Remarks</label>
                  <input
                    type="text"
                    placeholder="e.g. Cleared with previous due"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                  />
                </div>
              </div>

              {/* Action Bar showing (Invoice Net + Old Due) - Paid = New Due */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-[11px] text-slate-500">Invoice Net: <b>₹{totals.invoiceNet.toFixed(2)}</b></div>
                  {totals.oldDue > 0 && (
                    <div className="text-[11px] text-rose-600 font-bold">Previous Due: +₹{totals.oldDue.toFixed(2)}</div>
                  )}
                </div>

                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase">Total Payable</span>
                    <span className="text-sm font-mono font-bold text-slate-900">₹{totals.grossPayable.toFixed(2)}</span>
                  </div>

                  <div className="text-right border-l pl-4 border-slate-200">
                    <span className="block text-[10px] font-bold text-emerald-700 uppercase">Paid Now</span>
                    <span className="text-sm font-mono font-bold text-emerald-700">₹{totals.paid.toFixed(2)}</span>
                  </div>

                  <div className="text-right border-l pl-4 border-slate-200">
                    <span className="block text-[11px] font-bold text-rose-700 uppercase">Remaining Due</span>
                    <span className={`text-lg font-mono font-bold ${totals.due > 0 ? 'text-rose-700' : 'text-slate-400'}`}>
                      ₹{totals.due.toFixed(2)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !selectedStudent}
                    className="px-6 py-2.5 rounded-xl font-bold text-xs bg-[#17264A] text-white hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    {submitting ? <Loader2 size={14} className="animate-spin" /> : <Receipt size={14} />}
                    <span>{paymentMode === 'Online Payment' ? 'Pay via Razorpay' : 'Confirm Sale & Print Receipt'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      )}

      {/* TAB 2: DUE CLEARANCE */}
      {activeTab === 'pay_due' && (
        <form onSubmit={handleClearDuePayment} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <span className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <WalletCards size={15} className="text-[#17264A]" />
              <span>Settle Student Outstanding Inventory Dues</span>
            </span>
          </div>

          {!selectedStudent ? (
            <div className="py-12 text-center text-slate-400">
              <UserCheck size={28} className="mx-auto mb-2 opacity-40" />
              <p>Please search and select a registered student above to review their dues.</p>
            </div>
          ) : studentCurrentDue <= 0 ? (
            <div className="py-12 text-center text-emerald-700">
              <CheckCircle2 size={32} className="mx-auto mb-2" />
              <h3 className="font-bold text-sm">No Outstanding Dues</h3>
              <p className="text-[11px] text-slate-500 mt-1">This student has zero pending inventory dues.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-rose-900 block">Total Outstanding Due Balance</span>
                  <p className="text-[10px] text-rose-700">Accumulated from previous partial or unpaid purchases.</p>
                </div>
                <div className="text-xl font-mono font-extrabold text-rose-700">
                  ₹{studentCurrentDue.toFixed(2)}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">Payment Method *</label>
                  <div className="grid grid-cols-3 gap-1">
                    {['Cash', 'UPI', 'Online Payment'].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPaymentMode(mode)}
                        className={`py-1.5 text-[10.5px] font-bold rounded-lg border transition-all cursor-pointer ${
                          paymentMode === mode
                            ? 'bg-[#17264A] text-white border-slate-900 shadow-sm'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {mode === 'Online Payment' ? 'Online' : mode}
                      </button>
                    ))}
                  </div>

                  {paymentMode === 'UPI' && (
                    <div className="mt-2.5">
                      <label className="text-[10px] font-bold text-slate-700 block mb-1">12-Digit UTR Number *</label>
                      <input
                        type="text"
                        required
                        value={transactionRef}
                        onChange={(e) => setTransactionRef(e.target.value)}
                        placeholder="e.g. 4239XXXXXXXX"
                        className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Amount to Pay Now (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    max={studentCurrentDue}
                    required
                    value={dueClearAmount}
                    onChange={(e) => setDueClearAmount(e.target.value)}
                    placeholder="Enter amount..."
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 focus:bg-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setDueClearAmount(String(studentCurrentDue))}
                    className="text-[10px] text-emerald-700 font-bold underline mt-1 cursor-pointer"
                  >
                    Pay Full Balance (₹{studentCurrentDue.toFixed(2)})
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Settlement Note</label>
                  <input
                    type="text"
                    placeholder="e.g. Due clearance"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl font-bold text-xs bg-[#17264A] text-white hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  {submitting ? <Loader2 size={14} className="animate-spin" /> : <WalletCards size={14} />}
                  <span>{paymentMode === 'Online Payment' ? 'Pay via Razorpay' : 'Record Due Payment & Print Slip'}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* FULL-APP RECEIPT MODAL */}
      {receiptModalData && createPortal(
        <div 
          className="fixed inset-0 z-[999999] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto"
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-4 my-auto animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <Receipt size={14} /> Receipt Generated ({receiptModalData.invoice_no})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenPrintPreview}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] text-white text-xs font-bold hover:bg-slate-800 cursor-pointer shadow-xs transition-colors"
                >
                  <Printer size={13} />
                  <span>Print Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptModalData(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Receipt Content */}
            <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-4 font-sans text-xs shadow-xs">
              <div className="border-b border-slate-200 pb-4 text-center">
                {companyInfo?.full_header_url ? (
                  <div className="w-full max-h-24 overflow-hidden flex items-center justify-center mb-2">
                    <img src={companyInfo.full_header_url} alt="Header" className="max-h-20 max-w-full object-contain" />
                  </div>
                ) : (
                  <h1 className="text-base font-extrabold text-slate-900 tracking-wide uppercase">
                    {companyInfo?.company_name || 'RDB EDUCATIONAL SUPPLIES'}
                  </h1>
                )}
                <div className="inline-block px-3 py-0.5 bg-slate-100 rounded-full text-[10px] font-bold text-slate-700 uppercase tracking-widest mt-2 border border-slate-200">
                  {receiptModalData.is_due_clearance ? 'Due Payment Clearance Receipt' : 'Official Sale Memo'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] border-b border-slate-100 pb-3">
                <div>
                  <span className="text-slate-400">Receipt No: </span>
                  <strong className="font-mono text-slate-800">{receiptModalData.invoice_no}</strong>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Date: </span>
                  <strong className="text-slate-800">{receiptModalData.sale_date}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Student: </span>
                  <strong className="text-slate-800">{receiptModalData.customer_name}</strong>
                  {receiptModalData.contact_no && <span className="text-slate-400"> ({receiptModalData.contact_no})</span>}
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Class: </span>
                  <strong className="text-slate-800">{receiptModalData.class_name}</strong>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-700">
                    <th className="py-2 px-2 w-8 text-center">#</th>
                    <th className="py-2 px-2">{receiptModalData.is_due_clearance ? 'Settlement Details' : 'Item Description'}</th>
                    <th className="py-2 px-2 text-right">Price</th>
                    <th className="py-2 px-2 text-center">Qty</th>
                    <th className="py-2 px-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receiptModalData.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-2 text-center text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-2 px-2 font-bold text-slate-800">{it.item_name}</td>
                      <td className="py-2 px-2 text-right font-mono">₹{Number(it.unit_price).toFixed(2)}</td>
                      <td className="py-2 px-2 text-center font-mono">{it.quantity}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-slate-800">
                        ₹{(Number(it.unit_price) * Number(it.quantity)).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Exact Mathematical Breakdown */}
              <div className="border-t border-slate-200 pt-3 space-y-1.5 text-xs">
                {!receiptModalData.is_due_clearance ? (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>Current Invoice Net:</span>
                      <span className="font-mono">₹{Number(receiptModalData.net_amount).toFixed(2)}</span>
                    </div>
                    {receiptModalData.previous_due > 0 && (
                      <div className="flex justify-between text-rose-600 font-semibold">
                        <span>Previous Unpaid Due:</span>
                        <span className="font-mono">+₹{Number(receiptModalData.previous_due).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-slate-900 border-t pt-1.5">
                      <span>Total Payable :</span>
                      <span className="font-mono text-sm">
                        ₹{(Number(receiptModalData.net_amount) + Number(receiptModalData.previous_due || 0)).toFixed(2)}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-rose-600 font-semibold">
                      <span>Previous Balance Due:</span>
                      <span className="font-mono">₹{Number(receiptModalData.previous_due).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 border-t pt-1.5">
                      <span>Amount Paid Today:</span>
                      <span className="font-mono text-sm text-emerald-700">-₹{Number(receiptModalData.paid_amount).toFixed(2)}</span>
                    </div>
                  </>
                )}

                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Paid Via ({receiptModalData.payment_mode}):</span>
                  <span className="font-mono">₹{Number(receiptModalData.paid_amount).toFixed(2)}</span>
                </div>

                <div className="flex justify-between text-rose-700 font-bold bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200 mt-2">
                  <span>Remaining Balance Due:</span>
                  <span className="font-mono font-extrabold text-sm">₹{Number(receiptModalData.due_amount).toFixed(2)}</span>
                </div>
              </div>

              {/* Footer Attribution with Created By User */}
              <div className="pt-6 flex justify-between items-end text-[10px] text-slate-500">
                
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}