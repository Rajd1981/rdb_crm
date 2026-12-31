import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Calendar, Printer, RefreshCw, IndianRupee, CreditCard, 
  Wallet, Landmark, Receipt, Download, Loader2, Search,
  X, Users, Filter, ArrowUpRight, ArrowDownLeft, Scale,
  BookOpen, CheckCircle2, TrendingUp, TrendingDown
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function DayBookReport({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedUser, setSelectedUser] = useState('ALL');

  const [loading, setLoading] = useState(false);
  const [dayBookData, setDayBookData] = useState(null);
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'INCOME' | 'EXPENSE'
  const [channelFilter, setChannelFilter] = useState('ALL'); // 'ALL' | 'Cash' | 'Bank' | 'Online'
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch Day Book from backend
  const fetchDayBook = useCallback(async (date, userVal) => {
    setLoading(true);
    try {
      const url = `${API_BASE_URL}/day_book_report.php?action=get_day_book&branch_id=${branchId}&session_id=${sessionId}&date=${date}&user=${encodeURIComponent(userVal)}`;
      const res = await fetch(url, {
        headers: { 'X-Session-Id': String(sessionId) }
      });
      const data = await res.json();
      if (data.status === 'success') {
        setDayBookData(data);
      } else {
        setDayBookData(null);
      }
    } catch (err) {
      console.error('Failed to fetch Day Book data:', err);
      setDayBookData(null);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    fetchDayBook(selectedDate, selectedUser);
  }, [fetchDayBook, selectedDate, selectedUser]);

  // Trigger FPDF PDF Window
  const handlePrintPdf = () => {
    const pdfUrl = `${API_BASE_URL}/day_book_report.php?action=print_pdf&branch_id=${branchId}&session_id=${sessionId}&date=${selectedDate}&user=${encodeURIComponent(selectedUser)}`;
    window.open(pdfUrl, '_blank');
  };

  const summary = dayBookData?.summary || {
    total_income: 0,
    total_expense: 0,
    net_balance: 0,
    cash_in: 0,
    cash_out: 0,
    cash_net: 0,
    bank_in: 0,
    bank_out: 0,
    bank_net: 0,
    online_in: 0,
    online_out: 0,
    online_net: 0,
    total_vouchers: 0
  };

  const staffList = dayBookData?.staff_list || [];

  // Filter transactions
  const displayedList = useMemo(() => {
    let list = dayBookData?.transactions || [];

    if (activeTab !== 'ALL') {
      list = list.filter((item) => item.entry_type === activeTab);
    }

    if (channelFilter !== 'ALL') {
      list = list.filter((item) => item.channel_type === channelFilter);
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
      item.transaction_ref?.toLowerCase().includes(q)
    );
  }, [dayBookData, activeTab, channelFilter, searchQuery]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner & Control Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-amber-400 shadow-sm">
            <BookOpen size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Daily Financial Day Book</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Consolidated cash &amp; transaction journal covering fees, prospectus, sales, renewals, and expenses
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
              <option value="ALL">All Staff (Combined)</option>
              {staffList.map((user) => (
                <option key={user} value={user}>
                  {user}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => fetchDayBook(selectedDate, selectedUser)}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh Day Book"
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
            <span>Print Day Book PDF</span>
          </button>
        </div>
      </div>

      {/* 4 Financial Net Closing Box Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Net Cash in Hand */}
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Cash in Hand (Net)</span>
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <Wallet size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-emerald-700 mt-2">
            ₹{summary.cash_net.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-400 font-medium flex justify-between mt-0.5">
            <span className="text-emerald-600 font-bold">+₹{summary.cash_in.toFixed(2)} In</span>
            <span className="text-rose-600 font-bold">-₹{summary.cash_out.toFixed(2)} Out</span>
          </div>
        </div>

        {/* Net Bank & UPI */}
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Bank &amp; UPI (Net)</span>
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-800">
              <Landmark size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-indigo-700 mt-2">
            ₹{summary.bank_net.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-400 font-medium flex justify-between mt-0.5">
            <span className="text-indigo-600 font-bold">+₹{summary.bank_in.toFixed(2)} In</span>
            <span className="text-rose-600 font-bold">-₹{summary.bank_out.toFixed(2)} Out</span>
          </div>
        </div>

        {/* Net Gateway */}
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Gateway / Online (Net)</span>
            <div className="p-2 rounded-xl bg-sky-100 text-sky-800">
              <CreditCard size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-sky-700 mt-2">
            ₹{summary.online_net.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-400 font-medium flex justify-between mt-0.5">
            <span className="text-sky-600 font-bold">+₹{summary.online_in.toFixed(2)} In</span>
            <span className="text-rose-600 font-bold">-₹{summary.online_out.toFixed(2)} Out</span>
          </div>
        </div>

        {/* Grand Total Net Day Closing */}
        <div className="border border-slate-800 rounded-2xl p-4 bg-[#0f172a] text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-300">
              Net Day Closing Balance
            </span>
            <div className="p-2 rounded-xl bg-white/10 text-amber-400">
              <Scale size={16} />
            </div>
          </div>
          <div className={`text-lg font-bold font-mono mt-2 ${summary.net_balance >= 0 ? 'text-amber-400' : 'text-rose-400'}`}>
            ₹{summary.net_balance.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-400 font-medium flex justify-between mt-0.5">
            <span className="text-emerald-400 font-bold">Total In: ₹{summary.total_income.toFixed(2)}</span>
            <span className="text-rose-400 font-bold">Total Out: ₹{summary.total_expense.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Flow Tab */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl mr-2">
            <button
              type="button"
              onClick={() => setActiveTab('ALL')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                activeTab === 'ALL' ? 'bg-[#0f172a] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Entries ({dayBookData?.transactions?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('INCOME')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                activeTab === 'INCOME' ? 'bg-emerald-700 text-white' : 'text-emerald-800 hover:bg-emerald-50'
              }`}
            >
              <ArrowDownLeft size={12} />
              <span>Inflow ({summary.income_count})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('EXPENSE')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                activeTab === 'EXPENSE' ? 'bg-rose-700 text-white' : 'text-rose-800 hover:bg-rose-50'
              }`}
            >
              <ArrowUpRight size={12} />
              <span>Outflow ({summary.expense_count})</span>
            </button>
          </div>

          {/* Channel Filter Selector */}
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 outline-none cursor-pointer"
          >
            <option value="ALL">All Channels</option>
            <option value="Cash">Cash Channel Only</option>
            <option value="Bank">Bank &amp; UPI Only</option>
            <option value="Online">Online Gateways Only</option>
          </select>
        </div>

        {/* Real-time search */}
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-xs w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search voucher, particulars, cashier..."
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

      {/* Day Book Journal Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
            <p>Compiling daily financial journal records...</p>
          </div>
        ) : displayedList.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Receipt size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No transactions recorded for this date / filter criteria.</p>
            <span className="text-[11px] text-slate-400">Try adjusting the date or staff filter above.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Voucher / Rec No</th>
                <th className="py-3 px-3.5">Category</th>
                <th className="py-3 px-3.5">Particulars / Student</th>
                <th className="py-3 px-3.5 text-center">Channel</th>
                <th className="py-3 px-3.5">Reference</th>
                <th className="py-3 px-3.5 text-right">Inflow (CR)</th>
                <th className="py-3 px-3.5 text-right">Outflow (DR)</th>
                <th className="py-3 px-3.5 text-center">Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayedList.map((row, idx) => {
                const isIncome = row.entry_type === 'INCOME';

                return (
                  <tr key={idx} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                    {/* Voucher No */}
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-900">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                        {row.voucher_no}
                      </span>
                    </td>

                    {/* Category Badge */}
                    <td className="py-3 px-3.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        row.module === 'Fee Payment'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : row.module === 'Prospectus Fee'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : row.module.includes('Inventory')
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : row.module === 'Student Renewal'
                          ? 'bg-teal-50 text-teal-700 border border-teal-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {row.module}
                      </span>
                    </td>

                    {/* Particulars & Entity */}
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-800">{row.particulars}</div>
                      {row.reg_no && row.reg_no !== '—' && (
                        <div className="text-[10px] text-slate-400 font-mono">Reg: {row.reg_no}</div>
                      )}
                    </td>

                    {/* Channel */}
                    <td className="py-3 px-3.5 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold ${
                        row.channel_type === 'Cash' 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : row.channel_type === 'Bank'
                          ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          : 'bg-sky-50 text-sky-700 border border-sky-200'
                      }`}>
                        {row.channel_type}
                      </span>
                    </td>

                    {/* Reference */}
                    <td className="py-3 px-3.5 text-slate-600 font-mono text-[11px]">
                      {row.transaction_ref || '-'}
                    </td>

                    {/* Inflow Amount (CR) */}
                    <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-700">
                      {isIncome ? `₹${parseFloat(row.amount || 0).toFixed(2)}` : <span className="text-slate-300 font-normal">—</span>}
                    </td>

                    {/* Outflow Amount (DR) */}
                    <td className="py-3 px-3.5 text-right font-mono font-bold text-rose-700">
                      {!isIncome ? `₹${parseFloat(row.amount || 0).toFixed(2)}` : <span className="text-slate-300 font-normal">—</span>}
                    </td>

                    {/* Staff Attributed */}
                    <td className="py-3 px-3.5 text-center">
                      <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-200">
                        {row.created_by || 'Staff'}
                      </span>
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
