import React, { useState, useEffect, useCallback } from 'react';
import { 
  Clock, Plus, Edit2, Trash2, CheckCircle2, AlertCircle, 
  Loader2, RefreshCw, X, Coffee, Bell, ArrowRight
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function ClassPeriodSettings({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [periods, setPeriods] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('0'); // 0 = Standard Campus Timing
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    id: 0,
    class_id: '0',
    period_no: 1,
    period_name: '',
    start_time: '08:00',
    end_time: '08:45',
    is_break: false
  });

  const fetchPeriods = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/class_periods_action.php?action=list&branch_id=${branchId}&class_id=${selectedClass}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setPeriods(json.data || []);
        setClasses(json.classes || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId, selectedClass]);

  useEffect(() => {
    fetchPeriods();
  }, [fetchPeriods]);

  const handleOpenModal = (row = null) => {
    setFeedback({ type: '', message: '' });
    if (row) {
      setFormData({
        id: row.id,
        class_id: String(row.class_id),
        period_no: parseInt(row.period_no, 10),
        period_name: row.period_name,
        start_time: row.start_time.slice(0, 5),
        end_time: row.end_time.slice(0, 5),
        is_break: parseInt(row.is_break, 10) === 1
      });
    } else {
      const nextNo = periods.length > 0 ? Math.max(...periods.map(p => parseInt(p.period_no, 10))) + 1 : 1;
      setFormData({
        id: 0,
        class_id: selectedClass,
        period_no: nextNo,
        period_name: `Period ${nextNo}`,
        start_time: '08:00',
        end_time: '08:45',
        is_break: false
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const payload = {
        action: 'save_period',
        branch_id: branchId,
        ...formData,
        is_break: formData.is_break ? 1 : 0
      };

      const res = await fetch(`${API_BASE_URL}/class_periods_action.php`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify(payload)
      });
      const json = await res.json();

      if (json.status === 'success') {
        setIsModalOpen(false);
        setFeedback({ type: 'success', message: json.message });
        fetchPeriods();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Operation failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving period.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete ${name}?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/class_periods_action.php`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({ action: 'delete_period', branch_id: branchId, id })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        fetchPeriods();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-amber-400 shadow-sm">
            <Clock size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Class Period &amp; Bell Schedule Settings</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Define timetable slots, period start/end timings, assembly, and recess intervals
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchPeriods}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Period Slot</span>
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

      {/* Class Switcher */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex items-center gap-2">
        <span className="text-[10.5px] font-bold text-slate-500 uppercase">Timing Scope:</span>
        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="border border-slate-200 bg-slate-50 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 outline-none cursor-pointer"
        >
          <option value="0">Standard Campus Timing (All Classes Default)</option>
          {classes.map(c => (
            <option key={c.id} value={c.id}>{c.class_name} Specific Schedule</option>
          ))}
        </select>
      </div>

      {/* Period Slots Grid */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
            <p>Loading schedule slots...</p>
          </div>
        ) : periods.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Bell size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No period slots configured.</p>
            <span className="text-[11px] text-slate-400">Click "Add Period Slot" to define Period 1, Assembly, or Lunch interval.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-16 text-center">Order #</th>
                <th className="py-3 px-3.5">Slot / Period Name</th>
                <th className="py-3 px-3.5 text-center">Start Time</th>
                <th className="py-3 px-3.5 text-center">End Time</th>
                <th className="py-3 px-3.5 text-center">Duration</th>
                <th className="py-3 px-3.5 text-center">Type</th>
                <th className="py-3 px-3.5 w-24 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {periods.map((p) => {
                const isBreak = parseInt(p.is_break, 10) === 1;
                const startMins = parseInt(p.start_time.split(':')[0]) * 60 + parseInt(p.start_time.split(':')[1]);
                const endMins = parseInt(p.end_time.split(':')[0]) * 60 + parseInt(p.end_time.split(':')[1]);
                const duration = Math.max(0, endMins - startMins);

                return (
                  <tr key={p.id} className={isBreak ? "bg-amber-50/40 hover:bg-amber-50" : "hover:bg-slate-50/80 transition"}>
                    <td className="py-3 px-3.5 text-center font-mono font-bold text-slate-600">{p.period_no}</td>
                    
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        {isBreak ? <Coffee size={13} className="text-amber-700" /> : <Clock size={13} className="text-[#0f172a]" />}
                        <span>{p.period_name}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 text-center font-mono font-bold text-slate-700">
                      {p.start_time.slice(0, 5)}
                    </td>

                    <td className="py-3 px-3.5 text-center font-mono font-bold text-slate-700">
                      {p.end_time.slice(0, 5)}
                    </td>

                    <td className="py-3 px-3.5 text-center font-mono text-slate-500 font-semibold">
                      {duration} mins
                    </td>

                    <td className="py-3 px-3.5 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isBreak 
                          ? 'bg-amber-100 text-amber-800 border border-amber-200' 
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      }`}>
                        {isBreak ? 'Recess / Interval' : 'Academic Lecture'}
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(p)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.period_name)}
                          className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 size={13} />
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

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <Clock size={15} />
                <span>{formData.id ? 'Edit Period Slot' : 'Add Period Slot'}</span>
              </span>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Period No / Order</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.period_no}
                    onChange={(e) => setFormData(prev => ({ ...prev, period_no: parseInt(e.target.value, 10) || 1 }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold bg-slate-50 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Type</label>
                  <label className="flex items-center gap-1.5 mt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_break}
                      onChange={(e) => setFormData(prev => ({ ...prev, is_break: e.target.checked }))}
                      className="rounded accent-amber-600"
                    />
                    <span className="text-[11px] font-bold text-amber-900">Is Recess / Break</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Period Slot Label *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Period 1, Assembly, Lunch Break"
                  value={formData.period_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, period_name: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Start Time *</label>
                  <input
                    type="time"
                    required
                    value={formData.start_time}
                    onChange={(e) => setFormData(prev => ({ ...prev, start_time: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold bg-slate-50 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">End Time *</label>
                  <input
                    type="time"
                    required
                    value={formData.end_time}
                    onChange={(e) => setFormData(prev => ({ ...prev, end_time: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold bg-slate-50 focus:bg-white outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>{formData.id ? 'Update Slot' : 'Save Slot'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
