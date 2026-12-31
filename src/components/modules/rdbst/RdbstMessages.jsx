import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  MessageSquare, Send, PlusCircle, FileCode2, RefreshCw, Building2,
  CheckCircle2, AlertCircle, Loader2, X, Trash2, Edit3, Search,
  Users, History, Smartphone, CheckSquare, Square, ImagePlus, Save
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const DEFAULT_SAMPLE_JSON = `{"messaging_product":"whatsapp","recipient_type":"individual","to":"{{to}}","type":"template","template":{"name":"rdbst_welcome","language":{"code":"en"},"components":[{"type":"header","parameters":[{"type":"image","image":{"link":"{{1}}"}}]},{"type":"body","parameters":[]}]},"biz_opaque_callback_data":"{{BizOpaqueCallbackData}}"}`;

const STUDENT_FIELD_OPTIONS = [
  { value: 'student_name', label: 'Student Name' },
  { value: 'father_name', label: "Father's Name" },
  { value: 'registration_no', label: 'Registration No' },
  { value: 'roll_no', label: 'Roll No' },
  { value: 'class_name', label: 'Class Name' },
  { value: 'room_no', label: 'Room No' },
  { value: 'seat_no', label: 'Seat No' },
  { value: 'room_seat', label: 'Room & Seat' },
  { value: 'obtained_marks', label: 'Obtained Marks' },
  { value: 'percentage', label: 'Percentage' },
  { value: 'rank_no', label: 'Branch Rank' },
  { value: 'scholarship_title', label: 'Scholarship Title' }
];

