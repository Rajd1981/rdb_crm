import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Settings, Save, RefreshCw, Calendar, Clock, MapPin,
  FileText, CheckCircle2, XCircle, Plus, Building2,
  GraduationCap, Layers, Loader2, ShieldCheck, Trophy
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const EMPTY_FORM = {
  id: 0,
  branch_id: '',
  session_id: '',
  title: '',
  eligible_class_ids: [],
  is_registration_open: 1,
  is_result_published: 0,
  registration_start_date: '',
  registration_end_date: '',
  admit_card_release_date: '',
  exam_date: '',
  venue: '',
  instructions: ''
};

// Normalizes MySQL DATE ('YYYY-MM-DD') or DATETIME ('YYYY-MM-DD HH:MM:SS') for <input type="datetime-local">
function toDateTimeLocal(val) {
  if (!val) return '';
  const clean = String(val).trim().replace(' ', 'T');
  if (clean.length === 10) return `${clean}T09:00`;
  return clean.slice(0, 16);
}

// Formats <input type="datetime-local"> back to MySQL 'YYYY-MM-DD HH:MM:SS'
function toMySqlDateTime(val) {
  if (!val) return '';
  const clean = String(val).trim().replace('T', ' ');
  return clean.length === 16 ? `${clean}:00` : clean;
}

