import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  GraduationCap, UserCheck, Plus, Edit2, Trash2, Search, X, 
  CheckCircle2, AlertCircle, Loader2, RefreshCw, 
  DoorOpen, BookOpen, User, Phone, ShieldCheck, ArrowRight
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

export default function AssignClassTeacher({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';
  const loggedInUserName = authUser.name || authUser.username || 'Admin';

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [assignments, setAssignments] = useState([]);
  
  // Metadata Dropdowns
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [teachers, setTeachers] = useState([]);

  // Filters & Feedback
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('0');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [formData, setFormData] = useState({
    class_id: '',
    section_id: '0',
    primary_teacher_id: '',
    assistant_teacher_id: '',
    room_no: ''
  });

  // 1. Fetch Dropdown Metadata
  const loadMetadata = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/assign_class_teacher_action.php?action=metadata&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setClasses(json.classes || []);
        setSections(json.sections || []);
        setTeachers(json.teachers || []);
      }
    } catch (e) {
      console.error('Metadata error:', e);
    }
  }, [branchId, sessionId]);

  // 2. Fetch Assignments
  const fetchAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/assign_class_teacher_action.php?action=list&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setAssignments(json.data || []);
      } else {
        setAssignments([]);
      }
    } catch (err) {
      console.error('Failed to load class teachers:', err);
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    loadMetadata();
    fetchAssignments();
  }, [loadMetadata, fetchAssignments]);

  // Sections cascading
  const availableSections = useMemo(() => {
    if (!formData.class_id) return [];
    return sections.filter(s => String(s.class_id) === String(formData.class_id));
  }, [sections, formData.class_id]);

  // Open Modal
  const handleOpenModal = (row = null) => {
    setFeedback({ type: '', message: '' });
    if (row) {
      setEditingAssignment(row);
      setFormData({
        class_id: String(row.class_id || ''),
        section_id: String(row.section_id || '0'),
        primary_teacher_id: String(row.primary_teacher_id || ''),
        assistant_teacher_id: String(row.assistant_teacher_id || ''),
        room_no: row.room_no || ''
      });
    } else {
      setEditingAssignment(null);
      setFormData({
        class_id: classes[0]?.id ? String(classes[0].id) : '',
        section_id: '0',
        primary_teacher_id: teachers[0]?.id ? String(teachers[0].id) : '',
        assistant_teacher_id: '',
        room_no: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingAssignment(null);
  };

  // 3. Save Assignment Submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.class_id || !formData.primary_teacher_id) {
      setFeedback({ type: 'error', message: 'Class and Primary Teacher are required.' });
      return;
    }

    if (formData.assistant_teacher_id && formData.assistant_teacher_id === formData.primary_teacher_id) {
      setFeedback({ type: 'error', message: 'Primary Teacher and Co-Teacher cannot be the same person.' });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const payload = {
        action: 'assign_teacher',
        branch_id: branchId,
        class_id: parseInt(formData.class_id, 10),
        section_id: parseInt(formData.section_id || 0, 10),
        primary_teacher_id: parseInt(formData.primary_teacher_id, 10),
        assistant_teacher_id: formData.assistant_teacher_id ? parseInt(formData.assistant_teacher_id, 10) : null,
        room_no: formData.room_no.trim(),
        assigned_by: loggedInUserName
      };

      const res = await fetch(`${API_BASE_URL}/assign_class_teacher_action.php`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify(payload)
      });
      const json = await res.json();

      if (json.status === 'success') {
        handleCloseModal();
        setFeedback({ type: 'success', message: json.message });
        fetchAssignments();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Assignment failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving assignment.' });
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Remove Assignment
  const handleRemove = async (id, className, secName) => {
    if (!window.confirm(`Remove teacher allocation for ${className} (${secName})?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/assign_class_teacher_action.php`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'remove_assignment',
          branch_id: branchId,
          id
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        fetchAssignments();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Removal failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error removing assignment.' });
    }
  };

  // Filter List
  const filteredList = useMemo(() => {
    let list = assignments;

    if (selectedClassFilter !== '0') {
      list = list.filter(item => String(item.class_id) === String(selectedClassFilter));
    }

    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase();
    return list.filter(item =>
      item.class_name?.toLowerCase().includes(q) ||
      item.section_name?.toLowerCase().includes(q) ||
      item.primary_teacher?.name?.toLowerCase().includes(q) ||
      item.primary_teacher?.employee_code?.toLowerCase().includes(q) ||
      item.primary_teacher?.mobile_no?.includes(q) ||
      item.room_no?.toLowerCase().includes(q)
    );
  }, [assignments, selectedClassFilter, searchQuery]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-amber-400 shadow-sm">
            <GraduationCap size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Class Teacher Assignment Register</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Allocate educators to classroom sections with primary and co-teacher accountability for this session
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { fetchAssignments(); loadMetadata(); }}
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
            <span>Assign Class Teacher</span>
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

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Allocated Classrooms</span>
            <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
              <BookOpen size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-2">
            {assignments.length}
          </div>
          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
            Sections with designated leaders
          </span>
        </div>

        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Faculty Deployed</span>
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-800">
              <UserCheck size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-indigo-700 mt-2">
            {new Set(assignments.map(a => a.primary_teacher_id)).size}
          </div>
          <span className="text-[10px] text-indigo-600 font-medium block mt-0.5">
            Active class teachers in session
          </span>
        </div>

        <div className="border border-slate-200/90 rounded-2xl p-4 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase font-bold text-slate-500">Dual/Co-Teacher Support</span>
            <div className="p-2 rounded-xl bg-amber-100 text-amber-800">
              <ShieldCheck size={16} />
            </div>
          </div>
          <div className="text-lg font-bold font-mono text-amber-700 mt-2">
            {assignments.filter(a => Boolean(a.assistant_teacher_id)).length}
          </div>
          <span className="text-[10px] text-amber-600 font-medium block mt-0.5">
            Sections with assistant teachers
          </span>
        </div>
      </div>

      {/* Control Bar: Class Filter & Search */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase">Class:</span>
          <select
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
          >
            <option value="0">All Classes</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.class_name}</option>
            ))}
          </select>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 max-w-sm w-full">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search class, section, teacher name, mobile..."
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

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
            <p>Compiling class teacher allocations...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <GraduationCap size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No class teacher assignments found.</p>
            <span className="text-[11px] text-slate-400">Click "Assign Class Teacher" above to make your first classroom allocation.</span>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                <th className="py-3 px-3.5 w-10 text-center">#</th>
                <th className="py-3 px-3.5">Classroom &amp; Section</th>
                <th className="py-3 px-3.5">Room No</th>
                <th className="py-3 px-3.5">Primary Class Teacher</th>
                <th className="py-3 px-3.5">Assistant / Co-Teacher</th>
                <th className="py-3 px-3.5 text-center">Assigned By</th>
                <th className="py-3 px-3.5 w-24 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredList.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>

                  {/* Class & Section */}
                  <td className="py-3 px-3.5">
                    <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <span>{row.class_name}</span>
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-700 border border-slate-200">
                        {row.section_name}
                      </span>
                    </div>
                  </td>

                  {/* Room No */}
                  <td className="py-3 px-3.5 font-mono text-slate-600">
                    {row.room_no ? (
                      <span className="inline-flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-[10.5px]">
                        <DoorOpen size={11} className="text-slate-400" />
                        <span>Room {row.room_no}</span>
                      </span>
                    ) : (
                      <span className="text-slate-300 font-mono">—</span>
                    )}
                  </td>

                  {/* Primary Teacher */}
                  <td className="py-3 px-3.5">
                    <div className="font-bold text-slate-900 flex items-center gap-1">
                      <UserCheck size={13} className="text-emerald-700" />
                      <span>{row.primary_teacher?.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                      <span>Code: {row.primary_teacher?.employee_code}</span>
                      {row.primary_teacher?.mobile_no !== '—' && (
                        <span>| Mob: {row.primary_teacher?.mobile_no}</span>
                      )}
                    </div>
                  </td>

                  {/* Assistant Teacher */}
                  <td className="py-3 px-3.5">
                    {row.assistant_teacher ? (
                      <div>
                        <div className="font-semibold text-slate-800">
                          {row.assistant_teacher.name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {row.assistant_teacher.employee_code}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-300 font-mono">—</span>
                    )}
                  </td>

                  {/* Assigned By */}
                  <td className="py-3 px-3.5 text-center text-slate-500 text-[11px]">
                    <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-200">
                      {row.assigned_by || 'Staff'}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-3.5 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenModal(row)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                        title="Reassign / Edit"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(row.id, row.class_name, row.section_name)}
                        className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                        title="Remove Assignment"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Assignment Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <GraduationCap size={15} />
                <span>{editingAssignment ? 'Reassign Class Teacher' : 'Assign Classroom Teacher'}</span>
              </span>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Target Class *</label>
                  <select
                    required
                    value={formData.class_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, class_id: e.target.value, section_id: '0' }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                  >
                    <option value="">-- Choose Class --</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.class_name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Section</label>
                  <select
                    value={formData.section_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, section_id: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                  >
                    <option value="0">All Sections / Combined</option>
                    {availableSections.map(sec => (
                      <option key={sec.id} value={sec.id}>Section {sec.section_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Classroom / Room Number</label>
                <input
                  type="text"
                  placeholder="e.g. 104, Lab-2, Hall-A"
                  value={formData.room_no}
                  onChange={(e) => setFormData(prev => ({ ...prev, room_no: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Primary Class Teacher *</label>
                <select
                  required
                  value={formData.primary_teacher_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, primary_teacher_id: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-emerald-50/50 border-emerald-300 font-bold text-emerald-900 outline-none cursor-pointer"
                >
                  <option value="">-- Select Teacher --</option>
                  {teachers.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.employee_code}) - {t.department_name || 'Staff'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Assistant / Co-Teacher (Optional)</label>
                <select
                  value={formData.assistant_teacher_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, assistant_teacher_id: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                >
                  <option value="">-- None --</option>
                  {teachers.filter(t => String(t.id) !== String(formData.primary_teacher_id)).map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.employee_code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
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
                  <span>{editingAssignment ? 'Update Allocation' : 'Assign Teacher'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}