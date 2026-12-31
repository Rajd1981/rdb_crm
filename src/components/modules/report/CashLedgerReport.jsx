import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Calendar, Printer, RefreshCw, IndianRupee, Wallet, 
  Receipt, Loader2, Search, X, Users, Filter, 
  ArrowDownLeft, ArrowUpRight, Coins, CheckCircle2, ShieldCheck
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function CashLedgerReport({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedUser, setSelectedUser] = useState('ALL');

  const [loading, setLoading] = useState(false);
  const [cashData, setCashData] = useState(null);
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'INFLOW' | 'OUTFLOW'
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch Cash Ledger from backend
  const fetchCashLedger = useCallback(async (date, userVal) => {
    setLoading(true);
    try {
      const url = `${API_BASE_URL}/cash_ledger_report.php?action=get_cash_ledger&branch_id=${branchId}&session_id=${sessionId}&date=${date}&user=${encodeURIComponent(userVal)}`;
      const res = await fetch(url, {
        headers: { 'X-Session-Id': String(sessionId) }
      });
      const data = await res.json();
      if (data.status === 'success') {
        setCashData(data);
      } else {
        setCashData(null);
      }
    } catch (err) {
      console.error('Failed to fetch Cash Ledger data:', err);
      setCashData(null);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchCashLedger(selectedDate, selectedUser);
  }, [fetchCashLedger, selectedDate, selectedUser]);

  // Open FPDF PDF in new window
  const handlePrintPdf = () => {
    const pdfUrl = `${API_BASE_URL}/cash_ledger_report.php?action=print_pdf&branch_id=${branchId}&session_id=${sessionId}&date=${selectedDate}&user=${encodeURIComponent(selectedUser)}`;
    window.open(pdfUrl, '_blank');
  };

  const balances = cashData?.balances || {
    opening_balance: 0,
    total_cash_in: 0,
    total_cash_out: 0,
    net_cash_movement: 0,
    closing_balance: 0,
    inflow_count: 0,
    outflow_count: 0,
    total_vouchers: 0
  };

  const staffList = cashData?.staff_list || [];

  // Filter transactions
  const displayedList = useMemo(() => {
    let list = cashData?.transactions || [];

    if (activeTab !== 'ALL') {
      list = list.filter((item) => item.type === activeTab);
    }

    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase();
    return list.filter((item) =>
      item.voucher_no?.toLowerCase().includes(q) ||
      item.module?.toLowerCase().includes(q) ||
      item.student_name?.toLowerCase().includes(q) ||
      item.reg_no?.toLowerCase().includes(q) ||
      item.particulars?.toLowerCase().includes(q) ||
      item.created_by?.toLowerCase().includes(q) ||
      item.ref?.toLowerCase().includes(q)
    );
  }, [cashData, activeTab, searchQuery]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner & Control Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-emerald-400 shadow-sm">
            <Coins size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Physical Cash Book &amp; Cash Ledger</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Daily counter cash inflows, petty cash expenses, and physical cash in hand reconciliation
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Day Date Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
            <Calendar size={13} className="text-slate-400" />
            <span className="text-[10px] font-bold text-slate-400 uppercase">Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            />
          </div>

          {/* User / Cashier Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
            <Users size={13} className="text-slate-400" />
            <span className="text-[10px] font-bold text-slate-400 uppercase">Cashier:</span>
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            >
              <option value="ALL">All Cash Counters (Combined)</option>
              {staffList.map((user) => (
                <option key={user} value={user}>
                  {user}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => fetchCashLedger(selectedDate, selectedUser)}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh Cash Ledger"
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
            <span>Print Cash Sheet PDF</span>
          </button>
        </div>
      </div>

      {/* 4 Boxy Minimalist Cash Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Opening Cash Balance */}
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Opening Cash Balance</span>
            <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
              <Wallet size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-2">
            ₹{balances.opening_balance.toFixed(2)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            Brought forward from previous day
          </span>
        </div>

        {/* Today's Cash Inflow */}
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Today Cash Inflow (+)</span>
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <ArrowDownLeft size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-emerald-700 mt-2">
            +₹{balances.total_cash_in.toFixed(2)}
          </div>
          <span className="text-[10px] text-emerald-600 font-medium block mt-0.5">
            {balances.inflow_count} Counter Receipts Collected
          </span>
        </div>

        {/* Today's Cash Outflow */}
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Today Cash Expenses (-)</span>
            <div className="p-2 rounded-xl bg-rose-100 text-rose-800">
              <ArrowUpRight size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-rose-700 mt-2">
            -₹{balances.total_cash_out.toFixed(2)}
          </div>
          <span className="text-[10px] text-rose-600 font-medium block mt-0.5">
            {balances.outflow_count} Cash Vouchers Disbursed
          </span>
        </div>

        {/* Closing Cash in Hand */}
        <div className="border border-slate-800 rounded-2xl p-4 bg-[#0f172a] text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-300">
              Closing Cash in Hand
            </span>
            <div className="p-2 rounded-xl bg-white/10 text-amber-400">
              <ShieldCheck size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono mt-2 text-amber-400">
            ₹{balances.closing_balance.toFixed(2)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            Physical Vault &amp; Counter Target
          </span>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center bg-slate-100 p-0.5 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('ALL')}
            className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              activeTab === 'ALL' ? 'bg-[#0f172a] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Cash Ledger ({cashData?.transactions?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('INFLOW')}
            className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
              activeTab === 'INFLOW' ? 'bg-emerald-700 text-white' : 'text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <ArrowDownLeft size={12} />
            <span>Inflows ({balances.inflow_count})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('OUTFLOW')}
            className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
              activeTab === 'OUTFLOW' ? 'bg-rose-700 text-white' : 'text-rose-800 hover:bg-rose-50'
            }`}
          >
            <ArrowUpRight size={12} />
            <span>Outflows ({balances.outflow_count})</span>
          </button>
        </div>

        {/* Real-time search */}
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-xs w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search receipt, student, particulars..."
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

      {/* Cash Ledger Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
            <p>Auditing physical cash registers...</p>
          </div>
        ) : displayedList.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Receipt size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No cash transactions logged for this date and cashier criteria.</p>
            <span className="text-[11px] text-slate-400">Try adjusting the date or staff filter above.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Voucher / Receipt No</th>
                <th className="py-3 px-3.5">Module</th>
                <th className="py-3 px-3.5">Student / Payee Particulars</th>
                <th className="py-3 px-3.5">Cashier</th>
                <th className="py-3 px-3.5 text-right">Cash Received (CR)</th>
                <th className="py-3 px-3.5 text-right">Cash Paid (DR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayedList.map((row, idx) => {
                const isInflow = row.type === 'INFLOW';

                return (
                  <tr key={idx} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                    {/* Voucher No */}
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-900">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                        {row.voucher_no}
                      </span>
                    </td>

                    {/* Module */}
                    <td className="py-3 px-3.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        row.module.includes('Fee') 
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : row.module.includes('Prospectus') 
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : row.module.includes('Inventory')
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : row.module.includes('Renewal')
                          ? 'bg-teal-50 text-teal-700 border border-teal-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {row.module}
                      </span>
                    </td>

                    {/* Particulars */}
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-800">{row.particulars}</div>
                      {row.reg_no && row.reg_no !== '—' && (
                        <div className="text-[10px] text-slate-400 font-mono">Reg: {row.reg_no}</div>
                      )}
                    </td>

                    {/* Cashier */}
                    <td className="py-3 px-3.5 text-slate-700 font-medium">
                      <span className="bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-[10.5px]">
                        {row.created_by || 'Staff'}
                      </span>
                    </td>

                    {/* Cash Received (CR) */}
                    <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-700">
                      {isInflow ? `₹${parseFloat(row.amount || 0).toFixed(2)}` : <span className="text-slate-300 font-normal">—</span>}
                    </td>

                    {/* Cash Paid (DR) */}
                    <td className="py-3 px-3.5 text-right font-mono font-bold text-rose-700">
                      {!isInflow ? `₹${parseFloat(row.amount || 0).toFixed(2)}` : <span className="text-slate-300 font-normal">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}