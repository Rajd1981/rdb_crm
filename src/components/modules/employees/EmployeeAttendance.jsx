import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  CalendarCheck, Calendar, Users, CheckCircle2, XCircle, 
  Clock, AlertCircle, Save, Loader2, RefreshCw, 
  Building2, Search, X, Check, Coffee, ShieldAlert, Sparkles
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function EmployeeAttendance({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';
  const loggedInUserName = authUser.name || authUser.username || 'Admin';

  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('0');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [roster, setRoster] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // 1. Fetch Departments Metadata
  const loadDepartments = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/department_action.php?action=list&branch_id=${branchId}`);
      const json = await res.json();
      if (json.status === 'success') {
        setDepartments(json.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  }, [branchId]);

  // 2. Fetch Attendance Roster
  const fetchAttendanceRoster = useCallback(async (date, deptId) => {
    setLoading(true);
    setFeedback({ type: '', message: '' });
    try {
      const url = `${API_BASE_URL}/employee_attendance_action.php?action=get_attendance&branch_id=${branchId}&date=${date}&department_id=${deptId}`;
      const res = await fetch(url, {
        headers: { 'X-Session-Id': String(sessionId) }
      });
      const json = await res.json();
      if (json.status === 'success') {
        setRoster(json.roster || []);
      } else {
        setRoster([]);
      }
    } catch (err) {
      console.error('Failed to load roster:', err);
      setRoster([]);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    fetchAttendanceRoster(selectedDate, selectedDeptFilter);
  }, [fetchAttendanceRoster, selectedDate, selectedDeptFilter]);

  // Status updates in local state
  const handleStatusChange = (empId, newStatus) => {
    setRoster(prev => prev.map(item => 
      item.employee_id === empId ? { ...item, status: newStatus } : item
    ));
  };

  const handleFieldChange = (empId, field, val) => {
    setRoster(prev => prev.map(item => 
      item.employee_id === empId ? { ...item, [field]: val } : item
    ));
  };

  // Bulk set all visible
  const handleBulkSetStatus = (bulkStatus) => {
    setRoster(prev => prev.map(item => ({ ...item, status: bulkStatus })));
  };

  // 3. Save Attendance to Server
  const handleSaveAttendance = async () => {
    if (roster.length === 0) return;

    setSaving(true);
    setFeedback({ type: '', message: '' });

    try {
      const payload = {
        action: 'save_attendance',
        branch_id: branchId,
        date: selectedDate,
        marked_by: loggedInUserName,
        records: roster.map(r => ({
          employee_id: r.employee_id,
          status: r.status,
          in_time: r.in_time || null,
          out_time: r.out_time || null,
          remarks: r.remarks || null
        }))
      };

      const res = await fetch(`${API_BASE_URL}/employee_attendance_action.php`, {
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
        fetchAttendanceRoster(selectedDate, selectedDeptFilter);
      } else {
        setFeedback({ type: 'error', message: json.message || 'Saving failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving attendance.' });
    } finally {
      setSaving(false);
    }
  };

  // Counts based on live modified roster
  const counts = useMemo(() => {
    const res = { total: roster.length, present: 0, absent: 0, leave: 0, half_day: 0, holiday: 0 };
    roster.forEach(r => {
      if (r.status === 'P') res.present++;
      else if (r.status === 'A') res.absent++;
      else if (r.status === 'L') res.leave++;
      else if (r.status === 'HD') res.half_day++;
      else if (r.status === 'H') res.holiday++;
    });
    return res;
  }, [roster]);

  // Filtered Roster
  const filteredRoster = useMemo(() => {
    if (!searchQuery.trim()) return roster;
    const q = searchQuery.toLowerCase();
    return roster.filter(r =>
      r.name?.toLowerCase().includes(q) ||
      r.employee_code?.toLowerCase().includes(q) ||
      r.department_name?.toLowerCase().includes(q) ||
      r.designation?.toLowerCase().includes(q)
    );
  }, [roster, searchQuery]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-emerald-400 shadow-sm">
            <CalendarCheck size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Staff Attendance Register</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Daily employee check-in, leave tracking, half-day records, and department-wise attendance
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Attendance Date Selector */}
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

          {/* Department Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
            <Building2 size={13} className="text-slate-400" />
            <select
              value={selectedDeptFilter}
              onChange={(e) => setSelectedDeptFilter(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            >
              <option value="0">All Departments</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.department_name}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => fetchAttendanceRoster(selectedDate, selectedDeptFilter)}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          {/* Save Button */}
          <button
            type="button"
            onClick={handleSaveAttendance}
            disabled={saving || roster.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>Save Attendance</span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
          feedback.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span className="font-semibold">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: '', message: '' })} className="cursor-pointer text-slate-400 hover:text-slate-600">
            <X size={13} />
          </button>
        </div>
      )}

      {/* 5 Minimalist Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {/* Total Staff */}
        <div className="border border-slate-200/90 rounded-2xl p-3 bg-white shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Roster</span>
          <div className="text-base font-bold font-mono text-slate-800 mt-1">{counts.total}</div>
        </div>

        {/* Present */}
        <div className="border border-emerald-200/80 rounded-2xl p-3 bg-emerald-50/50 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-700 block">Present (P)</span>
          <div className="text-base font-bold font-mono text-emerald-700 mt-1">{counts.present}</div>
        </div>

        {/* Absent */}
        <div className="border border-rose-200/80 rounded-2xl p-3 bg-rose-50/50 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-rose-700 block">Absent (A)</span>
          <div className="text-base font-bold font-mono text-rose-700 mt-1">{counts.absent}</div>
        </div>

        {/* Leave */}
        <div className="border border-amber-200/80 rounded-2xl p-3 bg-amber-50/50 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-amber-700 block">Leave (L)</span>
          <div className="text-base font-bold font-mono text-amber-700 mt-1">{counts.leave}</div>
        </div>

        {/* Half Day */}
        <div className="border border-purple-200/80 rounded-2xl p-3 bg-purple-50/50 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-purple-700 block">Half Day (HD)</span>
          <div className="text-base font-bold font-mono text-purple-700 mt-1">{counts.half_day}</div>
        </div>

        {/* Holiday */}
        <div className="border border-sky-200/80 rounded-2xl p-3 bg-sky-50/50 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-sky-700 block">Holiday (H)</span>
          <div className="text-base font-bold font-mono text-sky-700 mt-1">{counts.holiday}</div>
        </div>
      </div>

      {/* Control Bar: Bulk Actions & Search */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Fast Fill:</span>
          <button
            type="button"
            onClick={() => handleBulkSetStatus('P')}
            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold hover:bg-emerald-100 transition cursor-pointer text-[10.5px]"
          >
            Mark All Present
          </button>
          <button
            type="button"
            onClick={() => handleBulkSetStatus('A')}
            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 font-bold hover:bg-rose-100 transition cursor-pointer text-[10.5px]"
          >
            Mark All Absent
          </button>
          <button
            type="button"
            onClick={() => handleBulkSetStatus('H')}
            className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-bold hover:bg-sky-100 transition cursor-pointer text-[10.5px]"
          >
            Mark All Holiday
          </button>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-xs w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search employee by name, code..."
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

      {/* Attendance Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
            <p>Compiling employee attendance roster...</p>
          </div>
        ) : filteredRoster.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <CalendarCheck size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No active staff members found.</p>
            <span className="text-[11px] text-slate-400">Ensure employees are active under Employee Info directory.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Code</th>
                <th className="py-3 px-3.5">Employee Name &amp; Dept</th>
                <th className="py-3 px-3.5 text-center w-64">Attendance Status</th>
                <th className="py-3 px-3.5 text-center w-28">In-Time</th>
                <th className="py-3 px-3.5 text-center w-28">Out-Time</th>
                <th className="py-3 px-3.5">Remarks / Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRoster.map((emp, idx) => {
                const status = emp.status;

                return (
                  <tr key={emp.employee_id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                    {/* Code */}
                    <td className="py-2.5 px-3.5 font-mono font-bold text-slate-800">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[10.5px]">
                        {emp.employee_code}
                      </span>
                    </td>

                    {/* Employee & Dept */}
                    <td className="py-2.5 px-3.5">
                      <div className="font-bold text-slate-900">{emp.name}</div>
                      <div className="text-[10px] text-slate-400 font-medium">
                        {emp.department_name} ({emp.designation})
                      </div>
                    </td>

                    {/* Status Pill Toggle Buttons */}
                    <td className="py-2.5 px-3.5 text-center">
                      <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                        {/* P */}
                        <button
                          type="button"
                          onClick={() => handleStatusChange(emp.employee_id, 'P')}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                            status === 'P' ? 'bg-emerald-700 text-white shadow-xs' : 'text-slate-600 hover:text-emerald-700'
                          }`}
                        >
                          P
                        </button>

                        {/* A */}
                        <button
                          type="button"
                          onClick={() => handleStatusChange(emp.employee_id, 'A')}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                            status === 'A' ? 'bg-rose-700 text-white shadow-xs' : 'text-slate-600 hover:text-rose-700'
                          }`}
                        >
                          A
                        </button>

                        {/* L */}
                        <button
                          type="button"
                          onClick={() => handleStatusChange(emp.employee_id, 'L')}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                            status === 'L' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600 hover:text-amber-700'
                          }`}
                        >
                          L
                        </button>

                        {/* HD */}
                        <button
                          type="button"
                          onClick={() => handleStatusChange(emp.employee_id, 'HD')}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                            status === 'HD' ? 'bg-purple-700 text-white shadow-xs' : 'text-slate-600 hover:text-purple-700'
                          }`}
                        >
                          HD
                        </button>

                        {/* H */}
                        <button
                          type="button"
                          onClick={() => handleStatusChange(emp.employee_id, 'H')}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                            status === 'H' ? 'bg-sky-700 text-white shadow-xs' : 'text-slate-600 hover:text-sky-700'
                          }`}
                        >
                          H
                        </button>
                      </div>
                    </td>

                    {/* In-Time */}
                    <td className="py-2.5 px-3.5 text-center">
                      <input
                        type="time"
                        value={emp.in_time}
                        onChange={(e) => handleFieldChange(emp.employee_id, 'in_time', e.target.value)}
                        className="border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-mono bg-slate-50 focus:bg-white outline-none w-24 text-center"
                      />
                    </td>

                    {/* Out-Time */}
                    <td className="py-2.5 px-3.5 text-center">
                      <input
                        type="time"
                        value={emp.out_time}
                        onChange={(e) => handleFieldChange(emp.employee_id, 'out_time', e.target.value)}
                        className="border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-mono bg-slate-50 focus:bg-white outline-none w-24 text-center"
                      />
                    </td>

                    {/* Remarks */}
                    <td className="py-2.5 px-3.5">
                      <input
                        type="text"
                        placeholder="e.g. Approved leave / Late"
                        value={emp.remarks}
                        onChange={(e) => handleFieldChange(emp.employee_id, 'remarks', e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] bg-slate-50 focus:bg-white outline-none"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Floating Save Bar */}
      {roster.length > 0 && (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="text-[11px] text-slate-500">
            Total Staff: <b>{counts.total}</b> | Present: <b className="text-emerald-700">{counts.present}</b> | Absent: <b className="text-rose-700">{counts.absent}</b>
          </div>
          <button
            type="button"
            onClick={handleSaveAttendance}
            disabled={saving}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Commit Changes to Register</span>
          </button>
        </div>
      )}
    </div>
  );
}