export default function RdbstSettingsPage({ activeSession }) {
  const authUser = getAuthUser() || {};
  const userBranchId = Number(authUser.branch_id || 1);
  const canSwitchBranch = Boolean(
    authUser.all_branches ||
    authUser.role === 'super_admin' ||
    authUser.role === 'admin'
  );

  const [selectedBranchId, setSelectedBranchId] = useState(userBranchId);
  const [branches, setBranches] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [classes, setClasses] = useState([]);
  const [programs, setPrograms] = useState([]);

  const [form, setForm] = useState({
    ...EMPTY_FORM,
    branch_id: userBranchId,
    session_id: activeSession?.id || ''
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [togglingResult, setTogglingResult] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const populateFormFromProgram = useCallback(
    (prog, fallbackBranchId, fallbackSessionId) => {
      if (!prog) {
        setForm({
          ...EMPTY_FORM,
          branch_id: fallbackBranchId,
          session_id: fallbackSessionId || ''
        });
        return;
      }

      setForm({
        id: Number(prog.id),
        branch_id: Number(prog.branch_id),
        session_id: Number(prog.session_id),
        title: prog.title || '',
        eligible_class_ids: Array.isArray(prog.eligible_class_ids_array)
          ? prog.eligible_class_ids_array.map(String)
          : [],
        is_registration_open: Number(prog.is_registration_open) === 1 ? 1 : 0,
        is_result_published: Number(prog.is_result_published) === 1 ? 1 : 0,
        registration_start_date: toDateTimeLocal(prog.registration_start_date),
        registration_end_date: toDateTimeLocal(prog.registration_end_date),
        admit_card_release_date: toDateTimeLocal(prog.admit_card_release_date),
        exam_date: toDateTimeLocal(prog.exam_date),
        venue: prog.venue || '',
        instructions: prog.instructions || ''
      });
    },
    []
  );

  // 1. Load metadata & scholarship_programs from globle_db
  const fetchSettingsData = useCallback(
    async (preferProgramId = null) => {
      setLoading(true);
      try {
        const res = await fetch(
          `${API_BASE_URL}/rdbst_admin/rdbst_settings_action.php?action=get_settings_data&branch_id=${selectedBranchId}&_t=${Date.now()}`,
          {
            cache: 'no-store',
            headers: {
              'X-Session-Id': String(activeSession?.id || '')
            }
          }
        );
        const json = await res.json();
        if (json.status === 'success') {
          setBranches(json.branches || []);
          setSessions(json.sessions || []);
          setClasses(json.classes || []);
          const list = json.programs || [];
          setPrograms(list);

          const defaultSessionId =
            activeSession?.id ||
            (json.sessions?.find((s) => Number(s.is_current) === 1)?.id ??
              json.sessions?.[0]?.id ??
              '');

          // Pick requested program, or active session's program, or latest program
          const matched =
            (preferProgramId && list.find((p) => Number(p.id) === Number(preferProgramId))) ||
            (activeSession?.id &&
              list.find((p) => Number(p.session_id) === Number(activeSession.id))) ||
            list[0] ||
            null;

          populateFormFromProgram(matched, selectedBranchId, defaultSessionId);
        }
      } catch (err) {
        console.error('Failed to load RDBST settings:', err);
        setFeedback({ type: 'error', text: 'Failed to load scholarship settings from server.' });
      } finally {
        setLoading(false);
      }
    },
    [selectedBranchId, activeSession?.id, populateFormFromProgram]
  );

  useEffect(() => {
    fetchSettingsData();
  }, [fetchSettingsData]);

  // Class ID Toggle Handler
  const handleToggleClass = (classId) => {
    const cid = String(classId);
    setForm((prev) => {
      const exists = prev.eligible_class_ids.includes(cid);
      return {
        ...prev,
        eligible_class_ids: exists
          ? prev.eligible_class_ids.filter((id) => id !== cid)
          : [...prev.eligible_class_ids, cid]
      };
    });
  };

  const handleSelectAllClasses = () => {
    setForm((prev) => ({
      ...prev,
      eligible_class_ids: classes.map((c) => String(c.id))
    }));
  };

  const handleClearClasses = () => {
    setForm((prev) => ({ ...prev, eligible_class_ids: [] }));
  };

  // Start a fresh program entry for this branch
  const handleCreateNewProgram = () => {
    setFeedback(null);
    const defaultSessionId =
      activeSession?.id ||
      (sessions.find((s) => Number(s.is_current) === 1)?.id ?? sessions[0]?.id ?? '');

    setForm({
      ...EMPTY_FORM,
      branch_id: selectedBranchId,
      session_id: defaultSessionId,
      title: `RDB Scholarship Test (RDBST) ${new Date().getFullYear()}`
    });
  };

  // Save (Create or Update) Program Configuration
  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!form.title.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a Scholarship Program Title.' });
      return;
    }
    if (!form.session_id) {
      setFeedback({ type: 'error', text: 'Please select an Academic Session.' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        action: 'save_program',
        id: form.id,
        branch_id: Number(form.branch_id || selectedBranchId),
        session_id: Number(form.session_id),
        title: form.title.trim(),
        eligible_class_ids: form.eligible_class_ids,
        is_registration_open: Number(form.is_registration_open),
        is_result_published: Number(form.is_result_published),
        registration_start_date: toMySqlDateTime(form.registration_start_date),
        registration_end_date: toMySqlDateTime(form.registration_end_date),
        admit_card_release_date: toMySqlDateTime(form.admit_card_release_date),
        exam_date: toMySqlDateTime(form.exam_date),
        venue: form.venue.trim(),
        instructions: form.instructions.trim()
      };

      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_settings_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(activeSession?.id || '')
        },
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', text: json.message || 'Settings saved successfully.' });
        await fetchSettingsData(json.id || form.id);
      } else {
        setFeedback({ type: 'error', text: json.message || 'Unable to save settings.' });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', text: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  // Quick Registration Switch (for existing saved programs)
  const handleQuickToggleRegistration = async () => {
    const nextState = Number(form.is_registration_open) === 1 ? 0 : 1;

    if (!form.id) {
      setForm((prev) => ({ ...prev, is_registration_open: nextState }));
      return;
    }

    setToggling(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_settings_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(activeSession?.id || '')
        },
        body: JSON.stringify({
          action: 'toggle_registration',
          id: form.id,
          is_registration_open: nextState
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setForm((prev) => ({ ...prev, is_registration_open: nextState }));
        setPrograms((prev) =>
          prev.map((p) =>
            Number(p.id) === Number(form.id) ? { ...p, is_registration_open: nextState } : p
          )
        );
        setFeedback({ type: 'success', text: json.message });
      } else {
        setFeedback({ type: 'error', text: json.message || 'Failed to update status.' });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', text: 'Network error toggling registration status.' });
    } finally {
      setToggling(false);
    }
  };

  // Quick Result (Marks & Scholarship) Publish Switch
  const handleQuickToggleResult = async () => {
    const nextState = Number(form.is_result_published) === 1 ? 0 : 1;

    if (!form.id) {
      setForm((prev) => ({ ...prev, is_result_published: nextState }));
      return;
    }

    setTogglingResult(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_settings_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(activeSession?.id || '')
        },
        body: JSON.stringify({
          action: 'toggle_result',
          id: form.id,
          is_result_published: nextState
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setForm((prev) => ({ ...prev, is_result_published: nextState }));
        setPrograms((prev) =>
          prev.map((p) =>
            Number(p.id) === Number(form.id) ? { ...p, is_result_published: nextState } : p
          )
        );
        setFeedback({ type: 'success', text: json.message });
      } else {
        setFeedback({ type: 'error', text: json.message || 'Failed to update result visibility.' });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', text: 'Network error toggling result status.' });
    } finally {
      setTogglingResult(false);
    }
  };

  const activeBranchName = useMemo(() => {
    const found = branches.find((b) => Number(b.id) === Number(selectedBranchId));
    return found ? found.branch_name : `Branch #${selectedBranchId}`;
  }, [branches, selectedBranchId]);

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-6xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <Settings size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Exam & Portal Settings</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <Building2 size={10} />
                {activeBranchName}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Configure scholarship registration windows, result publication, admit card release schedule, exam date, and eligible classes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canSwitchBranch && branches.length > 0 && (
            <select
              value={selectedBranchId}
              onChange={(e) => {
                setFeedback(null);
                setSelectedBranchId(Number(e.target.value));
              }}
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs bg-slate-50 font-bold text-slate-700 outline-none cursor-pointer"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.branch_name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleCreateNewProgram}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] text-white hover:bg-slate-800 transition cursor-pointer font-semibold"
          >
            <Plus size={13} />
            <span>New Program</span>
          </button>

          <button
            type="button"
            onClick={() => fetchSettingsData(form.id || null)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span className="font-semibold">Refresh</span>
          </button>
        </div>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline opacity-75 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Existing Programs Switcher Bar */}
      {programs.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10.5px] font-bold uppercase text-slate-400 mr-1">
              Saved Programs ({programs.length}):
            </span>
            {programs.map((prog) => {
              const isSelected = Number(prog.id) === Number(form.id);
              const isOpen = Number(prog.is_registration_open) === 1;
              const isResultLive = Number(prog.is_result_published) === 1;
              return (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    populateFormFromProgram(prog, selectedBranchId, prog.session_id);
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'border-[#17264A] bg-[#17264A] text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{prog.title}</span>
                  {prog.session_name && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] ${
                        isSelected ? 'bg-white/15 text-amber-300' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {prog.session_name}
                    </span>
                  )}
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isOpen ? 'bg-emerald-400' : 'bg-rose-400'
                    }`}
                    title={isOpen ? 'Registration Open' : 'Registration Closed'}
                  />
                  {isResultLive && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] bg-amber-400/20 text-amber-300 border border-amber-400/40"
                      title="Marks & Scholarship Result Published"
                    >
                      RESULT LIVE
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Configuration Form */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-20 text-center text-slate-400 shadow-xs">
          <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
          <p>Loading branch scholarship configuration...</p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {/* Card 1: Program Identity & Live Portal Status */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <GraduationCap size={16} className="text-[#17264A]" />
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                  {form.id ? `Editing Program #${form.id}` : 'Create New RDBST Program'}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Live Registration Status Switch */}
                <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
                  <span className="text-[11px] font-bold text-slate-600">Registration:</span>
                  <button
                    type="button"
                    onClick={handleQuickToggleRegistration}
                    disabled={toggling}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                      Number(form.is_registration_open) === 1
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                  >
                    {toggling ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : Number(form.is_registration_open) === 1 ? (
                      <CheckCircle2 size={12} />
                    ) : (
                      <XCircle size={12} />
                    )}
                    <span>{Number(form.is_registration_open) === 1 ? 'OPEN' : 'CLOSED'}</span>
                  </button>
                </div>

                {/* Live Marks & Scholarship Result Switch */}
                <div className="flex items-center gap-2.5 bg-amber-50/70 border border-amber-200 px-3 py-1.5 rounded-xl">
                  <span className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                    <Trophy size={12} className="text-amber-600" />
                    Marks & Scholarship:
                  </span>
                  <button
                    type="button"
                    onClick={handleQuickToggleResult}
                    disabled={togglingResult}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                      Number(form.is_result_published) === 1
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-600 text-white hover:bg-slate-700'
                    }`}
                  >
                    {togglingResult ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : Number(form.is_result_published) === 1 ? (
                      <CheckCircle2 size={12} />
                    ) : (
                      <XCircle size={12} />
                    )}
                    <span>{Number(form.is_result_published) === 1 ? 'ON (VISIBLE)' : 'OFF'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Scholarship Program Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., RDB Scholarship Test (RDBST) 2026-27"
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#17264A] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Academic Session <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={form.session_id}
                  onChange={(e) => setForm((prev) => ({ ...prev, session_id: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#17264A] focus:bg-white cursor-pointer"
                >
                  <option value="">-- Select Session --</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.session_name} {Number(s.is_current) === 1 ? '(Current)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Card 2: Important Dates & Exam Schedule */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Calendar size={16} className="text-[#17264A]" />
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                Registration, Admit Card & Exam Schedule
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 mb-1.5">
                  <Clock size={12} className="text-blue-600" />
                  Registration Start Date
                </label>
                <input
                  type="datetime-local"
                  value={form.registration_start_date}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, registration_start_date: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-800 outline-none focus:border-[#17264A]"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 mb-1.5">
                  <Clock size={12} className="text-amber-600" />
                  Registration End Date
                </label>
                <input
                  type="datetime-local"
                  value={form.registration_end_date}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, registration_end_date: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-800 outline-none focus:border-[#17264A]"
                />
              </div>

              <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-3">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-purple-900 mb-1.5">
                  <ShieldCheck size={12} className="text-purple-600" />
                  Admit Card Release Date
                </label>
                <input
                  type="datetime-local"
                  value={form.admit_card_release_date}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, admit_card_release_date: e.target.value }))
                  }
                  className="w-full rounded-lg border border-purple-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-800 outline-none focus:border-purple-600"
                />
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-900 mb-1.5">
                  <Calendar size={12} className="text-emerald-600" />
                  Scholarship Exam Date
                </label>
                <input
                  type="datetime-local"
                  value={form.exam_date}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, exam_date: e.target.value }))
                  }
                  className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-800 outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* Card 3: Eligible Classes Selection */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Layers size={16} className="text-[#17264A]" />
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                  Eligible Classes ({form.eligible_class_ids.length} Selected)
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllClasses}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleClearClasses}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-500 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            </div>

            {classes.length === 0 ? (
              <p className="text-slate-400 text-xs">No classes found in database.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {classes.map((cls) => {
                  const isChecked = form.eligible_class_ids.includes(String(cls.id));
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => handleToggleClass(cls.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        isChecked
                          ? 'border-[#17264A] bg-[#17264A] text-[#f2a900] shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {cls.class_name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Card 4: Exam Venue & Candidate Instructions */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileText size={16} className="text-[#17264A]" />
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                Exam Center Venue & Admit Card Instructions
              </h3>
            </div>

            <div className="space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 mb-1">
                  <MapPin size={12} className="text-slate-400" />
                  Exam Center Venue
                </label>
                <input
                  type="text"
                  placeholder="e.g., RDB Academy Campus, Desahi, Deoria (U.P.)"
                  value={form.venue}
                  onChange={(e) => setForm((prev) => ({ ...prev, venue: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#17264A] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Important Instructions (Printed on Admit Card & Portal)
                </label>
                <textarea
                  rows={4}
                  placeholder="Enter exam reporting time, required stationery, ID proof rules, etc..."
                  value={form.instructions}
                  onChange={(e) => setForm((prev) => ({ ...prev, instructions: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#17264A] focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Submit Footer Bar */}
          <div className="flex items-center justify-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#17264A] text-white text-xs font-bold hover:bg-slate-800 transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{form.id ? 'Save Scholarship Settings' : 'Create Scholarship Program'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}