import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Receipt, Search, RefreshCw, Printer, Eye, X, 
  IndianRupee, User, Filter, AlertCircle, Loader2,
  CheckCircle2, Clock, WalletCards
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function InventoryReceiptsList({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');

  const [activeReceipt, setActiveReceipt] = useState(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [companyInfo, setCompanyInfo] = useState(null);

  // 1. Fetch Receipts History List
  const fetchReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_sale_action.php?action=get_sales_history&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setReceipts(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load receipts list:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  const fetchCompanyInfo = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_sale_action.php?action=sale_metadata&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success' && json.company_info) {
        setCompanyInfo(json.company_info);
      }
    } catch (err) {
      console.error(err);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchReceipts();
    fetchCompanyInfo();
  }, [fetchReceipts, fetchCompanyInfo]);

  // 2. Open Receipt Modal with Complete Line Items & Exact Mathematical Due State
  const handleOpenReceiptModal = async (sale) => {
    setLoadingReceipt(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/inventory_sale_action.php?action=get_sale_receipt&sale_id=${sale.id}&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const rc = json.receipt;
        const isDueClearance = Boolean(json.is_due_clearance);

        setActiveReceipt({
          invoice_no: rc.invoice_no,
          sale_date: rc.sale_date,
          customer_name: rc.customer_name,
          contact_no: rc.contact_no,
          class_name: json.class_name,
          payment_mode: rc.payment_mode,
          transaction_ref: rc.remarks || '',
          items: json.items || [],
          subtotal: parseFloat(rc.subtotal_amount || 0),
          discount: parseFloat(rc.discount_amount || 0),
          net_amount: parseFloat(rc.net_amount || 0),
          paid_amount: parseFloat(rc.paid_amount || 0),
          previous_due: parseFloat(json.previous_due || 0),
          due_amount: parseFloat(rc.due_amount || 0),
          is_due_clearance: isDueClearance
        });

        if (json.company_info) {
          setCompanyInfo(json.company_info);
        }
      }
    } catch (err) {
      console.error(err);
      alert('Unable to load receipt details.');
    } finally {
      setLoadingReceipt(false);
    }
  };

  // 3. Isolated Print Window with Auto-Trigger
  const handlePrint = (data = activeReceipt) => {
    if (!data) return;

    const printWindow = window.open('', '_blank', 'width=850,height=900');
    if (!printWindow) {
      alert("Pop-up blocked. Please allow pop-ups for this site to preview and print.");
      return;
    }

    const isDueClearance = Boolean(data.is_due_clearance);

    const itemsRows = (data.items || []).map((it, idx) => `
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

    const grossTotal = Number(data.net_amount) + Number(data.previous_due || 0);

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Receipt - ${data.invoice_no}</title>
          <style>
            @page { size: auto; margin: 15mm 12mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 24px; color: #1e293b; font-size: 12px; }
            .badge { display: inline-block; padding: 3px 12px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 999px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 6px; }
            .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; padding: 10px 0; margin: 14px 0; font-size: 11.5px; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th { background: #f8fafc; border: 1px solid #e2e8f0; padding: 8px 10px; font-weight: 700; font-size: 11px; text-transform: uppercase; color: #334155; }
            .totals-box { border-top: 2px solid #0f172a; margin-top: 14px; padding-top: 10px; font-size: 12px; }
            .totals-row { display: flex; justify-content: space-between; padding: 3.5px 0; }
            .due-tag { background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; padding: 6px 12px; border-radius: 8px; font-weight: 700; font-size: 12.5px; }
            .footer-sig { display: flex; justify-content: space-between; margin-top: 55px; font-size: 10.5px; color: #64748b; }
          </style>
        </head>
        <body>
          <div style="border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; text-align: center;">
            ${headerHtml}
            <div><span class="badge">${isDueClearance ? 'Due Payment Clearance Receipt' : 'Official Sale Memo / Cash Receipt'}</span></div>
          </div>

          <div class="meta-grid">
            <div><span style="color: #64748b;">Receipt No:</span> <b>${data.invoice_no}</b></div>
            <div style="text-align: right;"><span style="color: #64748b;">Date:</span> <b>${data.sale_date}</b></div>
            <div><span style="color: #64748b;">Student:</span> <b>${data.customer_name}</b> ${data.contact_no ? `(${data.contact_no})` : ''}</div>
            <div style="text-align: right;"><span style="color: #64748b;">Class:</span> <b>${data.class_name || 'General'}</b></div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 35px; text-align: center;">#</th>
                <th style="text-align: left;">${isDueClearance ? 'Settlement Description' : 'Item Description'}</th>
                <th style="text-align: right; width: 95px;">${isDueClearance ? 'Cleared' : 'Price'}</th>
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
              <div class="totals-row"><span style="color: #64748b;">Current Invoice Net:</span> <span style="font-family: monospace;">₹${Number(data.net_amount).toFixed(2)}</span></div>${data.previous_due > 0 ? `<div class="totals-row" style="color: #b91c1c;"><span>Previous Unpaid Due:</span> <span style="font-family: monospace;">+₹${Number(data.previous_due).toFixed(2)}</span></div>` : ''}
              <div class="totals-row" style="font-weight: 800; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-top: 3px;">
                <span>Total Payable :</span>
                <span style="font-family: monospace;">₹${grossTotal.toFixed(2)}</span>
              </div>
            ` : `
              <div class="totals-row" style="color: #b91c1c;"><span>Previous Balance Due:</span> <span style="font-family: monospace;">₹${Number(data.previous_due).toFixed(2)}</span></div>
              <div class="totals-row" style="font-weight: 700; color: #15803d;">
                <span>Amount Paid Today:</span>
                <span style="font-family: monospace;">-₹${Number(data.paid_amount).toFixed(2)}</span>
              </div>
            `}

            <div class="totals-row" style="color: #15803d; font-weight: 700;">
              <span>Paid Via (${data.payment_mode}):</span>
              <span style="font-family: monospace;">₹${Number(data.paid_amount).toFixed(2)}</span>
            </div>

            <div class="totals-row due-tag" style="margin-top: 8px;">
              <span>Remaining Balance Due:</span>
              <span style="font-family: monospace;">₹${Number(data.due_amount).toFixed(2)}</span>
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

  // 4. Filtering Logic
  const filteredReceipts = useMemo(() => {
    return receipts.filter(rc => {
      const q = searchTerm.toLowerCase();
      const matchSearch = (
        rc.invoice_no?.toLowerCase().includes(q) ||
        rc.customer_name?.toLowerCase().includes(q) ||
        rc.contact_no?.toLowerCase().includes(q) ||
        rc.class_name?.toLowerCase().includes(q)
      );

      const matchStatus = statusFilter === 'ALL' || rc.payment_status === statusFilter;
      const matchMode = modeFilter === 'ALL' || rc.payment_mode === modeFilter;

      return matchSearch && matchStatus && matchMode;
    });
  }, [receipts, searchTerm, statusFilter, modeFilter]);

  const stats = useMemo(() => {
    const totalCollected = filteredReceipts.reduce((sum, r) => sum + parseFloat(r.paid_amount || 0), 0);
    const totalOutstandingDue = filteredReceipts.reduce((sum, r) => sum + parseFloat(r.due_amount || 0), 0);
    return { count: filteredReceipts.length, totalCollected, totalOutstandingDue };
  }, [filteredReceipts]);

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Printer size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Inventory Receipts Register</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Browse, inspect, and reprint all cash memos, student item sales, and due payment clearance receipts
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchReceipts}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span className="font-semibold">Refresh List</span>
        </button>
      </div>

      {/* Summary Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-slate-400 block">Total Receipts Filtered</span>
            <span className="text-lg font-bold text-slate-800">{stats.count}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
            <Receipt size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-emerald-600 block">Total Collected Amount</span>
            <span className="text-lg font-bold font-mono text-emerald-700">₹{stats.totalCollected.toFixed(2)}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={18} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10.5px] uppercase font-bold text-rose-600 block">Total Remaining Due</span>
            <span className="text-lg font-bold font-mono text-rose-700">₹{stats.totalOutstandingDue.toFixed(2)}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700">
            <Clock size={18} />
          </div>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search receipt no, student name, class..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600">
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="Paid">Paid Fully</option>
            <option value="Partial">Partial (Has Due)</option>
            <option value="Due">Unpaid / Full Due</option>
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
          >
            <option value="ALL">All Payment Modes</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI / UTR</option>
            <option value="Online Payment">Online Payment</option>
          </select>
        </div>
      </div>

      {/* Receipts Table with Clean Columns */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
            <p>Loading receipts archive...</p>
          </div>
        ) : filteredReceipts.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <Receipt size={32} className="mx-auto mb-2 opacity-40" />
            <p>No receipt transactions match your criteria.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Receipt No</th>
                <th className="py-3 px-3.5">Type</th>
                <th className="py-3 px-3.5">Date</th>
                <th className="py-3 px-3.5">Student &amp; Class</th>
                <th className="py-3 px-3.5 text-center">Mode</th>
                <th className="py-3 px-3.5 text-right">Invoice Net</th>
                <th className="py-3 px-3.5 text-right">Paid Amount</th>
                <th className="py-3 px-3.5 text-right">Balance Due</th>
                <th className="py-3 px-3.5 text-center">Status</th>
                <th className="py-3 px-3.5 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredReceipts.map((rc, idx) => {
                const isClearance = Boolean(rc.is_due_clearance);
                const dueVal = parseFloat(rc.due_amount || 0);

                return (
                  <tr key={rc.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                    
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-900">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                        {rc.invoice_no}
                      </span>
                    </td>

                    <td className="py-3 px-3.5">
                      {isClearance ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                          Due Payment
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          Item Sale
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 font-semibold text-slate-600 whitespace-nowrap">
                      {rc.sale_date}
                    </td>

                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-800">{rc.customer_name}</div>
                      <div className="text-[10px] text-slate-400 font-semibold">{rc.class_name}</div>
                    </td>

                    <td className="py-3 px-3.5 text-center">
                      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                        {rc.payment_mode || 'Cash'}
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono text-slate-700 font-semibold">
                      {isClearance ? (
                        <span className="text-slate-400 font-normal">—</span>
                      ) : (
                        `₹${parseFloat(rc.net_amount).toFixed(2)}`
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-700">
                      ₹{parseFloat(rc.paid_amount).toFixed(2)}
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono font-bold">
                      {dueVal > 0 ? (
                        <span className="text-rose-600">₹{dueVal.toFixed(2)}</span>
                      ) : (
                        <span className="text-slate-400">₹0.00</span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        rc.payment_status === 'Paid' 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : rc.payment_status === 'Partial'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {rc.payment_status}
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenReceiptModal(rc)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                          title="View Receipt Details"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenReceiptModal(rc)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                          title="Print Receipt"
                        >
                          <Printer size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* FULL-APP RECEIPT MODAL */}
      {activeReceipt && createPortal(
        <div 
          className="fixed inset-0 z-[999999] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto"
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-4 my-auto animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <Receipt size={14} /> Receipt Memo ({activeReceipt.invoice_no})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePrint(activeReceipt)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] text-white text-xs font-bold hover:bg-slate-800 cursor-pointer shadow-xs transition-colors"
                >
                  <Printer size={13} />
                  <span>Print Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveReceipt(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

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
                  {activeReceipt.is_due_clearance ? 'Due Payment Clearance Receipt' : 'Official Sale Memo'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] border-b border-slate-100 pb-3">
                <div>
                  <span className="text-slate-400">Receipt No: </span>
                  <strong className="font-mono text-slate-800">{activeReceipt.invoice_no}</strong>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Date: </span>
                  <strong className="text-slate-800">{activeReceipt.sale_date}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Student: </span>
                  <strong className="text-slate-800">{activeReceipt.customer_name}</strong>
                  {activeReceipt.contact_no && <span className="text-slate-400"> ({activeReceipt.contact_no})</span>}
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Class: </span>
                  <strong className="text-slate-800">{activeReceipt.class_name}</strong>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-700">
                    <th className="py-2 px-2 w-8 text-center">#</th>
                    <th className="py-2 px-2">{activeReceipt.is_due_clearance ? 'Settlement Description' : 'Description'}</th>
                    <th className="py-2 px-2 text-right">Price</th>
                    <th className="py-2 px-2 text-center">Qty</th>
                    <th className="py-2 px-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeReceipt.items.map((it, idx) => (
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
                {!activeReceipt.is_due_clearance ? (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>Current Invoice Net:</span>
                      <span className="font-mono">₹{Number(activeReceipt.net_amount).toFixed(2)}</span>
                    </div>
                    {activeReceipt.previous_due > 0 && (
                      <div className="flex justify-between text-rose-600 font-semibold">
                        <span>Previous Unpaid Due:</span>
                        <span className="font-mono">+₹{Number(activeReceipt.previous_due).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-slate-900 border-t pt-1.5">
                      <span>Total Payable :</span>
                      <span className="font-mono text-sm">
                        ₹{(Number(activeReceipt.net_amount) + Number(activeReceipt.previous_due || 0)).toFixed(2)}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-rose-600 font-semibold">
                      <span>Previous Balance Due:</span>
                      <span className="font-mono">₹{Number(activeReceipt.previous_due).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 border-t pt-1.5">
                      <span>Amount Paid Today:</span>
                      <span className="font-mono text-sm text-emerald-700">-₹{Number(activeReceipt.paid_amount).toFixed(2)}</span>
                    </div>
                  </>
                )}

                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Paid Amount ({activeReceipt.payment_mode}):</span>
                  <span className="font-mono">₹{Number(activeReceipt.paid_amount).toFixed(2)}</span>
                </div>

                <div className="flex justify-between text-rose-700 font-bold bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200 mt-2">
                  <span>Remaining Balance Due:</span>
                  <span className="font-mono font-extrabold text-sm">₹{Number(activeReceipt.due_amount).toFixed(2)}</span>
                </div>
              </div>

              <div className="pt-8 flex justify-between items-end text-[10px] text-slate-500">
                
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}