export default function RdbstMessages({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [templates, setTemplates] = useState([]);
  const [students, setStudents] = useState([]);
  const [classesMap, setClassesMap] = useState({});
  const [logs, setLogs] = useState([]);
  const [branchInfo, setBranchInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [bannerMsg, setBannerMsg] = useState(null);

  // Active Tab: SEND | TEMPLATES | LOGS
  const [activeTab, setActiveTab] = useState('SEND');

  // Send Tab State
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [paramMappings, setParamMappings] = useState({});
  const [selectedStudentIds, setSelectedStudentIds] = useState(new Set());
  const [sending, setSending] = useState(false);
  const [uploadingParamKey, setUploadingParamKey] = useState('');
  const [savingDefaults, setSavingDefaults] = useState(false);
  const paramFileInputRef = useRef(null);
  const targetParamKeyRef = useRef('');

  // Student Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [rollFilter, setRollFilter] = useState('ALL');

  // Add / Edit Template Form State
  const [editingTemplateId, setEditingTemplateId] = useState(0);
  const [templateLabel, setTemplateLabel] = useState('');
  const [payloadJson, setPayloadJson] = useState(DEFAULT_SAMPLE_JSON);
  const [previewMessage, setPreviewMessage] = useState('');
  const [defaultHeaderUrl, setDefaultHeaderUrl] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [uploadingFormImg, setUploadingFormImg] = useState(false);
  const formImgInputRef = useRef(null);

  // 1. Fetch Templates, Candidates & Logs
  const fetchSetup = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_messages_action.php?action=get_message_setup&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const tplList = json.templates || [];
        setTemplates(tplList);
        setStudents(json.students || []);
        setClassesMap(json.classes || {});
        setLogs(json.logs || []);
        if (json.branch_info) setBranchInfo(json.branch_info);

        if (tplList.length > 0 && !selectedTemplateId) {
          setSelectedTemplateId(String(tplList[0].id));
        }
      }
    } catch (err) {
      console.error('Failed to load RDBST messages setup:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId, selectedTemplateId]);

  useEffect(() => {
    fetchSetup();
  }, [fetchSetup]);

  const activeTemplate = useMemo(
    () => templates.find((t) => String(t.id) === String(selectedTemplateId)) || null,
    [templates, selectedTemplateId]
  );

  // Extract custom {{...}} placeholders from active template's JSON
  const customPlaceholders = useMemo(() => {
    if (!activeTemplate?.payload_json) return [];
    const matches = activeTemplate.payload_json.match(/\{\{([^}]+)\}\}/g) || [];
    const unique = new Set();
    matches.forEach((m) => {
      const key = m.replace(/^\{\{|\}\}$/g, '').trim();
      if (key && key !== 'to' && key !== 'BizOpaqueCallbackData') {
        unique.add(key);
      }
    });
    return Array.from(unique);
  }, [activeTemplate]);

  // Populate saved default_params automatically whenever activeTemplate changes
  useEffect(() => {
    if (!activeTemplate) return;
    const saved = activeTemplate.default_params || {};
    const nextMap = {};
    customPlaceholders.forEach((key) => {
      nextMap[key] = saved[key] || { mode: 'STATIC', value: '' };
    });
    setParamMappings(nextMap);
  }, [activeTemplate, customPlaceholders.join(',')]);

  // Upload header image helper (used by both Send tab and Add/Edit Template tab)
  const uploadImageToServer = async (file) => {
    const fd = new FormData();
    fd.append('action', 'upload_header_image');
    fd.append('branch_id', String(branchId));
    fd.append('session_id', String(sessionId));
    fd.append('header_image', file);

    const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_messages_action.php`, {
      method: 'POST',
      headers: { 'X-Session-Id': String(sessionId) },
      body: fd
    });
    return await res.json();
  };

  const handleParamImageUpload = async (e) => {
    const file = e.target.files?.[0];
    const pKey = targetParamKeyRef.current;
    if (!file || !pKey) return;

    setUploadingParamKey(pKey);
    setBannerMsg(null);
    try {
      const json = await uploadImageToServer(file);
      if (json.status === 'success' && json.image_url) {
        const updated = {
          ...paramMappings,
          [pKey]: { mode: 'STATIC', value: json.image_url }
        };
        setParamMappings(updated);

        // Immediately persist this image URL as the template's permanent default
        if (activeTemplate) {
          await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_messages_action.php`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Session-Id': String(sessionId)
            },
            body: JSON.stringify({
              action: 'save_template_defaults',
              branch_id: branchId,
              session_id: sessionId,
              template_id: activeTemplate.id,
              default_params: updated
            })
          });
          await fetchSetup();
        }
        setBannerMsg({ type: 'success', text: 'Header image uploaded and saved permanently for this template.' });
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Image upload failed.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error uploading header image.' });
    } finally {
      setUploadingParamKey('');
      if (paramFileInputRef.current) paramFileInputRef.current.value = '';
    }
  };

  const handleSaveCurrentDefaults = async () => {
    if (!activeTemplate) return;
    setSavingDefaults(true);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_messages_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'save_template_defaults',
          branch_id: branchId,
          session_id: sessionId,
          template_id: activeTemplate.id,
          default_params: paramMappings
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchSetup();
      }
    } finally {
      setSavingDefaults(false);
    }
  };

  // Filtered Students
  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchClass = classFilter === 'ALL' || String(s.class_id) === String(classFilter);
      const hasRoll = Boolean(s.roll_no && String(s.roll_no).trim() !== '');
      const matchRoll =
        rollFilter === 'ALL' ||
        (rollFilter === 'ALLOTTED' && hasRoll) ||
        (rollFilter === 'PENDING' && !hasRoll);

      const matchSearch =
        !q ||
        s.student_name?.toLowerCase().includes(q) ||
        s.father_name?.toLowerCase().includes(q) ||
        s.registration_no?.toLowerCase().includes(q) ||
        s.roll_no?.toLowerCase().includes(q) ||
        s.whatsapp_no?.toLowerCase().includes(q);

      return matchClass && matchRoll && matchSearch;
    });
  }, [students, classFilter, rollFilter, searchTerm]);

  const toggleStudent = (id) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allFilteredSelected =
    filteredStudents.length > 0 && filteredStudents.every((s) => selectedStudentIds.has(s.id));

  const toggleSelectAllFiltered = () => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredStudents.forEach((s) => next.delete(s.id));
      } else {
        filteredStudents.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  // 2. Save New or Edited WhatsApp Template
  const handleFormImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFormImg(true);
    try {
      const json = await uploadImageToServer(file);
      if (json.status === 'success' && json.image_url) {
        setDefaultHeaderUrl(json.image_url);
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Image upload failed.' });
      }
    } finally {
      setUploadingFormImg(false);
      if (formImgInputRef.current) formImgInputRef.current.value = '';
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!payloadJson.trim() || !previewMessage.trim()) {
      setBannerMsg({ type: 'error', text: 'Both Template JSON and Preview Message are required.' });
      return;
    }

    const defaultParamsObj = defaultHeaderUrl.trim()
      ? { '1': { mode: 'STATIC', value: defaultHeaderUrl.trim() } }
      : {};

    setSavingTemplate(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_messages_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'save_template',
          branch_id: branchId,
          session_id: sessionId,
          id: editingTemplateId,
          template_label: templateLabel.trim(),
          payload_json: payloadJson.trim(),
          preview_message: previewMessage.trim(),
          default_params: defaultParamsObj
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        setEditingTemplateId(0);
        setTemplateLabel('');
        setPayloadJson(DEFAULT_SAMPLE_JSON);
        setPreviewMessage('');
        setDefaultHeaderUrl('');
        await fetchSetup();
        setActiveTab('SEND');
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to save template.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error saving template.' });
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleEditTemplate = (tpl) => {
    setEditingTemplateId(tpl.id);
    setTemplateLabel(tpl.template_label || '');
    setPayloadJson(tpl.payload_json || '');
    setPreviewMessage(tpl.preview_message || '');
    setDefaultHeaderUrl(tpl.default_params?.['1']?.value || '');
    setActiveTab('TEMPLATES');
  };

  const handleDeleteTemplate = async (tpl) => {
    if (!window.confirm(`Delete template "${tpl.template_label}"?`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_messages_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'delete_template',
          branch_id: branchId,
          session_id: sessionId,
          id: tpl.id
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        if (String(selectedTemplateId) === String(tpl.id)) {
          setSelectedTemplateId('');
        }
        await fetchSetup();
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error deleting template.' });
    }
  };

  // 3. Send Selected Template to Selected RDBST Students
  const handleSendMessages = async () => {
    if (!selectedTemplateId) {
      setBannerMsg({ type: 'error', text: 'Please select a template from the dropdown first.' });
      return;
    }
    if (selectedStudentIds.size === 0) {
      setBannerMsg({ type: 'error', text: 'Please select at least one RDBST student.' });
      return;
    }

    if (
      !window.confirm(
        `Send "${activeTemplate?.template_label}" via WhatsApp to ${selectedStudentIds.size} selected student(s)?`
      )
    ) {
      return;
    }

    setSending(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_messages_action.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Id': String(sessionId)
        },
        body: JSON.stringify({
          action: 'send_messages',
          branch_id: branchId,
          session_id: sessionId,
          template_id: Number(selectedTemplateId),
          student_ids: Array.from(selectedStudentIds),
          param_mappings: paramMappings
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        setSelectedStudentIds(new Set());
        await fetchSetup();
      } else {
        const extraErr = json.errors?.length ? ` — ${json.errors[0]}` : '';
        setBannerMsg({ type: 'error', text: `${json.message || 'Dispatch failed.'}${extraErr}` });
        await fetchSetup();
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error while dispatching WhatsApp messages.' });
    } finally {
      setSending(false);
    }
  };

  // Live interpolated preview & header image URL
  const activeHeaderImageUrl = useMemo(() => {
    const val = paramMappings['1']?.value || '';
    return /^https?:\/\/.+\.(png|jpg|jpeg|webp|gif)/i.test(val) || /^https?:\/\//i.test(val) ? val : '';
  }, [paramMappings]);

  const samplePreviewRendered = useMemo(() => {
    if (!activeTemplate) return '';
    let text = activeTemplate.preview_message || '';
    const sampleStu =
      students.find((s) => selectedStudentIds.has(s.id)) || students[0] || null;

    if (sampleStu) {
      const map = {
        student_name: sampleStu.student_name || 'Student Name',
        father_name: sampleStu.father_name || 'Father Name',
        registration_no: sampleStu.registration_no || 'RDBST26-B1-0001',
        roll_no: sampleStu.roll_no || 'RDBST260001',
        class_name: sampleStu.class_name || 'Class',
        room_no: sampleStu.room_no || 'Room-1',
        seat_no: sampleStu.seat_no || 'B01-L'
      };
      text = text.replace(/\{\{([^}]+)\}\}/g, (_, k) => {
        const cleanK = k.trim();
        if (paramMappings[cleanK]) {
          const cfg = paramMappings[cleanK];
          if (cfg.mode === 'FIELD' && cfg.value) return sampleStu[cfg.value] || `{{${cleanK}}}`;
          if (cfg.value) return cfg.value;
        }
        return map[cleanK] ?? `{{${cleanK}}}`;
      });
    }
    return text;
  }, [activeTemplate, students, selectedStudentIds, paramMappings]);

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      {/* Hidden file input for quick header image upload inside Send tab */}
      <input
        ref={paramFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleParamImageUpload}
        className="hidden"
      />

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <MessageSquare size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST WhatsApp Templates & Messaging</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Save WhatsApp API JSON templates with permanent header images and dispatch notifications to RDBST students
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('SEND')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              activeTab === 'SEND' ? 'bg-[#17264A] text-[#f2a900] shadow-2xs' : 'text-slate-600 hover:bg-white'
            }`}
          >
            <Send size={13} />
            <span>Send Messages</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('TEMPLATES')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              activeTab === 'TEMPLATES' ? 'bg-[#17264A] text-[#f2a900] shadow-2xs' : 'text-slate-600 hover:bg-white'
            }`}
          >
            <PlusCircle size={13} />
            <span>Add / Manage Templates ({templates.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('LOGS')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              activeTab === 'LOGS' ? 'bg-[#17264A] text-[#f2a900] shadow-2xs' : 'text-slate-600 hover:bg-white'
            }`}
          >
            <History size={13} />
            <span>Sent Logs ({logs.length})</span>
          </button>

          <button
            type="button"
            onClick={fetchSetup}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-white transition cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{bannerMsg.text}</span>
          </div>
          <button onClick={() => setBannerMsg(null)} className="opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: SELECT TEMPLATE, PREVIEW & SEND TO RDBST STUDENTS            */}
      {/* =================================================================== */}
      {activeTab === 'SEND' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Panel: Template Dropdown, Saved Image/Param Mapper & Preview */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-xs font-bold text-slate-900">1. Choose WhatsApp Template</h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTemplateId(0);
                    setTemplateLabel('');
                    setPayloadJson(DEFAULT_SAMPLE_JSON);
                    setPreviewMessage('');
                    setDefaultHeaderUrl('');
                    setActiveTab('TEMPLATES');
                  }}
                  className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                >
                  + New Template
                </button>
              </div>

              <div>
                <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">
                  Select Saved Template
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold bg-slate-50 outline-none cursor-pointer"
                >
                  {templates.length === 0 ? (
                    <option value="">No Templates Added Yet</option>
                  ) : (
                    templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.template_label} [{tpl.template_name}]
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Dynamic Placeholder Mapping (Auto-loaded from DB + Direct Image Upload) */}
              {customPlaceholders.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-bold uppercase text-slate-500">
                      Template Parameters (Auto-Saved)
                    </span>
                    <button
                      type="button"
                      disabled={savingDefaults}
                      onClick={handleSaveCurrentDefaults}
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      <Save size={11} />
                      <span>{savingDefaults ? 'Saving...' : 'Save as Default'}</span>
                    </button>
                  </div>

                  {customPlaceholders.map((pKey) => {
                    const cfg = paramMappings[pKey] || { mode: 'STATIC', value: '' };
                    return (
                      <div key={pKey} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <code className="font-mono font-bold text-[#17264A] bg-amber-100 px-2 py-0.5 rounded">
                            {`{{${pKey}}}`}
                          </code>

                          <div className="flex items-center gap-1.5">
                            {cfg.mode === 'STATIC' && (
                              <button
                                type="button"
                                disabled={uploadingParamKey === pKey}
                                onClick={() => {
                                  targetParamKeyRef.current = pKey;
                                  paramFileInputRef.current?.click();
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#17264A] text-[#f2a900] font-bold text-[10.5px] cursor-pointer"
                              >
                                {uploadingParamKey === pKey ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <ImagePlus size={11} />
                                )}
                                <span>Upload Image</span>
                              </button>
                            )}

                            <select
                              value={cfg.mode}
                              onChange={(e) =>
                                setParamMappings((prev) => ({
                                  ...prev,
                                  [pKey]: { mode: e.target.value, value: '' }
                                }))
                              }
                              className="border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold bg-white outline-none"
                            >
                              <option value="STATIC">Image URL / Static</option>
                              <option value="FIELD">Student Field</option>
                            </select>
                          </div>
                        </div>

                        {cfg.mode === 'FIELD' ? (
                          <select
                            value={cfg.value}
                            onChange={(e) =>
                              setParamMappings((prev) => ({
                                ...prev,
                                [pKey]: { mode: 'FIELD', value: e.target.value }
                              }))
                            }
                            className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold bg-white outline-none"
                          >
                            <option value="">-- Select Student Field --</option>
                            {STUDENT_FIELD_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={cfg.value}
                            onChange={(e) =>
                              setParamMappings((prev) => ({
                                ...prev,
                                [pKey]: { mode: 'STATIC', value: e.target.value }
                              }))
                            }
                            placeholder={`Upload image or paste URL for {{${pKey}}}...`}
                            className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white outline-none"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* WhatsApp Message Preview Card (With Header Image Thumbnail) */}
              {activeTemplate && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <span className="text-[10.5px] font-bold uppercase text-slate-400 block">
                    Template Message Preview
                  </span>
                  <div className="rounded-2xl rounded-tl-none bg-[#e7ffdb] border border-emerald-200 p-3 text-slate-900 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono font-bold text-emerald-800 border-b border-emerald-200/70 pb-1">
                      <span>Template: {activeTemplate.template_name}</span>
                      <span>Lang: {activeTemplate.language_code}</span>
                    </div>

                    {activeHeaderImageUrl && (
                      <div className="rounded-xl overflow-hidden border border-emerald-200/80 bg-white">
                        <img
                          src={activeHeaderImageUrl}
                          alt="WhatsApp Header"
                          className="w-full max-h-36 object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>
                    )}

                    <p className="text-xs leading-relaxed whitespace-pre-wrap">{samplePreviewRendered}</p>
                  </div>
                </div>
              )}

              {/* Send Action Button */}
              <button
                type="button"
                disabled={sending || !selectedTemplateId || selectedStudentIds.size === 0}
                onClick={handleSendMessages}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-extrabold text-xs shadow-xs transition cursor-pointer disabled:opacity-40"
              >
                {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                <span>
                  {sending
                    ? 'Sending WhatsApp Messages...'
                    : `Send to ${selectedStudentIds.size} Selected Student(s)`}
                </span>
              </button>
            </div>
          </div>

          {/* Right Panel: RDBST Recipients Selection Table */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900">2. Select RDBST Recipients</h3>
                <p className="text-[10.5px] text-slate-500">
                  Selected: <strong>{selectedStudentIds.size}</strong> of {filteredStudents.length} filtered students
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
                >
                  <option value="ALL">All Classes</option>
                  {Object.entries(classesMap).map(([id, name]) => (
                    <option key={id} value={id}>{name}</option>
                  ))}
                </select>

                <select
                  value={rollFilter}
                  onChange={(e) => setRollFilter(e.target.value)}
                  className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs bg-slate-50 font-semibold outline-none cursor-pointer"
                >
                  <option value="ALL">All Roll Status</option>
                  <option value="ALLOTTED">Roll Allotted</option>
                  <option value="PENDING">Roll Pending</option>
                </select>

                <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 w-44">
                  <Search size={13} className="text-slate-400 shrink-0" />
                  <input
                    type="text"
                    placeholder="Search name, reg, phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold outline-none"
                  />
                  {searchTerm && (
                    <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600">
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[560px] overflow-y-auto border border-slate-100 rounded-xl">
              {loading ? (
                <div className="py-16 text-center text-slate-400">
                  <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                  <p>Loading RDBST students...</p>
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="py-16 text-center text-slate-400">
                  <Users size={32} className="mx-auto mb-2 opacity-40" />
                  <p>No students match your filter criteria.</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-50 z-10">
                    <tr className="border-b border-slate-200 text-[10.5px] font-bold text-slate-600 uppercase">
                      <th className="py-2.5 px-3 w-10 text-center">
                        <button
                          type="button"
                          onClick={toggleSelectAllFiltered}
                          className="text-slate-700 hover:text-[#17264A] cursor-pointer"
                          title="Select / Deselect All Filtered"
                        >
                          {allFilteredSelected ? <CheckSquare size={15} /> : <Square size={15} />}
                        </button>
                      </th>
                      <th className="py-2.5 px-3">Student & Reg No</th>
                      <th className="py-2.5 px-3">Class</th>
                      <th className="py-2.5 px-3">Roll & Seat</th>
                      <th className="py-2.5 px-3">WhatsApp No</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredStudents.map((stu) => {
                      const isChecked = selectedStudentIds.has(stu.id);
                      return (
                        <tr
                          key={stu.id}
                          onClick={() => toggleStudent(stu.id)}
                          className={`cursor-pointer transition ${
                            isChecked ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center">
                            {isChecked ? (
                              <CheckSquare size={15} className="mx-auto text-[#17264A]" />
                            ) : (
                              <Square size={15} className="mx-auto text-slate-400" />
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{stu.student_name}</div>
                            <div className="text-[10.5px] font-mono text-slate-500">
                              {stu.registration_no} • F: {stu.father_name || '—'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              {stu.class_name}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                            <div className="font-bold text-slate-800">{stu.roll_no || 'Roll Pending'}</div>
                            {stu.room_no && (
                              <div className="text-[10px] text-slate-500">
                                {stu.room_no} / {stu.seat_no}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap font-mono font-bold text-emerald-700">
                            <span className="inline-flex items-center gap-1">
                              <Smartphone size={11} /> {stu.whatsapp_no || '—'}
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
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: ADD & MANAGE WHATSAPP JSON TEMPLATES                         */}
      {/* =================================================================== */}
      {activeTab === 'TEMPLATES' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSaveTemplate}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <FileCode2 size={15} className="text-[#17264A]" />
                {editingTemplateId ? 'Edit WhatsApp Template' : 'Add New WhatsApp Template'}
              </h3>
              {editingTemplateId > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTemplateId(0);
                    setTemplateLabel('');
                    setPayloadJson(DEFAULT_SAMPLE_JSON);
                    setPreviewMessage('');
                    setDefaultHeaderUrl('');
                  }}
                  className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">
                Template Display Title
              </label>
              <input
                type="text"
                value={templateLabel}
                onChange={(e) => setTemplateLabel(e.target.value)}
                placeholder="e.g. RDBST Welcome Message"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold bg-slate-50 focus:bg-white outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10.5px] font-bold uppercase text-slate-500">
                  Default Header Image URL (Optional — Saved Permanently)
                </label>
                <input
                  ref={formImgInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFormImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingFormImg}
                  onClick={() => formImgInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#17264A] text-[#f2a900] font-bold text-[10.5px] cursor-pointer"
                >
                  {uploadingFormImg ? <Loader2 size={11} className="animate-spin" /> : <ImagePlus size={11} />}
                  <span>Upload Header Image</span>
                </button>
              </div>
              <input
                type="text"
                value={defaultHeaderUrl}
                onChange={(e) => setDefaultHeaderUrl(e.target.value)}
                placeholder="Upload an image or paste https://... URL for {{1}}"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">
                WhatsApp Cloud API Template JSON *
              </label>
              <textarea
                rows={6}
                value={payloadJson}
                onChange={(e) => setPayloadJson(e.target.value)}
                placeholder='{"messaging_product":"whatsapp","recipient_type":"individual","to":"{{to}}",...}'
                className="w-full border border-slate-200 rounded-xl p-3 font-mono text-[11px] bg-slate-950 text-emerald-300 outline-none"
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">
                Template Preview Message *
              </label>
              <textarea
                rows={4}
                value={previewMessage}
                onChange={(e) => setPreviewMessage(e.target.value)}
                placeholder="Write the human-readable WhatsApp message preview shown before sending..."
                className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50 focus:bg-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingTemplate}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#17264A] hover:bg-slate-800 text-[#f2a900] font-bold shadow-xs transition cursor-pointer disabled:opacity-40"
            >
              {savingTemplate ? <Loader2 size={14} className="animate-spin" /> : <PlusCircle size={14} />}
              <span>{editingTemplateId ? 'Update Template' : 'Save Template to Database'}</span>
            </button>
          </form>

          {/* Right: Saved Templates List */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Saved WhatsApp Templates ({templates.length})
            </h3>

            {templates.length === 0 ? (
              <div className="py-16 text-center text-slate-400">
                <MessageSquare size={32} className="mx-auto mb-2 opacity-40" />
                <p>No templates saved yet.</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
                {templates.map((tpl) => {
                  const savedImg = tpl.default_params?.['1']?.value || '';
                  return (
                    <div
                      key={tpl.id}
                      className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 text-xs">{tpl.template_label}</div>
                          <div className="text-[10.5px] font-mono text-slate-500">
                            Name: <strong>{tpl.template_name}</strong> • Lang: <strong>{tpl.language_code}</strong>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditTemplate(tpl)}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                            title="Edit Template"
                          >
                            <Edit3 size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(tpl)}
                            className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                            title="Delete Template"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      {savedImg && (
                        <div className="text-[10.5px] font-mono text-blue-700 truncate bg-blue-50 px-2 py-1 rounded border border-blue-200">
                          Saved Image: {savedImg}
                        </div>
                      )}

                      <div className="rounded-lg bg-[#e7ffdb] border border-emerald-200 p-2.5 text-[11px] text-slate-800 whitespace-pre-wrap">
                        {tpl.preview_message}
                      </div>

                      <details className="text-[10.5px]">
                        <summary className="cursor-pointer font-bold text-slate-500 hover:text-slate-800">
                          View Raw JSON Payload
                        </summary>
                        <pre className="mt-1.5 p-2.5 rounded-lg bg-slate-900 text-emerald-300 font-mono text-[10px] overflow-x-auto">
                          {tpl.payload_json}
                        </pre>
                      </details>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: SENT MESSAGE LOGS                                            */}
      {/* =================================================================== */}
      {activeTab === 'LOGS' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
          {logs.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <History size={32} className="mx-auto mb-2 opacity-40" />
              <p>No WhatsApp messages sent yet for this branch session.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                  <th className="py-3 px-3.5">Sent At</th>
                  <th className="py-3 px-3.5">Student</th>
                  <th className="py-3 px-3.5">Reg No</th>
                  <th className="py-3 px-3.5">WhatsApp</th>
                  <th className="py-3 px-3.5">Template</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5">API Response</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.map((lg) => (
                  <tr key={lg.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3.5 whitespace-nowrap text-[10.5px] text-slate-500">{lg.sent_at}</td>
                    <td className="py-2.5 px-3.5 font-bold text-slate-900 whitespace-nowrap">{lg.student_name}</td>
                    <td className="py-2.5 px-3.5 font-mono text-slate-600 whitespace-nowrap">{lg.registration_no}</td>
                    <td className="py-2.5 px-3.5 font-mono font-bold text-slate-800 whitespace-nowrap">{lg.recipient_phone}</td>
                    <td className="py-2.5 px-3.5 font-mono text-[11px]">{lg.template_name}</td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          lg.status === 'SENT'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {lg.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 max-w-xs truncate font-mono text-[10px] text-slate-500" title={lg.api_response}>
                      {lg.api_response}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}