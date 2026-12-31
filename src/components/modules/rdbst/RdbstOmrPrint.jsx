import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import jsQR from 'jsqr';
import {
  Printer, QrCode, ScanLine, KeyRound, RefreshCw, Building2,
  DoorOpen, CheckCircle2, AlertCircle, Camera, Upload, Save, X, Loader2, PlugZap
} from 'lucide-react';
import { API_BASE_URL } from '../../../config/api';
import { getAuthUser } from '../../../components/RouteGuards';

const OPTIONS = ['A', 'B', 'C', 'D'];
const DEFAULT_BRIDGE_URL = 'http://127.0.0.1:5005/scan';

function extractRegNoFromText(raw = '') {
  const text = String(raw || '').trim();
  if (!text) return '';
  const match = text.match(/RDBST[A-Z0-9_-]+/i);
  return (match ? match[0] : text).trim();
}

function rotateCanvas(src, deg) {
  const normalized = ((deg % 360) + 360) % 360;
  if (normalized === 0) return src;
  const rad = (normalized * Math.PI) / 180;
  const swap = normalized === 90 || normalized === 270;
  const out = document.createElement('canvas');
  out.width = swap ? src.height : src.width;
  out.height = swap ? src.width : src.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate(rad);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return out;
}

function readQrWithJsQr(canvas) {
  const scale = Math.min(1, 1100 / Math.max(canvas.width, canvas.height));
  const sw = Math.max(1, Math.round(canvas.width * scale));
  const sh = Math.max(1, Math.round(canvas.height * scale));
  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  wctx.drawImage(canvas, 0, 0, sw, sh);

  const regions = [
    { x: Math.floor(sw * 0.55), y: 0, w: Math.ceil(sw * 0.45), h: Math.ceil(sh * 0.35) },
    { x: 0, y: 0, w: sw, h: sh },
    { x: Math.floor(sw * 0.55), y: Math.floor(sh * 0.65), w: Math.ceil(sw * 0.45), h: Math.ceil(sh * 0.35) }
  ];

  for (const r of regions) {
    if (r.w < 40 || r.h < 40) continue;
    const img = wctx.getImageData(r.x, r.y, r.w, r.h);
    const hit = jsQR(img.data, r.w, r.h, { inversionAttempts: 'attemptBoth' });
    if (hit?.data) return extractRegNoFromText(hit.data);
  }

  const qx = Math.floor(canvas.width * 0.6);
  const qy = 0;
  const qw = Math.max(1, canvas.width - qx);
  const qh = Math.max(1, Math.floor(canvas.height * 0.32));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const qImg = ctx.getImageData(qx, qy, qw, qh);
  const d = qImg.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    const v = lum < 145 ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  const qHit = jsQR(d, qw, qh, { inversionAttempts: 'attemptBoth' });
  return qHit?.data ? extractRegNoFromText(qHit.data) : '';
}

async function autoOrientAndDetectQr(inputCanvas, manualRegNo = '') {
  const detector =
    typeof window !== 'undefined' && 'BarcodeDetector' in window
      ? new window.BarcodeDetector({ formats: ['qr_code'] })
      : null;

  for (const deg of [0, 90, 270, 180]) {
    const testCanvas = rotateCanvas(inputCanvas, deg);
    let code = '';

    if (detector) {
      try {
        const hits = await detector.detect(testCanvas);
        if (hits?.[0]?.rawValue) code = extractRegNoFromText(hits[0].rawValue);
      } catch {
        // Fallback to jsQR
      }
    }
    if (!code) code = readQrWithJsQr(testCanvas);

    if (code) {
      return { canvas: testCanvas, regNo: manualRegNo.trim() || code, rotation: deg };
    }
  }

  return { canvas: inputCanvas, regNo: manualRegNo.trim(), rotation: 0 };
}

