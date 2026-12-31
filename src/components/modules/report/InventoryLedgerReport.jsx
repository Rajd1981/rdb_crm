import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Calendar, Printer, RefreshCw, IndianRupee, CreditCard, 
  Wallet, Landmark, Receipt, Download, Loader2, Search,
  X, Users, Filter, ArrowUpRight, Package, Tag, Layers
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function InventoryLedgerReport({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const todayStr = new Date().toISOString().split('T')[0];
  const firstOfMonthStr = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

  const [fromDate, setFromDate] = useState(firstOfMonthStr);
  const [toDate, setToDate] = useState(todayStr);
  const [selectedType, setSelectedType] = useState('ALL'); // 'ALL' | 'SALE' | 'DUE_CLEARANCE'
  const [selectedUser, setSelectedUser] = useState('ALL');

  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'cash' | 'bank' | 'online'
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch report data from inventory_ledger_report.php
  const fetchInventoryReport = useCallback(async (fDate, tDate, typeVal, userVal) => {
    setLoading(true);
    try {
      const url = `${API_BASE_URL}/inventory_ledger_report.php?action=get_report&branch_id=${branchId}&session_id=${sessionId}&from_date=${fDate}&to_date=${tDate}&type=${typeVal}&created_by=${encodeURIComponent(userVal)}`;
      const res = await fetch(url, {
        headers: { 'X-Session-Id': String(sessionId) }
      });
      const data = await res.json();
      if (data.status === 'success') {
        setReportData(data);
      } else {
        setReportData(null);
      }
    } catch (err) {
      console.error('Failed to fetch inventory report:', err);
      setReportData(null);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchInventoryReport(fromDate, toDate, selectedType, selectedUser);
  }, [fetchInventoryReport, fromDate, toDate, selectedType, selectedUser]);

  // Direct FPDF Report generation
  const handlePrintPdf = () => {
    const pdfUrl = `${API_BASE_URL}/inventory_ledger_report.php?action=print_pdf&branch_id=${branchId}&session_id=${sessionId}&from_date=${fromDate}&to_date=${toDate}&type=${selectedType}&created_by=${encodeURIComponent(selectedUser)}`;
    window.open(pdfUrl, '_blank');
  };

  const totals = reportData?.totals || {
    total_sales_value: 0,
    total_collected: 0,
    total_due: 0,
    cash_total: 0,
    bank_total: 0,
    online_total: 0,
    sales_count: 0,
    clearance_count: 0,
    count: 0
  };

  const categorized = reportData?.categorized || { cash: [], bank: [], online: [] };
  const staffList = reportData?.staff_list || [];

  // Filter based on active tab and search input
  const displayedList = useMemo(() => {
    const list = activeTab === 'all' 
      ? (reportData?.all_transactions || [])
      : (categorized[activeTab] || []);

    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase();
    return list.filter((item) =>
      item.invoice_no?.toLowerCase().includes(q) ||
      item.customer_name?.toLowerCase().includes(q) ||
      item.reg_no?.toLowerCase().includes(q) ||
      item.uid?.toLowerCase().includes(q) ||
      item.class_name?.toLowerCase().includes(q) ||
      item.remarks?.toLowerCase().includes(q) ||
      item.created_by?.toLowerCase().includes(q)
    );
  }, [reportData, activeTab, categorized, searchQuery]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner & Control Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-amber-400 shadow-sm">
            <Package size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Inventory Sales &amp; Settlement Register</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Audit book, kit, and uniform sales, due collections, and cashier settlements
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* From Date */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-2.5 py-1.5 rounded-xl">
            <span className="text-[10px] font-bold text-slate-400 uppercase">From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            />
          </div>

          {/* To Date */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-2.5 py-1.5 rounded-xl">
            <span className="text-[10px] font-bold text-slate-400 uppercase">To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            />
          </div>

          {/* Type Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-2.5 py-1.5 rounded-xl">
            <Tag size={13} className="text-slate-400" />
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            >
              <option value="ALL">All Entries</option>
              <option value="SALE">Item Sales Only</option>
              <option value="DUE_CLEARANCE">Due Settlements Only</option>
            </select>
          </div>

          {/* Staff Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-2.5 py-1.5 rounded-xl">
            <Users size={13} className="text-slate-400" />
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            >
              <option value="ALL">All Staff</option>
              {staffList.map((user) => (
                <option key={user} value={user}>
                  {user}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => fetchInventoryReport(fromDate, toDate, selectedType, selectedUser)}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh Report"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          {/* FPDF Print Report Button */}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition cursor-pointer"
          >
            <Printer size={14} />
            <span>Print PDF Statement</span>
          </button>
        </div>
      </div>

      {/* Summary Channel Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Cash Channel Card */}
        <div 
          onClick={() => setActiveTab('cash')}
          className={`cursor-pointer border rounded-2xl p-4 transition-all ${
            activeTab === 'cash' 
              ? 'ring-2 ring-emerald-500 border-emerald-400 bg-emerald-50/60 shadow-xs' 
              : 'bg-white border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Cash Collections</span>
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <Wallet size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-emerald-700 mt-2">
            ₹{totals.cash_total.toFixed(2)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">
            {categorized.cash.length} Receipts
          </span>
        </div>

        {/* Bank & UPI Channel Card */}
        <div 
          onClick={() => setActiveTab('bank')}
          className={`cursor-pointer border rounded-2xl p-4 transition-all ${
            activeTab === 'bank' 
              ? 'ring-2 ring-indigo-500 border-indigo-400 bg-indigo-50/60 shadow-xs' 
              : 'bg-white border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Bank &amp; UPI Collections</span>
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-800">
              <Landmark size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-indigo-700 mt-2">
            ₹{totals.bank_total.toFixed(2)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">
            {categorized.bank.length} Transactions
          </span>
        </div>

        {/* Online Gateway Card */}
        <div 
          onClick={() => setActiveTab('online')}
          className={`cursor-pointer border rounded-2xl p-4 transition-all ${
            activeTab === 'online' 
              ? 'ring-2 ring-sky-500 border-sky-400 bg-sky-50/60 shadow-xs' 
              : 'bg-white border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Online Gateways</span>
            <div className="p-2 rounded-xl bg-sky-100 text-sky-800">
              <CreditCard size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-sky-700 mt-2">
            ₹{totals.online_total.toFixed(2)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">
            {categorized.online.length} Disbursals
          </span>
        </div>

        {/* Grand Total Realized Card */}
        <div 
          onClick={() => setActiveTab('all')}
          className={`cursor-pointer border rounded-2xl p-4 transition-all ${
            activeTab === 'all' 
              ? 'ring-2 ring-slate-800 border-slate-800 bg-[#0f172a] text-white shadow-sm' 
              : 'bg-white border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[10.5px] uppercase font-bold ${activeTab === 'all' ? 'text-slate-300' : 'text-slate-500'}`}>
              Total Revenue Realized
            </span>
            <div className={`p-2 rounded-xl ${activeTab === 'all' ? 'bg-white/10 text-amber-400' : 'bg-slate-100 text-slate-800'}`}>
              <IndianRupee size={16} />
            </div>
          </div>
          <div className={`text-lg font-bold font-mono mt-2 ${activeTab === 'all' ? 'text-amber-400' : 'text-slate-900'}`}>
            ₹{totals.total_collected.toFixed(2)}
          </div>
          <span className={`text-[10px] ${activeTab === 'all' ? 'text-slate-400' : 'text-slate-500'}`}>
            {totals.count} Total Transactions ({totals.sales_count} Sales, {totals.clearance_count} Dues)
          </span>
        </div>
      </div>

      {/* Tabs Filter Bar & Search */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
              activeTab === 'all' ? 'bg-[#0f172a] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Channels ({reportData?.all_transactions?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cash')}
            className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
              activeTab === 'cash' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Cash ({categorized.cash.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bank')}
            className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
              activeTab === 'bank' ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Bank &amp; UPI ({categorized.bank.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('online')}
            className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
              activeTab === 'online' ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Online Gateways ({categorized.online.length})
          </button>
        </div>

        {/* Real-time search */}
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-xs w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search invoice, student, cashier..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Itemized Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
            <p>Compiling inventory transaction records...</p>
          </div>
        ) : displayedList.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Receipt size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No inventory transactions found for this criteria.</p>
            <span className="text-[11px] text-slate-400">Adjust the date range or filters above.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Invoice No</th>
                <th className="py-3 px-3.5">Type</th>
                <th className="py-3 px-3.5">Date</th>
                <th className="py-3 px-3.5">Student Details</th>
                <th className="py-3 px-3.5">Class</th>
                <th className="py-3 px-3.5 text-center">Mode</th>
                <th className="py-3 px-3.5 text-right">Invoice Net</th>
                <th className="py-3 px-3.5 text-right">Paid Amount</th>
                <th className="py-3 px-3.5 text-right">Balance Due</th>
                <th className="py-3 px-3.5 text-center">Cashier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayedList.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                  
                  {/* Invoice No */}
                  <td className="py-3 px-3.5 font-mono font-bold text-slate-900">
                    <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                      {row.invoice_no}
                    </span>
                  </td>

                  {/* Type */}
                  <td className="py-3 px-3.5">
                    {row.is_due_clearance ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                        Due Pay
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        Item Sale
                      </span>
                    )}
                  </td>

                  {/* Date */}
                  <td className="py-3 px-3.5 font-semibold text-slate-600 whitespace-nowrap">
                    {row.sale_date}
                  </td>

                  {/* Student Details */}
                  <td className="py-3 px-3.5">
                    <div className="font-bold text-slate-800">{row.customer_name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      Reg: {row.reg_no || '—'} | UID: {row.uid || '—'}
                    </div>
                  </td>

                  {/* Class */}
                  <td className="py-3 px-3.5 font-semibold text-slate-700">
                    {row.class_name}
                  </td>

                  {/* Mode */}
                  <td className="py-3 px-3.5 text-center">
                    <span className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold ${
                      row.channel_type === 'Cash' 
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : row.channel_type === 'Bank'
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        : 'bg-sky-50 text-sky-700 border border-sky-200'
                    }`}>
                      {row.payment_mode || 'Cash'}
                    </span>
                  </td>

                  {/* Invoice Net */}
                  <td className="py-3 px-3.5 text-right font-mono text-slate-600">
                    {row.is_due_clearance ? (
                      <span className="text-slate-400 font-normal">—</span>
                    ) : (
                      `₹${parseFloat(row.net_amount || 0).toFixed(2)}`
                    )}
                  </td>

                  {/* Paid Amount */}
                  <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-700">
                    ₹{parseFloat(row.paid_amount || 0).toFixed(2)}
                  </td>

                  {/* Balance Due */}
                  <td className="py-3 px-3.5 text-right font-mono font-bold">
                    {parseFloat(row.due_amount || 0) > 0 ? (
                      <span className="text-rose-600">₹{parseFloat(row.due_amount).toFixed(2)}</span>
                    ) : (
                      <span className="text-slate-400">₹0.00</span>
                    )}
                  </td>

                  {/* Cashier Attribution */}
                  <td className="py-3 px-3.5 text-center">
                    <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-200">
                      {row.created_by || 'Staff'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}