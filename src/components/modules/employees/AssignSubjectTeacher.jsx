import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  BookMarked, UserCheck, Plus, Trash2, Search, X, 
  CheckCircle2, AlertCircle, Loader2, RefreshCw, 
  Clock, Sparkles, Layers, Printer, FileText
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function AssignSubjectTeacher({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';
  const loggedInUserName = authUser.name || authUser.username || 'Admin';

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [routineData, setRoutineData] = useState([]);

  // Dropdown Metadata
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [streams, setStreams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [teachers, setTeachers] = useState([]);

  // Active Filters
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('0');
  const [selectedStream, setSelectedStream] = useState('-1'); // -1 = All streams
  const [viewMode, setViewMode] = useState('grid');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    class_id: '',
    section_id: '0',
    stream_id: '0',
    period_id: '',
    subject_id: '',
    teacher_id: '',
    days: ['Monday', 'Tuesday', 'Wednesday'],
    room_no: ''
  });

  // 1. Fetch Metadata
  const loadMetadata = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/assign_subject_teacher_action.php?action=metadata&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setClasses(json.classes || []);
        setSections(json.sections || []);
        setStreams(json.streams || []);
        setSubjects(json.subjects || []);
        setPeriods(json.periods || []);
        setTeachers(json.teachers || []);

        if (json.classes.length > 0 && !selectedClass) {
          setSelectedClass(String(json.classes[0].id));
        }
      }
    } catch (e) {
      console.error('Metadata error:', e);
    }
  }, [branchId, sessionId, selectedClass]);

  // 2. Fetch Weekly Routine Matrix
  const fetchRoutine = useCallback(async () => {
    if (!selectedClass) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/assign_subject_teacher_action.php?action=get_matrix&branch_id=${branchId}&class_id=${selectedClass}&section_id=${selectedSection}&stream_id=${selectedStream}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setRoutineData(json.data || []);
      } else {
        setRoutineData([]);
      }
    } catch (err) {
      console.error(err);
      setRoutineData([]);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId, selectedClass, selectedSection, selectedStream]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    fetchRoutine();
  }, [fetchRoutine]);

  // Available sections for current class in header filter
  const filterAvailableSections = useMemo(() => {
    if (!selectedClass) return [];
    return sections.filter((s) => String(s.class_id) === String(selectedClass));
  }, [sections, selectedClass]);

  // Available streams for current class in header filter
  const filterAvailableStreams = useMemo(() => {
    if (!selectedClass) return [];
    return streams.filter((s) => String(s.class_id) === String(selectedClass));
  }, [streams, selectedClass]);

  // Modal streams
  const modalAvailableStreams = useMemo(() => {
    const targetClass = formData.class_id || selectedClass;
    if (!targetClass) return [];
    return streams.filter((s) => String(s.class_id) === String(targetClass));
  }, [streams, formData.class_id, selectedClass]);

  // Modal sections
  const modalAvailableSections = useMemo(() => {
    const targetClass = formData.class_id || selectedClass;
    if (!targetClass) return [];
    return sections.filter((s) => String(s.class_id) === String(targetClass));
  }, [sections, formData.class_id, selectedClass]);

  // Modal subjects (filtered by class AND stream)
  const modalAvailableSubjects = useMemo(() => {
    const targetClass = formData.class_id || selectedClass;
    if (!targetClass) return subjects;
    return subjects.filter((s) => {
      const matchClass = String(s.class_id) === String(targetClass);
      if (!matchClass) return false;
      if (formData.stream_id && formData.stream_id !== '0') {
        return String(s.stream_id) === String(formData.stream_id) || Number(s.stream_id) === 0;
      }
      return true;
    });
  }, [subjects, formData.class_id, formData.stream_id, selectedClass]);

  const selectablePeriods = useMemo(() => {
    return periods.filter((p) => Number(p.is_break) !== 1);
  }, [periods]);

  // Print Handlers
  const handlePrintSingleClass = () => {
    if (!selectedClass) {
      setFeedback({ type: 'error', message: 'Please select a class first.' });
      return;
    }
    const url = `${API_BASE_URL}/print_timetable_pdf.php?branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClass}&section_id=${selectedSection}&stream_id=${selectedStream}&mode=single`;
    window.open(url, '_blank');
  };

  const handlePrintAllClasses = () => {
    const url = `${API_BASE_URL}/print_timetable_pdf.php?branch_id=${branchId}&session_id=${sessionId}&mode=all_classes`;
    window.open(url, '_blank');
  };

  // Open Modal
  const handleOpenModal = (prefillPeriodId = '', prefillDay = '') => {
    setFeedback({ type: '', message: '' });

    const currentClass = selectedClass || (classes[0]?.id ? String(classes[0].id) : '');
    const currentSection = selectedSection !== '0' ? selectedSection : '0';
    const currentStream = selectedStream !== '-1' ? selectedStream : '0';
    const currentPeriod = prefillPeriodId
      ? String(prefillPeriodId)
      : selectablePeriods[0]?.id
      ? String(selectablePeriods[0].id)
      : '';

    const availableSubs = subjects.filter((s) => String(s.class_id) === String(currentClass));

    setFormData({
      class_id: currentClass,
      section_id: currentSection,
      stream_id: currentStream,
      period_id: currentPeriod,
      subject_id: availableSubs[0]?.id ? String(availableSubs[0].id) : '',
      teacher_id: teachers[0]?.id ? String(teachers[0].id) : '',
      days: prefillDay ? [prefillDay] : ['Monday', 'Tuesday', 'Wednesday'],
      room_no: ''
    });

    setIsModalOpen(true);
  };

  const handleToggleDay = (day) => {
    setFormData((prev) => ({
      ...prev,
      days: prev.days.includes(day)
        ? prev.days.filter((d) => d !== day)
        : [...prev.days, day]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.class_id || !formData.period_id || !formData.subject_id || !formData.teacher_id || formData.days.length === 0) {
      setFeedback({ type: 'error', message: 'Class, Period, Subject, Teacher, and at least one Day are required.' });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const payload = {
        action: 'assign_slot',
        branch_id: branchId,
        ...formData,
        assigned_by: loggedInUserName
      };

      const res = await fetch(`${API_BASE_URL}/assign_subject_teacher_action.php`, {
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
        fetchRoutine();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Operation failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving timetable slot.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSlot = async (id, subjectName, dayName) => {
    if (!window.confirm(`Remove ${subjectName} on ${dayName}?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/assign_subject_teacher_action.php`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({ action: 'delete_slot', branch_id: branchId, id })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message });
        fetchRoutine();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Delete failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error removing slot.' });
    }
  };

  // Group slots by period_id -> day_of_week -> array of slots
  const routineMatrix = useMemo(() => {
    const map = {};
    routineData.forEach((item) => {
      const pid = item.period_id;
      const day = item.day_of_week;
      if (!map[pid]) map[pid] = {};
      if (!map[pid][day]) map[pid][day] = [];
      map[pid][day].push(item);
    });
    return map;
  }, [routineData]);

  return (
    <div className="space-y-4 p-3 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f172a] text-amber-400 shadow-sm">
            <BookMarked size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight">Weekly Subject Teacher Timetable</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Supports parallel streams in the same period with strict teacher clash prevention
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Switch View Buttons */}
          <div className="flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Weekly Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              List View
            </button>
          </div>

          <button
            type="button"
            onClick={fetchRoutine}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          {/* Print Current Class */}
          <button
            type="button"
            onClick={handlePrintSingleClass}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold text-xs shadow-xs transition cursor-pointer border border-slate-200"
            title="Print Current Class Timetable"
          >
            <Printer size={13} />
            <span>Print Class</span>
          </button>

          {/* Print All Classes Master Sheet */}
          <button
            type="button"
            onClick={handlePrintAllClasses}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-xs shadow-xs transition cursor-pointer border border-indigo-200"
            title="Print All Classes on Single Consolidated PDF"
          >
            <FileText size={13} />
            <span>Print All Classes</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition cursor-pointer"
          >
            <Plus size={14} />
            <span>Assign Period Teacher</span>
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

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase">Class:</span>
          <select
            value={selectedClass}
            onChange={(e) => {
              setSelectedClass(e.target.value);
              setSelectedSection('0');
              setSelectedStream('-1');
            }}
            className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.class_name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase">Section:</span>
          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
          >
            <option value="0">All Sections (Common)</option>
            {filterAvailableSections.map((sec) => (
              <option key={sec.id} value={sec.id}>Section {sec.section_name}</option>
            ))}
          </select>
        </div>

        {filterAvailableStreams.length > 0 && (
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-3 py-1.5 rounded-xl">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Stream:</span>
            <select
              value={selectedStream}
              onChange={(e) => setSelectedStream(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            >
              <option value="-1">All Streams</option>
              {filterAvailableStreams.map((stm) => (
                <option key={stm.id} value={stm.id}>{stm.stream_name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="text-[11px] text-slate-400 font-medium ml-auto flex items-center gap-2">
          <Sparkles size={13} className="text-amber-500" />
          <span>Parallel streams supported</span>
        </div>
      </div>

      {/* VIEW 1: WEEKLY MATRIX GRID */}
      {viewMode === 'grid' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
          {loading ? (
            <div className="py-20 text-center text-slate-400">
              <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#0f172a]" />
              <p>Loading weekly timetable matrix...</p>
            </div>
          ) : periods.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <Clock size={32} className="mx-auto mb-2 opacity-40" />
              <p className="font-semibold text-slate-600">No class periods configured.</p>
              <span className="text-[11px] text-slate-400">Set up period slots under Class Period Settings first.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                    <th className="py-3 px-3 w-32 border-r border-slate-200 text-center">Period / Timing</th>
                    {DAYS.map((day) => (
                      <th key={day} className="py-3 px-3 text-center border-r border-slate-200 last:border-r-0 min-w-[160px]">
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {periods.map((period) => {
                    const isBreak = Number(period.is_break) === 1;

                    return (
                      <tr key={period.id} className={isBreak ? "bg-amber-50/30" : "hover:bg-slate-50/50"}>
                        <td className="py-3 px-3 border-r border-slate-200 text-center bg-slate-50/80">
                          <div className="font-bold text-slate-900">{period.period_name}</div>
                          <div className="text-[10px] font-mono text-slate-500 font-semibold mt-0.5">
                            {period.start_time.slice(0, 5)} - {period.end_time.slice(0, 5)}
                          </div>
                          {isBreak && (
                            <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-amber-100 text-amber-800">
                              Break
                            </span>
                          )}
                        </td>

                        {DAYS.map((day) => {
                          const slots = routineMatrix[period.id]?.[day] || [];

                          if (isBreak) {
                            return (
                              <td key={day} className="py-3 px-2 border-r border-slate-200 last:border-r-0 text-center text-slate-400 font-medium italic">
                                —
                              </td>
                            );
                          }

                          return (
                            <td key={day} className="py-2 px-2 border-r border-slate-200 last:border-r-0 align-top space-y-1.5">
                              {slots.map((slot) => (
                                <div key={slot.id} className="p-2 rounded-xl bg-indigo-50/80 border border-indigo-200 relative group transition hover:shadow-xs">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSlot(slot.id, slot.subject_name, day)}
                                    className="absolute top-1.5 right-1.5 text-slate-400 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                                    title="Delete slot"
                                  >
                                    <X size={12} />
                                  </button>
                                  <div className="flex items-center justify-between pr-4">
                                    <span className="font-bold text-indigo-950 text-xs">{slot.subject_name}</span>
                                    {Number(slot.stream_id) > 0 && (
                                      <span className="text-[9px] font-bold bg-purple-100 text-purple-800 px-1 rounded">
                                        {slot.stream_name}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10.5px] font-medium text-emerald-800 mt-1 flex items-center gap-1">
                                    <UserCheck size={11} className="text-emerald-700 shrink-0" />
                                    <span className="truncate">{slot.teacher?.name}</span>
                                  </div>
                                  <div className="text-[9.5px] font-mono text-slate-400 mt-0.5">
                                    {slot.teacher?.employee_code}
                                  </div>
                                </div>
                              ))}

                              <button
                                type="button"
                                onClick={() => handleOpenModal(period.id, day)}
                                className="w-full py-1.5 rounded-lg border border-dashed border-slate-200 hover:border-slate-400 hover:bg-slate-50 flex items-center justify-center text-slate-400 hover:text-slate-700 transition cursor-pointer text-[10px] font-semibold"
                              >
                                {slots.length === 0 ? '+ Assign' : '+ Add Stream Slot'}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: LIST VIEW */}
      {viewMode === 'table' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
          {routineData.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <BookMarked size={32} className="mx-auto mb-2 opacity-40" />
              <p className="font-semibold text-slate-600">No periods scheduled for this class.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                  <th className="py-3 px-3.5 w-10 text-center">#</th>
                  <th className="py-3 px-3.5">Day</th>
                  <th className="py-3 px-3.5">Period &amp; Time</th>
                  <th className="py-3 px-3.5">Subject &amp; Stream</th>
                  <th className="py-3 px-3.5">Subject Teacher</th>
                  <th className="py-3 px-3.5 text-right w-16">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {routineData.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-3.5 font-bold text-slate-900">{row.day_of_week}</td>
                    <td className="py-3 px-3.5 font-semibold text-slate-700">
                      {row.period_name} <span className="font-mono text-slate-400 font-normal">({row.start_time.slice(0, 5)} - {row.end_time.slice(0, 5)})</span>
                    </td>
                    <td className="py-3 px-3.5">
                      <span className="font-bold text-indigo-900">{row.subject_name}</span>
                      {Number(row.stream_id) > 0 && (
                        <span className="ml-1.5 text-[9.5px] font-bold bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded">
                          {row.stream_name}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 text-slate-800 font-semibold">
                      {row.teacher?.name} <span className="font-mono text-slate-400 font-normal">({row.teacher?.employee_code})</span>
                    </td>
                    <td className="py-3 px-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteSlot(row.id, row.subject_name, row.day_of_week)}
                        className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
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
      )}

      {/* Multi-Day Slot Assignment Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="relative bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <BookMarked size={15} />
                <span>Assign Subject Teacher to Period</span>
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
              {/* Class, Section & Stream */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Class *</label>
                  <select
                    required
                    value={formData.class_id}
                    onChange={(e) => {
                      const newCid = e.target.value;
                      const newSubs = subjects.filter((s) => String(s.class_id) === String(newCid));
                      setFormData((prev) => ({
                        ...prev,
                        class_id: newCid,
                        section_id: '0',
                        stream_id: '0',
                        subject_id: newSubs[0]?.id ? String(newSubs[0].id) : ''
                      }));
                    }}
                    className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                  >
                    <option value="">-- Class --</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.class_name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Section</label>
                  <select
                    value={formData.section_id}
                    onChange={(e) => setFormData((prev) => ({ ...prev, section_id: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                  >
                    <option value="0">All Sections</option>
                    {modalAvailableSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>Sec {sec.section_name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Stream</label>
                  <select
                    value={formData.stream_id}
                    onChange={(e) => {
                      const newStm = e.target.value;
                      const validSubs = subjects.filter((s) => {
                        const matchClass = String(s.class_id) === String(formData.class_id || selectedClass);
                        if (!matchClass) return false;
                        if (newStm && newStm !== '0') {
                          return String(s.stream_id) === String(newStm) || Number(s.stream_id || 0) === 0;
                        }
                        return true;
                      });
                      setFormData((prev) => ({
                        ...prev,
                        stream_id: newStm,
                        subject_id: validSubs[0]?.id ? String(validSubs[0].id) : ''
                      }));
                    }}
                    className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                  >
                    <option value="0">Common / General</option>
                    {modalAvailableStreams.map((stm) => (
                      <option key={stm.id} value={stm.id}>{stm.stream_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Period Slot */}
              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Period Slot *</label>
                <select
                  required
                  value={formData.period_id}
                  onChange={(e) => setFormData((prev) => ({ ...prev, period_id: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                >
                  <option value="">-- Choose Period Slot --</option>
                  {selectablePeriods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.period_name} ({p.start_time.slice(0, 5)} - {p.end_time.slice(0, 5)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Subject */}
              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Subject *</label>
                <select
                  required
                  value={formData.subject_id}
                  onChange={(e) => setFormData((prev) => ({ ...prev, subject_id: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-semibold focus:bg-white outline-none cursor-pointer"
                >
                  <option value="">-- Choose Subject --</option>
                  {modalAvailableSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.subject_name} {sub.subject_code ? `(${sub.subject_code})` : ''} - {sub.subject_type}
                    </option>
                  ))}
                </select>
              </div>

              {/* Teacher */}
              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1">Assigned Teacher *</label>
                <select
                  required
                  value={formData.teacher_id}
                  onChange={(e) => setFormData((prev) => ({ ...prev, teacher_id: e.target.value }))}
                  className="w-full border border-emerald-300 bg-emerald-50/50 rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-900 outline-none cursor-pointer"
                >
                  <option value="">-- Choose Teacher --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.employee_code}) - {t.department_name || 'Faculty'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Day Multi-Selector */}
              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 mb-1.5">
                  Scheduled Days of Week (Select multiple) *
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {DAYS.map((day) => {
                    const isChecked = formData.days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => handleToggleDay(day)}
                        className={`py-1.5 px-2 rounded-xl text-[10.5px] font-bold border transition cursor-pointer flex items-center justify-between ${
                          isChecked 
                            ? 'bg-[#0f172a] text-white border-slate-900 shadow-xs' 
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span>{day.slice(0, 3)}</span>
                        {isChecked && <CheckCircle2 size={12} className="text-amber-400" />}
                      </button>
                    );
                  })}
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
                  disabled={submitting || modalAvailableSubjects.length === 0}
                  className="px-5 py-2 rounded-xl bg-[#0f172a] text-white hover:bg-slate-800 font-bold text-xs shadow-sm transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>Save Timetable Slot</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}