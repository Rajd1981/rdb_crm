import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Image,
  UserCheck,
  Camera,
  Trophy,
  GraduationCap,
  Megaphone,
  Trash2,
  Plus,
  Loader2,
  Calendar,
  AlertCircle,
  ExternalLink,
  Layers,
  CheckCircle2,
  X,
  ScanFace,
  KeyRound,
  RefreshCw,
  UploadCloud
} from 'lucide-react';
import * as faceapi from '@vladmandic/face-api';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const TABS = [
  { id: 'sliders', label: 'Front Sliders', icon: Image },
  { id: 'leadership', label: 'Leadership Desk', icon: UserCheck },
  { id: 'gallery', label: 'Gallery & Events', icon: Camera },
  { id: 'face_scanner', label: 'Face Finder Scanner', icon: ScanFace },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
  { id: 'alumni', label: 'Alumni', icon: GraduationCap },
  { id: 'news', label: 'News / Notices', icon: Megaphone }
];

const MODEL_URI = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';

export default function HeaderSetting({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [activeTab, setActiveTab] = useState('sliders');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [extractingStatus, setExtractingStatus] = useState('');
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Custom Event Key State
  const [eventKey, setEventKey] = useState('');

  // Data Collections
  const [data, setData] = useState({
    sliders: [],
    leadership: [],
    gallery: [],
    achievements: [],
    alumni: [],
    news: []
  });

  // Face Finder Tab States
  const videoRef = useRef(null);
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scannerResults, setScannerResults] = useState([]);
  const [filterEventKey, setFilterEventKey] = useState('');

  // -------------------------------------------------------------
  // Load AI Vision Models
  // -------------------------------------------------------------
  useEffect(() => {
    async function initModels() {
      try {
        await Promise.all([
          faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URI),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URI),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URI)
        ]);
        setModelsLoaded(true);
      } catch (err) {
        console.error('Failed to load FaceAPI neural models:', err);
      }
    }
    initModels();
  }, []);

  // -------------------------------------------------------------
  // Auto-generate Event Key helper
  // -------------------------------------------------------------
  const generateNewEventKey = () => {
    const randomHex = Math.random().toString(36).substring(2, 7).toUpperCase();
    const key = `EVT-${randomHex}-${new Date().getFullYear()}`;
    setEventKey(key);
  };

  // -------------------------------------------------------------
  // Data Loader
  // -------------------------------------------------------------
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/branch_admin.php?action=get_data&branch_id=${branchId}&session_id=${sessionId}`,
        {
          headers: { 'X-Session-Id': String(sessionId) }
        }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setData({
          sliders: json.data?.sliders || [],
          leadership: json.data?.leadership || [],
          gallery: json.data?.gallery || [],
          achievements: json.data?.achievements || [],
          alumni: json.data?.alumni || [],
          news: json.data?.news || []
        });
      } else {
        setFeedback({ type: 'error', message: json.message || 'Failed to fetch content settings.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error connecting to settings backend.' });
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // -------------------------------------------------------------
  // Extract Face Descriptors Prior to Upload
  // -------------------------------------------------------------
  const extractDescriptorsFromInput = async (files) => {
    if (!files || files.length === 0 || !modelsLoaded) return {};
    const descriptorMap = {};

    for (let i = 0; i < files.length; i++) {
      setExtractingStatus(`Scanning faces in photo ${i + 1} of ${files.length}...`);
      const file = files[i];
      try {
        const img = await faceapi.bufferToImage(file);
        const detections = await faceapi
          .detectAllFaces(img)
          .withFaceLandmarks()
          .withFaceDescriptors();

        descriptorMap[`photo_${i}`] = detections.map((det) => Array.from(det.descriptor));
      } catch (err) {
        console.warn(`Face extraction skipped for photo ${i}:`, err);
        descriptorMap[`photo_${i}`] = [];
      }
    }
    setExtractingStatus('');
    return descriptorMap;
  };

  // -------------------------------------------------------------
  // Form Submission Handler
  // -------------------------------------------------------------
  const handleFormSubmit = async (e, actionName) => {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    formData.append('branch_id', branchId);
    if (sessionId) formData.append('session_id', sessionId);

    try {
      setSubmitting(true);
      setFeedback({ type: '', message: '' });

      // If creating an event album, extract facial vectors first
      if (actionName === 'add_gallery_event') {
        const photoInput = form.querySelector('input[name="photos[]"]');
        if (photoInput && photoInput.files.length > 0) {
          const descriptors = await extractDescriptorsFromInput(photoInput.files);
          formData.append('face_descriptors_map', JSON.stringify(descriptors));
        }
      }

      const res = await fetch(`${API_BASE_URL}/branch_admin.php?action=${actionName}`, {
        method: 'POST',
        headers: { 'X-Session-Id': String(sessionId) },
        body: formData
      });

      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: json.message || 'Item saved successfully.' });
        form.reset();
        setEventKey('');
        loadData();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Failed to save item.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to upload item. Please try again.' });
    } finally {
      setSubmitting(false);
      setExtractingStatus('');
    }
  };

  // -------------------------------------------------------------
  // Delete Item Handler
  // -------------------------------------------------------------
  const handleDeleteItem = async (type, id) => {
    if (!window.confirm(`Are you sure you want to delete this ${type}?`)) return;

    const formData = new FormData();
    formData.append('branch_id', branchId);
    formData.append('type', type);
    formData.append('id', id);
    if (sessionId) formData.append('session_id', sessionId);

    try {
      const res = await fetch(`${API_BASE_URL}/branch_admin.php?action=delete_item`, {
        method: 'POST',
        headers: { 'X-Session-Id': String(sessionId) },
        body: formData
      });
      const json = await res.json();
      if (json.status === 'success') {
        setFeedback({ type: 'success', message: `${type} deleted successfully.` });
        loadData();
      } else {
        setFeedback({ type: 'error', message: json.message || 'Delete operation failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error deleting item.' });
    }
  };

  // -------------------------------------------------------------
  // Camera & Face Scanner Handlers
  // -------------------------------------------------------------
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsWebcamActive(true);
      }
    } catch (err) {
      alert('Unable to access webcam. Please check browser permissions.');
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject;
      const tracks = stream.getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
      setIsWebcamActive(false);
    }
  };

  const performFaceScan = async (sourceElement) => {
    if (!modelsLoaded) {
      alert('Face recognition models are still downloading. Please wait 5 seconds.');
      return;
    }
    setScanning(true);
    setScannerResults([]);

    try {
      const detection = await faceapi
        .detectSingleFace(sourceElement)
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        alert('No face detected. Please ensure your face is clearly visible.');
        setScanning(false);
        return;
      }

      const queryDescriptor = Array.from(detection.descriptor);

      const res = await fetch(`${API_BASE_URL}/branch_admin.php?action=match_faces`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          descriptor: queryDescriptor,
          threshold: 0.55,
          event_key: filterEventKey.trim()
        })
      });

      const json = await res.json();
      if (json.status === 'success') {
        setScannerResults(json.data || []);
      } else {
        alert(json.message || 'Face match query failed.');
      }
    } catch (err) {
      console.error(err);
      alert('Face scanner encountered an error.');
    } finally {
      setScanning(false);
    }
  };

  const handleStaticPhotoScan = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const img = await faceapi.bufferToImage(file);
    performFaceScan(img);
  };

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs max-w-7xl mx-auto">
      {/* Alert Notifications */}
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span className="font-semibold">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: '', message: '' })}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
            <Layers size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Campus Header &amp; Website Portal Settings
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Manage front page sliders, management desk, AI face recognition galleries, news, and student achievements
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
              modelsLoaded
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                modelsLoaded ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
              }`}
            />
            {modelsLoaded ? 'AI Face Engine Ready' : 'Loading Neural Nets...'}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-1.5 flex gap-1 overflow-x-auto">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (activeTab === 'face_scanner' && isWebcamActive) stopCamera();
                setActiveTab(tab.id);
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#17264A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
          <span>Loading content details...</span>
        </div>
      ) : (
        <div className="pt-1">
          {/* ========================================================= */}
          {/* TAB 1: SLIDERS                                            */}
          {/* ========================================================= */}
          {activeTab === 'sliders' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit">
                <h3 className="text-xs font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                  <Image size={15} className="text-[#17264A]" />
                  <span>Add Banner Slider</span>
                </h3>
                <form onSubmit={(e) => handleFormSubmit(e, 'add_slider')} className="space-y-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Banner Title</label>
                    <input
                      type="text"
                      name="title"
                      placeholder="e.g. Welcome to New Session"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Subtitle</label>
                    <input
                      type="text"
                      name="subtitle"
                      placeholder="e.g. Admissions Open for 2026-27"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Display Order</label>
                    <input
                      type="number"
                      name="sort_order"
                      defaultValue="0"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                      Slide Image (PNG, JPG, HEIC, WEBP) *
                    </label>
                    <input
                      type="file"
                      name="image"
                      accept="image/*,.heic"
                      required
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#17264A] text-white font-bold py-2.5 rounded-xl text-xs hover:bg-slate-800 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    <span>Upload Slider</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold text-slate-900">Current Sliders ({data.sliders.length})</h3>
                {data.sliders.length === 0 ? (
                  <p className="text-slate-400 py-8 text-center">No sliders uploaded yet.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {data.sliders.map((s) => (
                      <div
                        key={s.id}
                        className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-xs relative group"
                      >
                        <img
                          src={s.image_url}
                          alt={s.title}
                          className="h-36 w-full object-cover bg-slate-200"
                        />
                        <div className="p-3">
                          <h4 className="font-bold text-slate-900 truncate">{s.title || 'Untitled Banner'}</h4>
                          <p className="text-[11px] text-slate-500 truncate">
                            {s.subtitle || `Order: ${s.sort_order}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem('slider', s.id)}
                          className="absolute top-2 right-2 bg-rose-600 text-white w-7 h-7 rounded-lg text-xs shadow hover:bg-rose-700 flex items-center justify-center"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: LEADERSHIP                                         */}
          {/* ========================================================= */}
          {activeTab === 'leadership' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit">
                <h3 className="text-xs font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                  <UserCheck size={15} className="text-[#17264A]" />
                  <span>Add Leadership Profile</span>
                </h3>
                <form onSubmit={(e) => handleFormSubmit(e, 'add_leadership')} className="space-y-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Full Name *</label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="e.g. Radheshyam Kushwaha"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Role / Designation *</label>
                    <input
                      type="text"
                      name="role"
                      required
                      placeholder="e.g. Director"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Desk Message</label>
                    <textarea
                      name="message"
                      rows="3"
                      placeholder="Enter leadership note for students and parents..."
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Display Order</label>
                    <input
                      type="number"
                      name="sort_order"
                      defaultValue="0"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Photo</label>
                    <input
                      type="file"
                      name="image"
                      accept="image/*,.heic"
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#17264A] text-white font-bold py-2.5 rounded-xl text-xs hover:bg-slate-800 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    <span>Save Profile</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <h3 className="text-xs font-bold text-slate-900">Leadership Desk ({data.leadership.length})</h3>
                {data.leadership.length === 0 ? (
                  <p className="text-slate-400 py-8 text-center">No leadership profiles saved.</p>
                ) : (
                  data.leadership.map((l) => (
                    <div
                      key={l.id}
                      className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl flex items-center justify-between shadow-xs gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={l.image_url || 'https://via.placeholder.com/80'}
                          alt={l.name}
                          className="w-12 h-12 rounded-full object-cover bg-slate-200 shrink-0 border border-slate-300"
                        />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wide">
                            {l.role}
                          </span>
                          <h4 className="font-bold text-slate-900 text-xs truncate">{l.name}</h4>
                          <p className="text-[11px] text-slate-500 line-clamp-1">{l.message || 'No desk note.'}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem('leadership', l.id)}
                        className="text-rose-500 hover:text-rose-700 p-2 shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: GALLERY & EVENTS WITH EVENT KEY + FACE EMBEDDING   */}
          {/* ========================================================= */}
          {activeTab === 'gallery' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit">
                <h3 className="text-xs font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                  <Camera size={15} className="text-[#17264A]" />
                  <span>Create Gallery Album</span>
                </h3>
                <form onSubmit={(e) => handleFormSubmit(e, 'add_gallery_event')} className="space-y-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Album Title *</label>
                    <input
                      type="text"
                      name="title"
                      required
                      placeholder="e.g. Annual Sports Meet 2026"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>

                  {/* EVENT KEY INPUT + GENERATOR */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10.5px] font-bold text-slate-600 flex items-center gap-1">
                        <KeyRound size={12} className="text-indigo-600" />
                        <span>Event Key (Global Face Link)</span>
                      </label>
                      <button
                        type="button"
                        onClick={generateNewEventKey}
                        className="text-[10px] text-indigo-600 hover:underline font-bold"
                      >
                        Auto Generate
                      </button>
                    </div>
                    <input
                      type="text"
                      name="event_key"
                      value={eventKey}
                      onChange={(e) => setEventKey(e.target.value.toUpperCase())}
                      placeholder="e.g. EVT-SPORTS-2026 (Optional)"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white font-mono uppercase tracking-wider"
                    />
                    <p className="text-[9.5px] text-slate-400 mt-0.5">
                      Leave blank to auto-create. All faces will be permanently searchable under this key.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Event Date</label>
                    <input
                      type="date"
                      name="event_date"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Description</label>
                    <textarea
                      name="description"
                      rows="2"
                      placeholder="Brief details about the event..."
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Cover Thumbnail</label>
                    <input
                      type="file"
                      name="thumbnail"
                      accept="image/*,.heic"
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                      Event Photos (Multiple Selection)
                    </label>
                    <input
                      type="file"
                      name="photos[]"
                      multiple
                      accept="image/*,.heic"
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold"
                    />
                    <span className="text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg p-2 block mt-1.5 leading-relaxed">
                      💡 <strong>Face Auto-Embedding:</strong> Faces in these photos will be automatically scanned and mapped into the global face database.
                    </span>
                  </div>

                  {extractingStatus && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center gap-2">
                      <Loader2 size={13} className="animate-spin text-amber-600" />
                      <span>{extractingStatus}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !modelsLoaded}
                    className="w-full bg-[#17264A] text-white font-bold py-2.5 rounded-xl text-xs hover:bg-slate-800 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    <span>{submitting ? 'Scanning & Uploading...' : 'Create Album & Index Faces'}</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold text-slate-900">Albums &amp; Images ({data.gallery.length})</h3>
                {data.gallery.length === 0 ? (
                  <p className="text-slate-400 py-8 text-center">No albums created yet.</p>
                ) : (
                  data.gallery.map((g) => (
                    <div key={g.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3">
                      <div className="flex justify-between items-start">
                        <div className="flex gap-3 items-center">
                          <img
                            src={g.thumbnail_url || 'https://via.placeholder.com/80'}
                            alt={g.title}
                            className="w-14 h-14 rounded-lg object-cover bg-slate-200 border"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-slate-900 text-xs">{g.title}</h4>
                              {g.event_key && (
                                <span className="bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold tracking-wider">
                                  {g.event_key}
                                </span>
                              )}
                            </div>
                            <p className="text-[10.5px] text-slate-400 mt-0.5">
                              {g.event_date ? new Date(g.event_date).toLocaleDateString() : 'No date'} •{' '}
                              {g.images?.length || 0} photos
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem('gallery_event', g.id)}
                          className="text-[11px] bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg font-bold hover:bg-rose-100"
                        >
                          Delete Album
                        </button>
                      </div>

                      {g.images?.length > 0 && (
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200">
                          {g.images.map((img) => (
                            <div
                              key={img.id}
                              className="relative group aspect-square rounded-lg overflow-hidden bg-slate-200"
                            >
                              <img src={img.image_url} alt="" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => handleDeleteItem('gallery_image', img.id)}
                                className="absolute inset-0 bg-rose-600/80 text-white opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-xs"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB: GLOBAL FACE FINDER & SCANNER                         */}
          {/* ========================================================= */}
          {activeTab === 'face_scanner' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <ScanFace size={16} className="text-[#17264A]" />
                  <span>Scan Face to Find Photos</span>
                </h3>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Search across <strong>all sessions, all branches, and all events</strong> from the global database simultaneously.
                </p>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Filter by Event Key (Optional)
                  </label>
                  <input
                    type="text"
                    value={filterEventKey}
                    onChange={(e) => setFilterEventKey(e.target.value.toUpperCase())}
                    placeholder="Leave blank to scan all events globally"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 font-mono uppercase tracking-wider outline-none"
                  />
                </div>

                {/* Webcam Box */}
                <div className="border border-slate-200 rounded-2xl p-3 bg-slate-50 space-y-3">
                  <div className="relative aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${!isWebcamActive && 'hidden'}`}
                    />
                    {!isWebcamActive && (
                      <div className="text-center text-slate-500 p-4">
                        <Camera size={28} className="mx-auto mb-1 opacity-50" />
                        <span className="text-[11px]">Camera currently idle</span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {!isWebcamActive ? (
                      <button
                        type="button"
                        onClick={startCamera}
                        className="flex-1 bg-slate-900 text-white font-bold py-2 rounded-xl text-xs hover:bg-slate-800 transition"
                      >
                        Start Live Camera
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={scanning}
                          onClick={() => performFaceScan(videoRef.current)}
                          className="flex-1 bg-[#17264A] text-white font-bold py-2 rounded-xl text-xs hover:bg-slate-800 flex items-center justify-center gap-1.5 transition"
                        >
                          {scanning ? <RefreshCw size={13} className="animate-spin" /> : <ScanFace size={13} />}
                          <span>Scan Face Now</span>
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="px-3 bg-slate-200 text-slate-700 font-bold rounded-xl text-xs hover:bg-slate-300"
                        >
                          Stop
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Or Upload Face Photo */}
                <div className="border-t border-slate-200 pt-3">
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                    <UploadCloud size={13} />
                    <span>Or Match from Existing Selfie / Photo</span>
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleStaticPhotoScan}
                    disabled={scanning}
                    className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold"
                  />
                </div>
              </div>

              {/* Matched Images Output */}
              <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold text-slate-900">
                    Recognized Face Matches ({scannerResults.length})
                  </h3>
                  {scannerResults.length > 0 && (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Matches Found
                    </span>
                  )}
                </div>

                {scanning ? (
                  <div className="p-16 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto animate-spin mb-2 text-[#17264A]" />
                    <span>Searching global database for matching faces...</span>
                  </div>
                ) : scannerResults.length === 0 ? (
                  <div className="p-16 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <ScanFace size={32} className="mx-auto mb-2 opacity-30 text-slate-600" />
                    <span>Scan your face or upload a photo to display matching photos from all events.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {scannerResults.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-xs relative group flex flex-col"
                      >
                        <img
                          src={item.image_url}
                          alt="Face match"
                          className="h-36 w-full object-cover bg-slate-200"
                        />
                        <div className="p-2.5 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-center text-[10px] mb-1">
                              <span className="font-mono font-bold text-indigo-700 truncate">{item.event_key}</span>
                              <span className="font-bold text-emerald-700 bg-emerald-100/60 px-1.5 py-0.2 rounded">
                                {item.match_score}%
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500">
                              Branch ID: #{item.branch_id} • Session: #{item.session_id || 'All'}
                            </p>
                          </div>
                          <a
                            href={item.image_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 text-[10px] font-bold text-[#17264A] hover:underline inline-flex items-center gap-1"
                          >
                            <span>View Full Resolution</span>
                            <ExternalLink size={10} />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: ACHIEVEMENTS                                       */}
          {/* ========================================================= */}
          {activeTab === 'achievements' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit">
                <h3 className="text-xs font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                  <Trophy size={15} className="text-[#17264A]" />
                  <span>Record Achievement</span>
                </h3>
                <form onSubmit={(e) => handleFormSubmit(e, 'add_achievement')} className="space-y-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Achievement Title *</label>
                    <input
                      type="text"
                      name="title"
                      required
                      placeholder="e.g. 1st Prize in State Science Olympiad"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Description</label>
                    <textarea
                      name="description"
                      rows="3"
                      placeholder="Student name, rank, or award details..."
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                      Certificate / Award Photo
                    </label>
                    <input
                      type="file"
                      name="image"
                      accept="image/*,.heic"
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#17264A] text-white font-bold py-2.5 rounded-xl text-xs hover:bg-slate-800 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    <span>Save Achievement</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold text-slate-900">Achievements Wall ({data.achievements.length})</h3>
                {data.achievements.length === 0 ? (
                  <p className="text-slate-400 py-8 text-center">No achievements recorded.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {data.achievements.map((a) => (
                      <div
                        key={a.id}
                        className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-xs relative group flex flex-col"
                      >
                        {a.image_url ? (
                          <img src={a.image_url} alt={a.title} className="h-40 w-full object-cover bg-slate-200" />
                        ) : (
                          <div className="h-40 bg-slate-200 flex items-center justify-center text-slate-400">
                            <Trophy size={32} />
                          </div>
                        )}
                        <div className="p-3.5 flex-1">
                          <h4 className="font-bold text-slate-900 text-xs">{a.title}</h4>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-3">
                            {a.description || 'No description provided.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem('achievement', a.id)}
                          className="absolute top-2 right-2 bg-rose-600 text-white w-7 h-7 rounded-lg text-xs shadow hover:bg-rose-700 flex items-center justify-center"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 5: ALUMNI                                             */}
          {/* ========================================================= */}
          {activeTab === 'alumni' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit">
                <h3 className="text-xs font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                  <GraduationCap size={15} className="text-[#17264A]" />
                  <span>Add Alumni Profile</span>
                </h3>
                <form onSubmit={(e) => handleFormSubmit(e, 'add_alumni')} className="space-y-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Alumni Name *</label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="e.g. Rahul Singh"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Batch / Class Year</label>
                    <input
                      type="text"
                      name="batch"
                      placeholder="e.g. Batch 2022-23"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                      Current Designation / University
                    </label>
                    <input
                      type="text"
                      name="designation"
                      placeholder="e.g. Software Engineer / IIT Kanpur"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Photo</label>
                    <input
                      type="file"
                      name="image"
                      accept="image/*,.heic"
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#17264A] text-white font-bold py-2.5 rounded-xl text-xs hover:bg-slate-800 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    <span>Save Alumni</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold text-slate-900">Notable Alumni ({data.alumni.length})</h3>
                {data.alumni.length === 0 ? (
                  <p className="text-slate-400 py-8 text-center">No alumni added.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {data.alumni.map((al) => (
                      <div
                        key={al.id}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between shadow-xs relative"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={al.image_url || 'https://via.placeholder.com/80'}
                            alt={al.name}
                            className="w-12 h-12 rounded-full object-cover bg-slate-200 shrink-0 border"
                          />
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 text-xs truncate">{al.name}</h4>
                            <p className="text-[11px] text-indigo-600 font-semibold truncate">{al.batch || 'Alumni'}</p>
                            <p className="text-[10.5px] text-slate-500 truncate">{al.designation || 'Graduate'}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem('alumni', al.id)}
                          className="text-rose-500 hover:text-rose-700 p-2 shrink-0"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 6: NEWS / CIRCULARS                                   */}
          {/* ========================================================= */}
          {activeTab === 'news' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit">
                <h3 className="text-xs font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                  <Megaphone size={15} className="text-[#17264A]" />
                  <span>Publish Circular / Notice</span>
                </h3>
                <form onSubmit={(e) => handleFormSubmit(e, 'add_news')} className="space-y-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Notice Title *</label>
                    <input
                      type="text"
                      name="title"
                      required
                      placeholder="e.g. Half-Yearly Exam Timetable Released"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">Content / Body *</label>
                    <textarea
                      name="content"
                      rows="4"
                      required
                      placeholder="Type official announcement details here..."
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-50 outline-none focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      name="is_urgent"
                      id="is_urgent"
                      value="1"
                      className="w-4 h-4 text-indigo-600 border-slate-300 rounded"
                    />
                    <label htmlFor="is_urgent" className="text-[11px] font-bold text-rose-600 uppercase tracking-wide">
                      Mark as Urgent (Front Marquee)
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#17264A] text-white font-bold py-2.5 rounded-xl text-xs hover:bg-slate-800 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    <span>Post Notice</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <h3 className="text-xs font-bold text-slate-900">Circulars &amp; Notices ({data.news.length})</h3>
                {data.news.length === 0 ? (
                  <p className="text-slate-400 py-8 text-center">No circulars posted.</p>
                ) : (
                  data.news.map((n) => (
                    <div
                      key={n.id}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 shadow-xs flex justify-between items-start gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {Number(n.is_urgent) === 1 && (
                            <span className="bg-rose-100 text-rose-700 text-[9.5px] font-bold px-2 py-0.5 rounded-full uppercase border border-rose-200">
                              Urgent
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 font-medium">
                            {n.created_at ? new Date(n.created_at.replace(' ', 'T')).toLocaleDateString() : ''}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-xs">{n.title}</h4>
                        <p className="text-[11px] text-slate-600 mt-1 whitespace-pre-line leading-relaxed">
                          {n.content}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem('news', n.id)}
                        className="text-rose-500 hover:text-rose-700 p-2 shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}