export default function RdbstOmrPrintAndScan({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || '';

  const [students, setStudents] = useState([]);
  const [classesMap, setClassesMap] = useState({});
  const [answerKeys, setAnswerKeys] = useState({});
  const [branchInfo, setBranchInfo] = useState(null);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [bannerMsg, setBannerMsg] = useState(null);

  const [activeTab, setActiveTab] = useState('PRINT');

  const [selectedRoom, setSelectedRoom] = useState('ALL');
  const [questionCount, setQuestionCount] = useState(50);
  const [examTitle, setExamTitle] = useState('RDB SCHOLARSHIP TEST (RDBST)');

  const [selectedKeyClassId, setSelectedKeyClassId] = useState('');
  const [keyTotalQ, setKeyTotalQ] = useState(50);
  const [keyPosMark, setKeyPosMark] = useState(1);
  const [keyNegMark, setKeyNegMark] = useState(0);
  const [keyAnswers, setKeyAnswers] = useState({});
  const [bulkKeyString, setBulkKeyString] = useState('');
  const [savingKey, setSavingKey] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [scannedRegNo, setScannedRegNo] = useState('');
  const [scanQuestionLimit, setScanQuestionLimit] = useState('AUTO');
  const [scanResult, setScanResult] = useState(null);
  const [scanningBusy, setScanningBusy] = useState(false);
  const [debugOverlayUrl, setDebugOverlayUrl] = useState(null);
  const [rotationApplied, setRotationApplied] = useState(0);

  const [bridgeUrl, setBridgeUrl] = useState(DEFAULT_BRIDGE_URL);
  const [bridgeConnected, setBridgeConnected] = useState(false);
  const [checkingBridge, setCheckingBridge] = useState(false);

  const fetchOmrSetup = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/rdbst_admin/rdbst_omr_action.php?action=get_omr_setup&branch_id=${branchId}`,
        { headers: { 'X-Session-Id': String(sessionId) } }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setStudents(json.data || []);
        setClassesMap(json.classes || {});
        setAnswerKeys(json.answer_keys || {});
        if (json.branch_info) setBranchInfo(json.branch_info);
        if (json.session_info) setSessionInfo(json.session_info);

        const classIds = Object.keys(json.classes || {});
        if (classIds.length > 0 && !selectedKeyClassId) {
          setSelectedKeyClassId(classIds[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load OMR setup:', err);
    } finally {
      setLoading(false);
    }
  }, [branchId, sessionId, selectedKeyClassId]);

  useEffect(() => {
    fetchOmrSetup();
  }, [fetchOmrSetup]);

  useEffect(() => {
    if (!selectedKeyClassId) return;
    const existing = answerKeys[selectedKeyClassId];
    if (existing) {
      setKeyTotalQ(existing.total_questions || 100);
      setKeyPosMark(existing.marks_per_correct ?? 1);
      setKeyNegMark(existing.negative_marks ?? 0);
      setKeyAnswers(existing.answers || {});
      const str = Array.from({ length: existing.total_questions || 100 }, (_, i) => existing.answers?.[i + 1] || '-').join('');
      setBulkKeyString(str);
    } else {
      setKeyTotalQ(50);
      setKeyPosMark(1);
      setKeyNegMark(0);
      setKeyAnswers({});
      setBulkKeyString('');
    }
  }, [selectedKeyClassId, answerKeys]);

  const stopCamera = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (activeTab !== 'SCANNER' && cameraActive) {
      stopCamera();
    }
  }, [activeTab, cameraActive, stopCamera]);

  const checkBridgeHealth = useCallback(async (targetUrl = bridgeUrl) => {
    setCheckingBridge(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const healthUrl = targetUrl.replace(/\/scan\/?$/, '/health');
      const res = await fetch(healthUrl, {
        method: 'GET',
        targetAddressSpace: 'loopback',
        signal: controller.signal
      });
      setBridgeConnected(res.ok);
    } catch {
      setBridgeConnected(false);
    } finally {
      clearTimeout(timer);
      setCheckingBridge(false);
    }
  }, [bridgeUrl]);

  useEffect(() => {
    if (activeTab === 'SCANNER') {
      checkBridgeHealth(bridgeUrl);
    }
  }, [activeTab, bridgeUrl, checkBridgeHealth]);

  const roomNames = useMemo(() => {
    const set = new Set();
    students.forEach((s) => {
      if (s.room_no && String(s.room_no).trim() !== '') {
        set.add(String(s.room_no).trim());
      }
    });
    return Array.from(set);
  }, [students]);

  const printableStudents = useMemo(() => {
    return students.filter((s) => {
      if (!s.room_no || String(s.room_no).trim() === '') return false;
      if (selectedRoom === 'ALL') return true;
      return String(s.room_no).trim() === selectedRoom;
    });
  }, [students, selectedRoom]);

  const branchTitle = branchInfo?.branch_name || `RDB Educational Group (Branch #${branchId})`;
  const sessionLabel = activeSession?.session_name || sessionInfo?.session_name || '';

  const handlePrintOmrSheets = (targetList = printableStudents) => {
    if (!targetList || targetList.length === 0) {
      alert('No seated candidates found for the selected room.');
      return;
    }

    const qCount = Math.min(100, Math.max(10, Number(questionCount) || 50));
    const activeCols = qCount <= 50 ? 2 : 4;
    const rowsPerCol = Math.ceil(qCount / activeCols);

    const win = window.open('', '_blank', 'width=950,height=900');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print OMR sheets.');
      return;
    }

    const leftTicksHtml = Array.from({ length: rowsPerCol }, () => `
      <div class="row-tick-slot"><span class="row-tick"></span></div>
    `).join('');

    const sheetsHtml = targetList
      .map((stu) => {
        const regNo = stu.registration_no || '';
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=2&data=${encodeURIComponent(regNo)}`;

        let colsHtml = '';
        for (let col = 0; col < activeCols; col++) {
          const topColTicksHtml = OPTIONS.map(
            () => `<span class="col-tick-slot"><span class="col-tick"></span></span>`
          ).join('');

          let rowsHtml = '';
          for (let r = 0; r < rowsPerCol; r++) {
            const qNum = col * rowsPerCol + r + 1;
            const isUnusedSlot = qNum > qCount;

            const bubblesHtml = OPTIONS.map(
              (opt) => `<span class="bubble ${isUnusedSlot ? 'disabled' : ''}">${opt}</span>`
            ).join('');

            rowsHtml += `
              <div class="q-row ${isUnusedSlot ? 'unused-row' : ''}">
                <span class="q-num">${isUnusedSlot ? '' : String(qNum).padStart(2, '0')}</span>
                <div class="bubbles">${bubblesHtml}</div>
              </div>
            `;
          }

          colsHtml += `
            <div class="omr-col-wrap">
              <div class="col-timing-strip">
                <span class="q-num-spacer"></span>
                <div class="col-ticks">${topColTicksHtml}</div>
              </div>
              <div class="omr-col">${rowsHtml}</div>
            </div>
          `;
        }

        return `
          <div class="omr-page">
            <div class="top-header">
              <div class="header-left">
                <div class="org-name">${branchTitle}</div>
                <div class="exam-sub">${examTitle} (${qCount} Questions) ${sessionLabel ? `• Session ${sessionLabel}` : ''}</div>

                <table class="meta-table">
                  <tr>
                    <td class="lbl">Student Name</td>
                    <td class="val bold upper">${stu.student_name || '—'}</td>
                    <td class="lbl">Roll No</td>
                    <td class="val mono bold">${stu.roll_no || '—'}</td>
                  </tr>
                  <tr>
                    <td class="lbl">Father's Name</td>
                    <td class="val">${stu.father_name || '—'}</td>
                    <td class="lbl">Reg No</td>
                    <td class="val mono bold">${regNo}</td>
                  </tr>
                  <tr>
                    <td class="lbl">Class</td>
                    <td class="val bold">${stu.class_name || '—'}</td>
                    <td class="lbl">Room & Seat</td>
                    <td class="val mono bold highlight">${stu.room_no || '—'}  /  ${stu.seat_no || '—'}</td>
                  </tr>
                </table>
              </div>

              <div class="qr-box">
                <img src="${qrUrl}" alt="QR ${regNo}" />
                <div class="qr-caption">${regNo}</div>
              </div>
            </div>

            <div class="inst-bar">
              <strong>INSTRUCTIONS:</strong> Darken only ONE circle completely using Blue/Black Ball Pen. Keep corner anchors & timing marks clean.
            </div>

            <div class="fiducial-zone">
              <div class="fiducial tl"></div>
              <div class="fiducial tr"></div>
              <div class="fiducial bl"></div>
              <div class="fiducial br"></div>

              <div class="omr-body-layout">
                <div class="row-timing-track">
                  <div class="row-timing-header-spacer"></div>
                  <div class="row-ticks-list">${leftTicksHtml}</div>
                </div>

                <div class="omr-grid" style="grid-template-columns: repeat(${activeCols}, 1fr); gap: ${activeCols === 2 ? '24px' : '9px'};">
                  ${colsHtml}
                </div>
              </div>
            </div>

            <div class="sig-footer">
              <div>Candidate Signature</div>
              <div>Room Invigilator Signature</div>
              <div>Exam Controller</div>
            </div>
          </div>
        `;
      })
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RDBST Pre-Filled OMR Sheets (${qCount}Q - ${selectedRoom})</title>
          <style>
            @page { size: A4 portrait; margin: 8mm; }
            *, *::before, *::after { box-sizing: border-box; }
            body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 0; color: #0f172a; background: #fff; }
            .omr-page { width: 194mm; height: 280mm; border: 2px solid #0f172a; border-radius: 8px; padding: 10px 12px; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; }
            .omr-page:last-child { page-break-after: auto; }
            .top-header { display: flex; justify-content: space-between; gap: 10px; align-items: stretch; }
            .header-left { flex: 1; }
            .org-name { font-size: 15px; font-weight: 900; color: #17264A; text-transform: uppercase; letter-spacing: 0.03em; }
            .exam-sub { font-size: 10.5px; font-weight: 700; color: #475569; margin-bottom: 6px; }
            .meta-table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
            .meta-table td { border: 1px solid #64748b; padding: 4px 7px; }
            .meta-table .lbl { background: #f1f5f9; font-weight: 700; color: #334155; width: 17%; }
            .meta-table .val { width: 33%; }
            .bold { font-weight: 800; }
            .upper { text-transform: uppercase; }
            .mono { font-family: "Courier New", monospace; }
            .highlight { background: #fef3c7; font-size: 11.5px; }
            .qr-box { width: 96px; border: 1.5px solid #0f172a; border-radius: 6px; padding: 4px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fff; flex-shrink: 0; }
            .qr-box img { width: 82px; height: 82px; display: block; }
            .qr-caption { font-family: monospace; font-size: 9px; font-weight: 800; margin-top: 2px; text-align: center; }
            .inst-bar { font-size: 9.5px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 4px 8px; border-radius: 4px; color: #1e293b; }
            .fiducial-zone { position: relative; flex: 1; margin: 6px 0; padding: 18px 20px; }
            .fiducial { position: absolute; width: 16px; height: 16px; background: #000000; }
            .fiducial.tl { top: 2px; left: 2px; }
            .fiducial.tr { top: 2px; right: 2px; }
            .fiducial.bl { bottom: 2px; left: 2px; }
            .fiducial.br { bottom: 2px; right: 2px; }
            .omr-body-layout { display: flex; gap: 8px; height: 100%; }
            .row-timing-track { width: 12px; display: flex; flex-direction: column; flex-shrink: 0; }
            .row-timing-header-spacer { height: 14px; margin-bottom: 3px; }
            .row-ticks-list { flex: 1; padding: 6px 0; display: flex; flex-direction: column; justify-content: space-between; }
            .row-tick-slot { height: 18px; display: flex; align-items: center; justify-content: center; }
            .row-tick { display: block; width: 11px; height: 5px; background: #000000; }
            .omr-grid { flex: 1; display: grid; height: 100%; }
            .omr-col-wrap { display: flex; flex-direction: column; height: 100%; }
            .col-timing-strip { height: 14px; margin-bottom: 3px; padding: 0 ${activeCols === 2 ? '12px' : '5px'}; display: flex; align-items: center; justify-content: space-between; }
            .q-num-spacer { width: ${activeCols === 2 ? '24px' : '18px'}; flex-shrink: 0; }
            .col-ticks { display: flex; gap: 5px; flex: 1; justify-content: space-around; }
            .col-tick-slot { width: ${activeCols === 2 ? '16px' : '14px'}; display: flex; justify-content: center; }
            .col-tick { display: block; width: 5px; height: 11px; background: #000000; }
            .omr-col { flex: 1; border: 1px solid #94a3b8; border-radius: 4px; padding: 6px ${activeCols === 2 ? '12px' : '5px'}; display: flex; flex-direction: column; justify-content: space-between; }
            .q-row { display: flex; align-items: center; justify-content: space-between; height: 18px; }
            .q-row.unused-row { visibility: hidden; }
            .q-num { font-family: monospace; font-size: ${activeCols === 2 ? '11px' : '9.5px'}; font-weight: 800; width: ${activeCols === 2 ? '24px' : '18px'}; color: #0f172a; flex-shrink: 0; }
            .bubbles { display: flex; gap: 5px; flex: 1; justify-content: space-around; }
            .bubble { width: ${activeCols === 2 ? '16px' : '14px'}; height: ${activeCols === 2 ? '16px' : '14px'}; border: 1.4px solid #0f172a; border-radius: 50%; font-size: ${activeCols === 2 ? '9px' : '8px'}; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; color: #334155; }
            .bubble.disabled { opacity: 0; }
            .sig-footer { display: flex; justify-content: space-between; padding-top: 14px; font-size: 10px; font-weight: 700; color: #334155; }
          </style>
        </head>
        <body>
          ${sheetsHtml}
          <script>window.onload = function() { setTimeout(function() { window.print(); }, 450); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleBulkKeyApply = () => {
    const clean = bulkKeyString.toUpperCase().replace(/[^ABCD-]/g, '');
    const updated = { ...keyAnswers };
    for (let i = 0; i < Math.min(clean.length, keyTotalQ); i++) {
      const ch = clean[i];
      if (OPTIONS.includes(ch)) updated[i + 1] = ch;
      else delete updated[i + 1];
    }
    setKeyAnswers(updated);
  };

  const handleSaveAnswerKey = async () => {
    if (!selectedKeyClassId) return;
    setSavingKey(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_omr_action.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Session-Id': String(sessionId) },
        body: JSON.stringify({
          action: 'save_answer_key',
          branch_id: branchId,
          session_id: sessionId,
          class_id: Number(selectedKeyClassId),
          total_questions: Number(keyTotalQ) || 50,
          marks_per_correct: Number(keyPosMark) || 1,
          negative_marks: Number(keyNegMark) || 0,
          answers: keyAnswers
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        await fetchOmrSetup();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Failed to save answer key.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error saving answer key.' });
    } finally {
      setSavingKey(false);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1600 } }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Unable to access camera. You can upload a photo or use RDB Scan Bridge.' });
    }
  };

  const findAllTimingPeaks = (profile, startIdx, endIdx, threshold) => {
    const rawRuns = [];
    let inRun = false;
    let runStart = startIdx;

    for (let i = startIdx; i <= endIdx; i++) {
      if (profile[i] >= threshold && !inRun) {
        inRun = true;
        runStart = i;
      } else if (profile[i] < threshold && inRun) {
        inRun = false;
        rawRuns.push({ center: (runStart + i - 1) / 2, width: i - runStart });
      }
    }
    if (inRun) rawRuns.push({ center: (runStart + endIdx) / 2, width: endIdx - runStart + 1 });
    return rawRuns.filter((r) => r.width >= 2).map((r) => r.center);
  };

  const analyzeOmrCanvas = async (srcCanvas, overrideRegNo = '') => {
    setScanningBusy(true);
    setBannerMsg(null);
    setScanResult(null);

    try {
      const oriented = await autoOrientAndDetectQr(srcCanvas, overrideRegNo);
      const activeCanvas = oriented.canvas;
      const detectedReg = oriented.regNo;
      setRotationApplied(oriented.rotation);

      if (detectedReg && !overrideRegNo.trim()) {
        setScannedRegNo(detectedReg);
      }

      if (!detectedReg) {
        setBannerMsg({
          type: 'error',
          text: 'QR Code could not be auto-detected. Type the Registration No below and re-scan.'
        });
        setScanningBusy(false);
        return;
      }

      const matchedStudent = students.find(
        (s) => String(s.registration_no).trim().toLowerCase() === detectedReg.toLowerCase()
      );
      const classAnswerCfg = matchedStudent ? answerKeys[matchedStudent.class_id] : null;
      const targetQuestionCount =
        scanQuestionLimit !== 'AUTO'
          ? Math.min(100, Math.max(10, Number(scanQuestionLimit) || 50))
          : classAnswerCfg?.total_questions || Number(questionCount) || 50;

      const srcCtx = activeCanvas.getContext('2d', { willReadFrequently: true });
      const sw = activeCanvas.width;
      const sh = activeCanvas.height;
      const srcImg = srcCtx.getImageData(0, 0, sw, sh);
      const sData = srcImg.data;

      const totalSrc = sw * sh;
      const rawGray = new Uint8Array(totalSrc);
      const hist = new Uint32Array(256);
      for (let i = 0, p = 0; i < sData.length; i += 4, p++) {
        const lum = Math.round(0.299 * sData[i] + 0.587 * sData[i + 1] + 0.114 * sData[i + 2]);
        rawGray[p] = lum;
        hist[lum]++;
      }

      let cum = 0, pLow = 20, pHigh = 225;
      for (let v = 0; v < 256; v++) {
        cum += hist[v];
        if (cum <= totalSrc * 0.03) pLow = v;
        if (cum <= totalSrc * 0.85) pHigh = v;
      }
      const span = Math.max(40, pHigh - pLow);

      const srcGray = new Uint8Array(totalSrc);
      for (let p = 0; p < totalSrc; p++) {
        srcGray[p] = Math.max(0, Math.min(255, Math.round(((rawGray[p] - pLow) * 255) / span)));
      }

      const isSrcDark = (x, y) => {
        if (x < 0 || x >= sw || y < 0 || y >= sh) return false;
        return srcGray[y * sw + x] < 115;
      };

      const minSide = Math.max(5, Math.round(sw * 0.01));
      const maxSide = Math.max(32, Math.round(sw * 0.055));

      const findCornerSquare = (x0, x1, y0, y1, cornerType) => {
        const visited = new Uint8Array(totalSrc);
        const blobs = [];
        const ix0 = Math.max(2, Math.floor(x0));
        const ix1 = Math.min(sw - 3, Math.floor(x1));
        const iy0 = Math.max(2, Math.floor(y0));
        const iy1 = Math.min(sh - 3, Math.floor(y1));

        for (let y = iy0; y <= iy1; y += 2) {
          for (let x = ix0; x <= ix1; x += 2) {
            const pIdx = y * sw + x;
            if (visited[pIdx] || !isSrcDark(x, y)) continue;

            let minX = x, maxX = x, minY = y, maxY = y;
            let sumX = 0, sumY = 0, area = 0;
            const queue = [pIdx];
            visited[pIdx] = 1;

            while (queue.length > 0) {
              const cur = queue.pop();
              const cx = cur % sw;
              const cy = (cur - cx) / sw;
              sumX += cx;
              sumY += cy;
              area++;
              if (cx < minX) minX = cx;
              if (cx > maxX) maxX = cx;
              if (cy < minY) minY = cy;
              if (cy > maxY) maxY = cy;
              if (area > maxSide * maxSide * 1.8) break;

              const neighbors = [cur - 1, cur + 1, cur - sw, cur + sw];
              for (let n = 0; n < 4; n++) {
                const nIdx = neighbors[n];
                if (nIdx >= 0 && nIdx < totalSrc && !visited[nIdx]) {
                  const nx = nIdx % sw;
                  const ny = (nIdx - nx) / sw;
                  if (nx >= ix0 - 10 && nx <= ix1 + 10 && ny >= iy0 - 10 && ny <= iy1 + 10 && isSrcDark(nx, ny)) {
                    visited[nIdx] = 1;
                    queue.push(nIdx);
                  }
                }
              }
            }

            const bw = maxX - minX + 1;
            const bh = maxY - minY + 1;
            const aspect = bw / Math.max(1, bh);
            const fillRatio = area / Math.max(1, bw * bh);

            if (bw >= minSide && bw <= maxSide && bh >= minSide && bh <= maxSide && aspect >= 0.7 && aspect <= 1.4 && fillRatio >= 0.72) {
              blobs.push({ x: sumX / area, y: sumY / area });
            }
          }
        }

        if (blobs.length === 0) return null;
        blobs.sort((a, b) => {
          if (cornerType === 'TL') return (a.y * 1.5 + a.x) - (b.y * 1.5 + b.x);
          if (cornerType === 'TR') return (a.y * 1.5 - a.x) - (b.y * 1.5 - b.x);
          if (cornerType === 'BL') return (-a.y * 1.5 + a.x) - (-b.y * 1.5 + b.x);
          return (-a.y * 1.5 - a.x) - (-b.y * 1.5 - b.x);
        });
        return { x: blobs[0].x, y: blobs[0].y };
      };

      // Fiducial-zone search windows aligned to the printed OMR grid (above signature line)
      const rawTl = findCornerSquare(sw * 0.04, sw * 0.24, sh * 0.20, sh * 0.34, 'TL');
      const rawTr = findCornerSquare(sw * 0.76, sw * 0.96, sh * 0.20, sh * 0.34, 'TR');
      const rawBl = findCornerSquare(sw * 0.04, sw * 0.24, sh * 0.68, sh * 0.86, 'BL');
      const rawBr = findCornerSquare(sw * 0.76, sw * 0.96, sh * 0.68, sh * 0.86, 'BR');

      const hasValidQuad =
        rawTl && rawTr && rawBl && rawBr &&
        rawTr.x - rawTl.x > sw * 0.55 &&
        rawBr.x - rawBl.x > sw * 0.55 &&
        rawBl.y - rawTl.y > sh * 0.35 &&
        rawBr.y - rawTr.y > sh * 0.35;

      const tl = hasValidQuad ? rawTl : { x: sw * 0.075, y: sh * 0.235 };
      const tr = hasValidQuad ? rawTr : { x: sw * 0.92, y: sh * 0.235 };
      const bl = hasValidQuad ? rawBl : { x: sw * 0.075, y: sh * 0.785 };
      const br = hasValidQuad ? rawBr : { x: sw * 0.92, y: sh * 0.785 };

      const W = 800;
      const H = 1000;
      const warpCanvas = document.createElement('canvas');
      warpCanvas.width = W;
      warpCanvas.height = H;
      const wCtx = warpCanvas.getContext('2d', { willReadFrequently: true });
      const wImg = wCtx.createImageData(W, H);
      const wData = wImg.data;
      const normGray = new Uint8Array(W * H);

      for (let vy = 0; vy < H; vy++) {
        const v = vy / (H - 1);
        const leftX = tl.x + (bl.x - tl.x) * v;
        const leftY = tl.y + (bl.y - tl.y) * v;
        const rightX = tr.x + (br.x - tr.x) * v;
        const rightY = tr.y + (br.y - tr.y) * v;

        for (let vx = 0; vx < W; vx++) {
          const u = vx / (W - 1);
          const sx = Math.round(leftX + (rightX - leftX) * u);
          const sy = Math.round(leftY + (rightY - leftY) * u);
          const g = sx < 0 || sx >= sw || sy < 0 || sy >= sh ? 255 : srcGray[sy * sw + sx];
          const p = vy * W + vx;
          normGray[p] = g;
          const idx = p * 4;
          wData[idx] = wData[idx + 1] = wData[idx + 2] = g;
          wData[idx + 3] = 255;
        }
      }
      wCtx.putImageData(wImg, 0, 0);

      const colTrackProfile = new Float32Array(W);
      for (let x = 35; x < W - 15; x++) {
        let dark = 0;
        for (let y = 12; y <= 36; y++) {
          if (normGray[y * W + x] < 125) dark++;
        }
        colTrackProfile[x] = dark / 25;
      }

      const rawColPeaks = findAllTimingPeaks(colTrackProfile, 35, W - 15, 0.35);
      const isUniformPeaks = (peaks, expectedLen) => {
        if (peaks.length !== expectedLen) return false;
        const diffs = [];
        for (let i = 1; i < peaks.length; i++) {
          if (i % 4 === 0) continue;
          diffs.push(peaks[i] - peaks[i - 1]);
        }
        const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
        return diffs.every((d) => Math.abs(d - avg) < avg * 0.22);
      };

      let detectedCols = targetQuestionCount <= 50 ? 2 : 4;
      let colXCenters;
      let timingDetectedCols = false;

      if (isUniformPeaks(rawColPeaks, 16)) {
        colXCenters = rawColPeaks;
        detectedCols = 4;
        timingDetectedCols = true;
      } else if (isUniformPeaks(rawColPeaks, 8)) {
        colXCenters = rawColPeaks;
        detectedCols = 2;
        timingDetectedCols = true;
      } else if (detectedCols === 2) {
        colXCenters = [116, 180, 244, 308, 492, 556, 620, 684];
      } else {
        colXCenters = [94, 124, 154, 184, 282, 312, 342, 372, 470, 500, 530, 560, 658, 688, 718, 748];
      }

      const rowTrackProfile = new Float32Array(H);
      for (let y = 30; y < H - 15; y++) {
        let dark = 0;
        for (let x = 12; x <= 36; x++) {
          if (normGray[y * W + x] < 125) dark++;
        }
        rowTrackProfile[y] = dark / 25;
      }

      const expectedRowsPerCol = Math.ceil(targetQuestionCount / detectedCols);
      const rawRowPeaks = findAllTimingPeaks(rowTrackProfile, 35, H - 15, 0.35);
      let rowYCenters;
      let timingDetectedRows = false;

      if (Math.abs(rawRowPeaks.length - expectedRowsPerCol) <= 1 && rawRowPeaks.length >= 10) {
        rowYCenters = rawRowPeaks;
        timingDetectedRows = true;
      } else {
        rowYCenters = Array.from(
          { length: expectedRowsPerCol },
          (_, r) => 56 + (r / Math.max(1, expectedRowsPerCol - 1)) * (H - 84)
        );
      }

      const rowsPerCol = rowYCenters.length;
      const getGrayW = (x, y) =>
        normGray[Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))];

      const measureBubble = (cx, cy, r) => {
        let darkSum = 0, darkPixels = 0, total = 0;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r) {
              const g = getGrayW(cx + dx, cy + dy);
              darkSum += 255 - g;
              if (g < 135) darkPixels++;
              total++;
            }
          }
        }
        return { darkness: darkSum / Math.max(1, total), fillRatio: darkPixels / Math.max(1, total) };
      };

      const coreRadius = detectedCols === 2 ? 6 : 5;
      const responses = {};
      const detectedPts = {};
      const maxReadableQ = Math.min(targetQuestionCount, detectedCols * rowsPerCol);

      for (let q = 1; q <= maxReadableQ; q++) {
        const zeroIdx = q - 1;
        const colIdx = Math.floor(zeroIdx / rowsPerCol);
        const rowIdx = zeroIdx % rowsPerCol;
        if (colIdx >= detectedCols || rowIdx >= rowsPerCol) break;

        const cy = rowYCenters[rowIdx];
        const scored = OPTIONS.map((opt, optIdx) => {
          const cx = colXCenters[colIdx * 4 + optIdx];
          let best = { darkness: -1, fillRatio: 0, pt: { x: cx, y: cy } };
          for (let sy = -2; sy <= 2; sy++) {
            for (let sx = -2; sx <= 2; sx++) {
              const m = measureBubble(cx + sx, cy + sy, coreRadius);
              if (m.darkness > best.darkness) {
                best = { ...m, pt: { x: cx + sx, y: cy + sy } };
              }
            }
          }
          return { opt, ...best };
        });

        const sorted = [...scored].sort((a, b) => b.darkness - a.darkness);
        const top = sorted[0];
        const second = sorted[1];
        const medianDark = (sorted[1].darkness + sorted[2].darkness) / 2;

        const markedOptions = scored.filter((s) => s.fillRatio >= 0.42 && s.darkness - medianDark >= 32);
        if (markedOptions.length > 1 && top.darkness - second.darkness < 24) {
          responses[String(q)] = 'MULTI';
        } else if (top.fillRatio >= 0.40 && top.darkness - medianDark >= 28 && top.darkness - second.darkness >= 16) {
          responses[String(q)] = top.opt;
          detectedPts[q] = top.pt;
        } else {
          responses[String(q)] = '';
        }
      }

      const res = await fetch(`${API_BASE_URL}/rdbst_admin/rdbst_omr_action.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Session-Id': String(sessionId) },
        body: JSON.stringify({
          action: 'grade_omr_scan',
          branch_id: branchId,
          session_id: sessionId,
          registration_no: detectedReg,
          responses
        })
      });
      const json = await res.json();

      wCtx.fillStyle = timingDetectedRows ? '#10b981' : '#f59e0b';
      rowYCenters.forEach((ry) => wCtx.fillRect(16, ry - 2, 14, 4));
      wCtx.fillStyle = timingDetectedCols ? '#10b981' : '#f59e0b';
      colXCenters.forEach((cx) => wCtx.fillRect(cx - 2, 16, 4, 14));

      const stuClassId = json.result?.student?.class_id;
      const classKey = stuClassId ? answerKeys[stuClassId]?.answers || {} : {};
      for (let q = 1; q <= maxReadableQ; q++) {
        const pt = detectedPts[q];
        if (!pt) continue;
        const picked = responses[String(q)];
        const correctAns = classKey[String(q)];
        wCtx.strokeStyle = correctAns && picked === correctAns ? '#16a34a' : '#2563eb';
        wCtx.lineWidth = 2.5;
        wCtx.beginPath();
        wCtx.arc(pt.x, pt.y, coreRadius + 3, 0, Math.PI * 2);
        wCtx.stroke();
      }

      setDebugOverlayUrl(warpCanvas.toDataURL('image/jpeg', 0.92));

      if (json.status === 'success') {
        setBannerMsg({ type: 'success', text: json.message });
        setScanResult(json.result);
        await fetchOmrSetup();
      } else {
        setBannerMsg({ type: 'error', text: json.message || 'Grading failed.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Failed to process OMR image.' });
    } finally {
      setScanningBusy(false);
    }
  };

  const handleScanFromBridge = async () => {
    if (!canvasRef.current) return;
    setScanningBusy(true);
    setBannerMsg(null);
    try {
      const res = await fetch(bridgeUrl, {
        method: 'POST',
        targetAddressSpace: 'loopback'
      });
      if (!res.ok) throw new Error('Bridge scan failed');
      setBridgeConnected(true);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = async () => {
        const canvas = canvasRef.current;
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, img.width, img.height);
        URL.revokeObjectURL(url);
        await analyzeOmrCanvas(canvas, scannedRegNo);
      };
      img.src = url;
    } catch {
      setBridgeConnected(false);
      setBannerMsg({
        type: 'error',
        text: 'Could not reach RDB Scan Bridge. Verify it is running and Local Network Access is allowed in Chrome.'
      });
      setScanningBusy(false);
    }
  };

  const handleCaptureFromCamera = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 1600;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    await analyzeOmrCanvas(canvas, scannedRegNo);
  };

  const handleUploadOmrPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !canvasRef.current) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      const canvas = canvasRef.current;
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, img.width, img.height);
      URL.revokeObjectURL(url);
      await analyzeOmrCanvas(canvas, scannedRegNo);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    img.src = url;
  };

  return (
    <div className="relative min-h-screen space-y-4 p-3 text-slate-800 font-sans text-xs max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-xs">
            <QrCode size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">RDBST Pre-Filled OMR Print & Auto-Checker</h2>
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Building2 size={10} />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Auto-rotates (0/90/270/180°), reads QR via BarcodeDetector + jsQR, and grades via RDB Scan Bridge, Camera, or Upload
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button type="button" onClick={() => setActiveTab('PRINT')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${activeTab === 'PRINT' ? 'bg-[#17264A] text-[#f2a900]' : 'text-slate-600 hover:bg-white'}`}>
            <Printer size={13} /><span>1. Print Room OMRs</span>
          </button>
          <button type="button" onClick={() => setActiveTab('KEYS')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${activeTab === 'KEYS' ? 'bg-[#17264A] text-[#f2a900]' : 'text-slate-600 hover:bg-white'}`}>
            <KeyRound size={13} /><span>2. Answer Keys</span>
          </button>
          <button type="button" onClick={() => setActiveTab('SCANNER')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${activeTab === 'SCANNER' ? 'bg-[#17264A] text-[#f2a900]' : 'text-slate-600 hover:bg-white'}`}>
            <ScanLine size={13} /><span>3. Scan & Auto-Check</span>
          </button>
          <button type="button" onClick={fetchOmrSetup} disabled={loading} className="p-1.5 rounded-lg text-slate-600 hover:bg-white transition cursor-pointer" title="Refresh">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${bannerMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
          <div className="flex items-center gap-2">
            {bannerMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{bannerMsg.text}</span>
          </div>
          <button type="button" onClick={() => setBannerMsg(null)} className="opacity-70 hover:opacity-100"><X size={14} /></button>
        </div>
      )}

      {activeTab === 'PRINT' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-bold uppercase text-slate-500">Select Room:</span>
              <button type="button" onClick={() => setSelectedRoom('ALL')} className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${selectedRoom === 'ALL' ? 'bg-[#17264A] text-[#f2a900]' : 'bg-slate-100 text-slate-600'}`}>
                All Seated Rooms ({students.filter((s) => s.room_no).length})
              </button>
              {roomNames.map((rName) => {
                const cnt = students.filter((s) => String(s.room_no).trim() === rName).length;
                return (
                  <button key={rName} type="button" onClick={() => setSelectedRoom(rName)} className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${selectedRoom === rName ? 'bg-[#17264A] text-[#f2a900]' : 'bg-slate-100 text-slate-600'}`}>
                    {rName} ({cnt})
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="text" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-slate-50 w-52 outline-none" />
              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                <span className="text-[10.5px] font-bold text-slate-500">Questions:</span>
                <input type="number" min="10" max="100" value={questionCount} onChange={(e) => setQuestionCount(e.target.value)} className="w-14 border border-slate-300 rounded-lg px-2 py-0.5 text-xs font-mono font-extrabold text-center bg-white" />
                {[40, 50, 100].map((preset) => (
                  <button key={preset} type="button" onClick={() => setQuestionCount(preset)} className={`px-2 py-0.5 rounded-md font-mono font-bold text-[10.5px] cursor-pointer ${Number(questionCount) === preset ? 'bg-[#17264A] text-[#f2a900]' : 'bg-white border border-slate-200 text-slate-600'}`}>
                    {preset}
                  </button>
                ))}
              </div>
              <button type="button" disabled={printableStudents.length === 0} onClick={() => handlePrintOmrSheets(printableStudents)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#17264A] text-[#f2a900] font-bold cursor-pointer disabled:opacity-40">
                <Printer size={14} /><span>Print {printableStudents.length} OMR Sheet(s)</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
            {printableStudents.length === 0 ? (
              <div className="py-16 text-center text-slate-400"><DoorOpen size={32} className="mx-auto mb-2 opacity-40" /><p>No seated candidates found.</p></div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold text-slate-600 uppercase">
                    <th className="py-3 px-3.5">#</th><th className="py-3 px-3.5">Room & Seat</th><th className="py-3 px-3.5">Roll No</th><th className="py-3 px-3.5">QR Reg No</th><th className="py-3 px-3.5">Student Name</th><th className="py-3 px-3.5">Class</th><th className="py-3 px-3.5">OMR Score</th><th className="py-3 px-3.5 text-center">Single OMR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {printableStudents.map((stu, idx) => (
                    <tr key={stu.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3.5 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-3.5 font-mono font-bold">{stu.room_no} • {stu.seat_no}</td>
                      <td className="py-2.5 px-3.5 font-mono font-bold">{stu.roll_no || '—'}</td>
                      <td className="py-2.5 px-3.5 font-mono font-semibold">{stu.registration_no}</td>
                      <td className="py-2.5 px-3.5 font-bold">{stu.student_name}</td>
                      <td className="py-2.5 px-3.5">{stu.class_name}</td>
                      <td className="py-2.5 px-3.5 font-mono">{stu.obtained_marks !== null && stu.obtained_marks !== undefined ? `${stu.obtained_marks} / ${stu.max_marks}` : 'Not Scanned'}</td>
                      <td className="py-2.5 px-3.5 text-center"><button type="button" onClick={() => handlePrintOmrSheets([stu])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-[11px] cursor-pointer"><Printer size={12} /> Print</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {activeTab === 'KEYS' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">Select Class</label>
                <select value={selectedKeyClassId} onChange={(e) => setSelectedKeyClassId(e.target.value)} className="border border-slate-200 rounded-xl px-3 py-1.5 font-bold bg-slate-50">
                  {Object.entries(classesMap).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </div>
              <div><label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">Total Questions</label><input type="number" min="10" max="100" value={keyTotalQ} onChange={(e) => setKeyTotalQ(Number(e.target.value))} className="w-24 border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold bg-slate-50" /></div>
              <div><label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">+ Marks</label><input type="number" step="0.25" value={keyPosMark} onChange={(e) => setKeyPosMark(e.target.value)} className="w-24 border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold bg-slate-50" /></div>
              <div><label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">- Negative</label><input type="number" step="0.25" value={keyNegMark} onChange={(e) => setKeyNegMark(e.target.value)} className="w-24 border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold bg-slate-50" /></div>
            </div>
            <button type="button" disabled={savingKey || !selectedKeyClassId} onClick={handleSaveAnswerKey} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#17264A] text-[#f2a900] font-bold cursor-pointer disabled:opacity-40">
              {savingKey ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}<span>Save Class Answer Key</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input type="text" value={bulkKeyString} onChange={(e) => setBulkKeyString(e.target.value)} placeholder={`Paste up to ${keyTotalQ} letters (A, B, C, D)...`} className="flex-1 min-w-[240px] border border-slate-200 rounded-lg px-3 py-1.5 font-mono uppercase bg-white" />
            <button type="button" onClick={handleBulkKeyApply} className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold text-[11px] cursor-pointer">Apply String to Grid</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((col) => {
              const startQ = col * 25 + 1;
              if (startQ > keyTotalQ) return null;
              return (
                <div key={col} className="border border-slate-200 rounded-xl p-2.5 space-y-1.5 bg-slate-50/40">
                  {Array.from({ length: 25 }, (_, r) => {
                    const qNum = col * 25 + r + 1;
                    if (qNum > keyTotalQ) return null;
                    const currentVal = keyAnswers[qNum] || '';
                    return (
                      <div key={qNum} className="flex items-center justify-between py-0.5 border-b border-slate-100 last:border-0">
                        <span className="font-mono font-bold text-slate-600 w-8">Q{String(qNum).padStart(2, '0')}</span>
                        <div className="flex items-center gap-1.5">
                          {OPTIONS.map((opt) => (
                            <button key={opt} type="button" onClick={() => setKeyAnswers((prev) => ({ ...prev, [qNum]: prev[qNum] === opt ? '' : opt }))} className={`h-6 w-6 rounded-full font-bold text-[11px] border cursor-pointer ${currentVal === opt ? 'bg-[#17264A] text-[#f2a900] border-[#17264A]' : 'bg-white text-slate-600 border-slate-300'}`}>
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'SCANNER' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900">Optical OMR Sheet Scanner</h3>
                <p className="text-[10.5px] text-slate-500">
                  Bridge: <span className={bridgeConnected ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>{bridgeConnected ? 'Connected' : 'Checking / Offline'}</span>
                  {rotationApplied > 0 && ` • Auto-Rotated ${rotationApplied}°`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select value={scanQuestionLimit} onChange={(e) => setScanQuestionLimit(e.target.value)} className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold bg-slate-50">
                  <option value="AUTO">Auto (From Class Key)</option>
                  <option value="40">40 Questions</option>
                  <option value="50">50 Questions</option>
                  <option value="100">100 Questions</option>
                </select>
                <button type="button" onClick={handleScanFromBridge} disabled={scanningBusy} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-40">
                  <PlugZap size={13} /><span>Scan with RDB Scan</span>
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={handleUploadOmrPhoto} className="hidden" />
                <button type="button" onClick={() => fileInputRef.current?.click()} disabled={scanningBusy} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-bold cursor-pointer">
                  <Upload size={13} /><span>Upload OMR Photo</span>
                </button>
                {!cameraActive ? (
                  <button type="button" onClick={startCamera} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17264A] text-[#f2a900] font-bold cursor-pointer">
                    <Camera size={13} /><span>Open Live Camera</span>
                  </button>
                ) : (
                  <button type="button" onClick={handleCaptureFromCamera} disabled={scanningBusy} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#17264A] text-[#f2a900] font-bold cursor-pointer">
                    <ScanLine size={13} /><span>Capture & Grade</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
              <span className="text-[10.5px] font-bold text-slate-500">Bridge URL:</span>
              <input type="text" value={bridgeUrl} onChange={(e) => setBridgeUrl(e.target.value)} className="flex-1 min-w-[200px] bg-white border border-slate-200 rounded-lg px-2.5 py-1 font-mono text-xs" />
              <button type="button" onClick={() => checkBridgeHealth(bridgeUrl)} disabled={checkingBridge} className="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold text-[11px] cursor-pointer">
                {checkingBridge ? 'Checking...' : 'Check'}
              </button>
            </div>

            <div className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <QrCode size={15} className="text-[#17264A] shrink-0" />
              <input type="text" value={scannedRegNo} onChange={(e) => setScannedRegNo(e.target.value)} placeholder="Auto-filled from QR code (or type Registration No manually)" className="w-full bg-transparent font-mono font-bold text-xs outline-none" />
              {scannedRegNo && <button type="button" onClick={() => setScannedRegNo('')} className="text-slate-400 hover:text-slate-600"><X size={13} /></button>}
            </div>

            {cameraActive && (
              <div className="relative rounded-xl overflow-hidden bg-black border border-slate-300">
                <video ref={videoRef} className="w-full max-h-[480px] object-contain mx-auto" playsInline muted />
              </div>
            )}

            {debugOverlayUrl && (
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-bold uppercase text-slate-400 block">Warped Grayscale & Timing-Marker Verification:</span>
                <img src={debugOverlayUrl} alt="Scanned OMR Overlay" className="w-full max-h-[540px] object-contain rounded-xl border border-slate-200 bg-white" />
              </div>
            )}

            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4">
            <h3 className="text-xs font-bold text-slate-900 border-b border-slate-100 pb-2.5">Auto-Graded Result & Database Sync</h3>
            {scanningBusy ? (
              <div className="py-16 text-center text-slate-400"><Loader2 size={28} className="mx-auto animate-spin mb-2 text-[#17264A]" /><p>Reading QR, rotating sheet, and checking bubbles...</p></div>
            ) : !scanResult ? (
              <div className="py-16 text-center text-slate-400 space-y-2"><ScanLine size={36} className="mx-auto opacity-30" /><p>Scan with RDB Scan Bridge, camera, or upload to grade and save to `scholarship_marks`.</p></div>
            ) : (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Candidate Identified</div>
                  <div className="text-base font-extrabold text-slate-900">{scanResult.student?.student_name}</div>
                  <div className="text-xs text-slate-600">F: <strong>{scanResult.student?.father_name || '—'}</strong> • Class: <strong>{scanResult.student?.class_name}</strong></div>
                  <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800">Reg: {scanResult.student?.registration_no}</span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800">Roll: {scanResult.student?.roll_no || '—'}</span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900">{scanResult.student?.room_no} / {scanResult.student?.seat_no}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><span className="text-[10px] font-bold uppercase text-emerald-700 block">Final Score</span><span className="text-xl font-black font-mono text-emerald-800">{scanResult.obtained_marks} / {scanResult.max_marks}</span></div>
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200"><span className="text-[10px] font-bold uppercase text-blue-700 block">Percentage</span><span className="text-xl font-black font-mono text-blue-800">{scanResult.percentage}%</span></div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-white"><div className="text-[10px] font-bold text-emerald-600 uppercase">Correct</div><div className="text-base font-extrabold font-mono text-slate-900">{scanResult.correct}</div></div>
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-white"><div className="text-[10px] font-bold text-rose-600 uppercase">Wrong</div><div className="text-base font-extrabold font-mono text-slate-900">{scanResult.wrong}</div></div>
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-white"><div className="text-[10px] font-bold text-slate-500 uppercase">Blank</div><div className="text-base font-extrabold font-mono text-slate-900">{scanResult.unattempted}</div></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}