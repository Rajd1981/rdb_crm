import React, { useState, useEffect } from "react";
import {
  Printer,
  RotateCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  CheckSquare,
  Square,
  Sparkles,
  Layers,
  History,
  RefreshCw,
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

/* ------------------------------------------------------------------ */
/*  ID CARD DESIGN  (58.2mm x 88.7mm, portrait)                        */
/*  Navy + gold. Curved navy hero, gold-ringed photo, QR + session     */
/*  flanking the photo, clean detail rows, signature, address footer.  */
/* ------------------------------------------------------------------ */

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Inline SVG avatar with initials (no external placeholder request)
const initialsAvatar = (name) => {
  const initials = String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#e2e8f0"/><text x="50%" y="54%" font-family="Arial" font-size="80" font-weight="700" fill="#64748b" text-anchor="middle" dominant-baseline="middle">${esc(initials)}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

// Exact card size from the original style: 219.96850394px x 335.24409449px (= 58.2mm x 88.7mm)
const CARD_W = "219.96850394px";
const CARD_H = "335.24409449px";

const CARD_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');

  @page { size: 58.2mm 88.7mm; margin: 0; }

  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  :root {
    --navy: #0f2747;
    --navy-2: #1b3d6d;
    --gold: #f2a900;
    --gold-soft: #ffd66b;
    --ink: #0f172a;
    --muted: #64748b;
  }

  body {
    margin: 0;
    padding: 0;
    background: #e2e8f0;
    font-family: 'Poppins', Arial, sans-serif;
    color: var(--ink);
  }

  .card_box {
    position: relative;
    width: ${CARD_W};
    height: ${CARD_H};
    overflow: hidden;
    background: #ffffff;
    border-radius: 10px;
    float: left;
    margin: 4px;
    page-break-inside: avoid;
    page-break-after: always;
    box-shadow: 0 1px 6px rgba(15, 39, 71, 0.25);
  }

  .card_box::before {
    content: "";
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(15,39,71,0.07) 0.5px, transparent 0.6px);
    background-size: 2.2mm 2.2mm;
    z-index: 0;
  }

  /* ---------- Header: white space on top, banner underneath ---------- */
  .logo_div {
    position: absolute;
    top: 0; left: 0;
    width: 100%;
    height: 19.3mm;
    background: #fff;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: hidden;
    z-index: 5;
  }
  .logo_div img { width: 100%; height: 9.2mm; object-fit: fill; display: block; }
  .logo_fallback {
    height: 9.2mm;
    display: flex; align-items: center; justify-content: center;
    font-weight: 800;
    font-size: 8pt;
    color: var(--navy);
    text-align: center;
    line-height: 1.15;
    padding: 0 3mm;
  }

  /* ---------- Curved navy hero ---------- */
  .hero {
    position: absolute;
    top: 19.3mm; left: 0;
    width: 100%;
    height: 19mm;
    background:
      radial-gradient(circle at 85% -10%, rgba(255,214,107,0.28) 0, transparent 45%),
      linear-gradient(160deg, var(--navy-2) 0%, var(--navy) 70%);
    border-bottom: 1.1mm solid var(--gold);
    border-radius: 0 0 50% 50% / 0 0 5mm 5mm;
    z-index: 2;
  }

  .qr_div {
    position: absolute;
    top: 21mm; left: 2.5mm;
    width: 12mm; height: 12mm;
    background: #fff;
    border-radius: 1.6mm;
    padding: 0.9mm;
    z-index: 4;
    box-shadow: 0 0.5mm 1.5mm rgba(0,0,0,0.3);
  }
  .qr_div img { width: 100%; height: 100%; display: block; }

  .session_wrap {
    position: absolute;
    top: 26mm;
    right: 2mm;
    width: 15mm;
    text-align: center;
    color: #fff;
    z-index: 4;
    line-height: 1.2;
  }
  .session_title { font-size: 5pt; color: var(--gold-soft); font-weight: 500; letter-spacing: 0.2px; }
  .session_value { font-size: 7.5pt; font-weight: 700; margin-top: 0.6mm; }
  .session_rule { width: 6mm; height: 0.35mm; background: var(--gold); margin: 1mm auto 0; border-radius: 1mm; }

  .stu_img_div {
    position: absolute;
    top: 24mm;
    left: 50%;
    transform: translateX(-50%);
    width: 20mm; height: 20mm;
    border-radius: 50%;
    border: 1.1mm solid var(--gold);
    box-shadow: 0 0 0 0.9mm #fff, 0 1mm 2.5mm rgba(0,0,0,0.3);
    background: #e2e8f0;
    overflow: hidden;
    z-index: 6;
  }
  .stu_img_div img { width: 100%; height: 100%; object-fit: cover; display: block; }

  .stu_nme_div {
    position: absolute;
    top: 45.6mm; left: 2mm;
    width: calc(100% - 4mm);
    text-align: center;
    color: var(--navy);
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    line-height: 1.15;
    z-index: 3;
  }
  .class_chip {
    position: absolute;
    top: 50.4mm;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    background: var(--gold);
    color: var(--navy);
    font-size: 6.2pt;
    font-weight: 700;
    padding: 0.5mm 3.2mm;
    border-radius: 5mm;
    z-index: 3;
  }

  .table {
    position: absolute;
    top: 55.2mm;
    left: 3mm;
    width: calc(100% - 6mm);
    border-collapse: collapse;
    font-size: 6.1pt;
    line-height: 1.25;
    z-index: 3;
  }
  .table td { padding: 0.55mm 0; vertical-align: top; border-bottom: 0.2mm dashed rgba(15,39,71,0.18); }
  .table tr:last-child td { border-bottom: none; }
  .h_width { width: 14.5mm; color: var(--muted); font-weight: 500; }
  .v { font-weight: 600; color: var(--ink); }
  .up { text-transform: uppercase; }

  .princ_sign {
    position: absolute;
    bottom: 11mm; right: 3.5mm;
    width: 18mm; height: 5mm;
    display: flex; align-items: flex-end; justify-content: center;
    z-index: 3;
  }
  .princ_sign img { max-height: 100%; max-width: 100%; object-fit: contain; }
  .text_sign {
    position: absolute;
    bottom: 8.4mm; right: 3.5mm;
    width: 18mm;
    text-align: center;
    font-size: 5pt;
    font-weight: 600;
    color: var(--navy);
    border-top: 0.25mm solid var(--navy);
    padding-top: 0.4mm;
    z-index: 3;
  }

  .s_address {
    position: absolute;
    left: 0; bottom: 0;
    width: 100%;
    height: 6.6mm;
    background: linear-gradient(90deg, var(--navy) 0%, var(--navy-2) 100%);
    border-top: 0.7mm solid var(--gold);
    color: #fff;
    font-size: 4.6pt;
    line-height: 1.3;
    text-align: center;
    padding: 0.6mm 2mm 0;
    overflow: hidden;
    z-index: 4;
  }

  @media print {
    body { background: transparent; }
    .card_box { margin: 0; box-shadow: none; border-radius: 0; }
  }
`;

const buildCardHtml = ({ stu, cfg, sessionName }) => {
  const headerImgUrl = cfg.school_header_id_card ? `${API_BASE_URL}/${cfg.school_header_id_card}` : "";
  const princSignUrl = cfg.principal_sign ? `${API_BASE_URL}/${cfg.principal_sign}` : "";

  const photoUrl = stu.student_photo ? `${API_BASE_URL}/${stu.student_photo}` : initialsAvatar(stu.student_name);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=0&data=${encodeURIComponent(
    `${stu.uid ?? ""}`
  )}`;

  const name = String(stu.student_name || "");
  const nameSize = name.length > 26 ? 6.4 : name.length > 20 ? 7.2 : 8.4;
  const classText = `${stu.class_name || ""}${stu.section_name ? ` - ${stu.section_name}` : ""}`;

  return `
    <div class="card_box">
      <div class="logo_div">
        ${
          headerImgUrl
            ? `<img src="${esc(headerImgUrl)}" alt="School" />`
            : `<div class="logo_fallback">${esc(cfg.branch_details || "RDB ACADEMY")}</div>`
        }
      </div>

      <div class="hero"></div>

      <div class="qr_div"><img src="${esc(qrUrl)}" alt="QR" /></div>

      <div class="session_wrap">
        <div class="session_title">Academic Year</div>
        <div class="session_value">${esc(sessionName)}</div>
        <div class="session_rule"></div>
      </div>

      <div class="stu_img_div"><img src="${esc(photoUrl)}" alt="${esc(name)}" /></div>

      <div class="stu_nme_div" style="font-size:${nameSize}pt">${esc(name)}</div>
      <div class="class_chip">${esc(classText)}</div>

      <table class="table" cellspacing="0" cellpadding="0">
        <tr><td class="h_width">Reg. No</td><td class="v">${esc(stu.reg_no || stu.uid || "—")}</td></tr>
        <tr><td class="h_width">Father</td><td class="v up">${esc(stu.father_name || "—")}</td></tr>
        <tr><td class="h_width">Mobile</td><td class="v">${esc(stu.primary_contact || "—")}</td></tr>
        <tr><td class="h_width">Address</td><td class="v up">${esc(stu.address || "—")}</td></tr>
      </table>

      <div class="princ_sign">${princSignUrl ? `<img src="${esc(princSignUrl)}" />` : ""}</div>
      <div class="text_sign">Principal</div>

      <div class="s_address"><b>${esc(cfg.branch_details || "")}</b></div>
    </div>
  `;
};

export default function StudentIdCard({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";
  const sessionName = activeSession?.session_name || "2026-27";

  const [activeTab, setActiveTab] = useState("pending"); // 'pending' | 'generated'
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [branchConfig, setBranchConfig] = useState({});

  const [students, setStudents] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [search, setSearch] = useState("");

  // Load Metadata
  useEffect(() => {
    const loadMeta = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/student_id_card.php?action=metadata&branch_id=${branchId}&session_id=${sessionId}`,
          { headers: { "X-Session-Id": sessionId } }
        );
        const data = await res.json();
        if (data.status === "success") {
          setClasses(data.classes || []);
          setSections(data.sections || []);
          setBranchConfig(data.branch_config || {});
          if (data.classes.length > 0) {
            setSelectedClass(data.classes[0].id);
          }
        }
      } catch {
        setFeedback({ type: "error", message: "Failed to load class metadata." });
      }
    };
    loadMeta();
  }, [branchId, sessionId]);

  // Load Students
  const loadStudents = async () => {
    if (!selectedClass) return;
    try {
      setLoading(true);
      setSelectedIds([]);
      setFeedback({ type: "", message: "" });
      const res = await fetch(
        `${API_BASE_URL}/student_id_card.php?action=list&branch_id=${branchId}&session_id=${sessionId}&class_id=${selectedClass}&section_id=${selectedSection}&tab=${activeTab}`,
        { headers: { "X-Session-Id": sessionId } }
      );
      const data = await res.json();
      if (data.status === "success") {
        setStudents(data.data || []);
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load student list." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error loading students." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [selectedClass, selectedSection, activeTab]);

  const handleToggleSelect = (recordId) => {
    setSelectedIds((prev) =>
      prev.includes(recordId) ? prev.filter((id) => id !== recordId) : [...prev, recordId]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === displayedStudents.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(displayedStudents.map((s) => s.record_id));
    }
  };

  // Reissue ID Card handler
  const handleReissue = async (recordId, studentName) => {
    if (!window.confirm(`Request a Re-Issue ID card for ${studentName}? This student will be moved to the Pending Print queue.`)) {
      return;
    }
    try {
      setProcessing(true);
      const res = await fetch(`${API_BASE_URL}/student_id_card.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "reissue_card",
          record_id: recordId,
          branch_id: branchId,
          session_id: sessionId,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadStudents();
      } else {
        setFeedback({ type: "error", message: data.message || "Re-issue request failed." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error requesting re-issue." });
    } finally {
      setProcessing(false);
    }
  };

  // Generate and print ID cards
  const handleGenerateAndPrint = async () => {
    const targetStudents =
      selectedIds.length > 0
        ? students.filter((s) => selectedIds.includes(s.record_id))
        : displayedStudents;

    if (targetStudents.length === 0) {
      setFeedback({ type: "error", message: "No students available to print ID cards." });
      return;
    }

    const cardsHtml = targetStudents
      .map((stu) => buildCardHtml({ stu, cfg: branchConfig, sessionName }))
      .join("");

    const printWindow = window.open("", "", "width=900,height=700");
    if (!printWindow) {
      setFeedback({ type: "error", message: "Pop-up blocked. Allow pop-ups to print ID cards." });
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Student ID Cards</title>
          <style>${CARD_CSS}</style>
        </head>
        <body>
          ${cardsHtml}
          <script>
            window.onload = function () {
              var go = function () { window.print(); window.close(); };
              if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(function () { setTimeout(go, 300); });
              } else {
                setTimeout(go, 500);
              }
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();

    // Mark these students as generated
    const targetRecordIds = targetStudents.map((s) => s.record_id);
    try {
      setProcessing(true);
      const res = await fetch(`${API_BASE_URL}/student_id_card.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": sessionId,
        },
        body: JSON.stringify({
          action: "mark_batch_generated",
          record_ids: targetRecordIds,
          branch_id: branchId,
          session_id: sessionId,
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadStudents();
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to update ID card generation state." });
    } finally {
      setProcessing(false);
    }
  };

  const filteredSections = sections.filter(
    (sec) => !selectedClass || sec.class_id == selectedClass
  );

  const displayedStudents = students.filter(
    (s) =>
      s.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      s.reg_no?.toLowerCase().includes(search.toLowerCase()) ||
      s.uid?.toLowerCase().includes(search.toLowerCase()) ||
      s.roll_no?.toString().includes(search)
  );

  return (
    <div className="flex h-full flex-col space-y-3 p-1 text-slate-800">
      {/* Feedback Banner */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.type === "error" ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("pending")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "pending"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Layers size={13} />
              <span>Pending Print</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("generated")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "generated"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <History size={13} />
              <span>Generated Cards</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 ml-1">
            <span className="text-xs font-semibold text-slate-600">Class:</span>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedSection("");
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#151b28]"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Section:</span>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#151b28]"
            >
              <option value="">All Sections</option>
              {filteredSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.section_name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative ml-2 w-48">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or roll..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-7 pr-2.5 py-1 text-xs outline-none focus:border-[#151b28]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === "pending" ? (
            <button
              type="button"
              onClick={handleGenerateAndPrint}
              disabled={processing || displayedStudents.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 shadow-sm cursor-pointer transition-colors"
            >
              {processing ? <Loader2 size={13} className="animate-spin" /> : <Printer size={13} />}
              <span>
                {selectedIds.length > 0
                  ? `Print Selected (${selectedIds.length})`
                  : `Generate & Print All (${displayedStudents.length})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerateAndPrint}
              disabled={processing || displayedStudents.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 shadow-sm cursor-pointer transition-colors"
            >
              <Printer size={13} />
              <span>Print Archive Copy</span>
            </button>
          )}

          <button
            type="button"
            onClick={loadStudents}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Reload table"
          >
            <RotateCw size={13} />
          </button>
        </div>
      </div>

      {/* Students Data Grid */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/90 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3 w-10 text-center">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {selectedIds.length > 0 && selectedIds.length === displayedStudents.length ? (
                      <CheckSquare size={14} className="text-[#151b28]" />
                    ) : (
                      <Square size={14} />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 w-20">Roll No</th>
                <th className="py-2.5 px-3 w-16">Photo</th>
                <th className="py-2.5 px-4">Student Name</th>
                <th className="py-2.5 px-4">Father Name</th>
                <th className="py-2.5 px-3">Class & Section</th>
                <th className="py-2.5 px-3">Mobile No</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#f2a900]" />
                    <span>Loading student records...</span>
                  </td>
                </tr>
              ) : displayedStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    {activeTab === "pending"
                      ? "No pending student ID cards for this class. All cards are up to date!"
                      : "No generated ID card history found for this class."}
                  </td>
                </tr>
              ) : (
                displayedStudents.map((row) => {
                  const isSelected = selectedIds.includes(row.record_id);
                  const isReissue = Number(row.id_card_reissued) === 1;

                  return (
                    <tr
                      key={row.record_id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        isSelected ? "bg-indigo-50/40" : ""
                      }`}
                    >
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(row.record_id)}
                          className="rounded border-slate-300 text-[#151b28] focus:ring-0 cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">
                        {row.roll_no ? `#${row.roll_no}` : "—"}
                      </td>
                      <td className="py-2 px-3">
                        <div className="h-8 w-8 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                          {row.student_photo ? (
                            <img
                              src={`${API_BASE_URL}/${row.student_photo}`}
                              alt={row.student_name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-[9px] text-slate-400 font-bold">N/A</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-4 font-bold text-slate-900">
                        <div>{row.student_name}</div>
                        <div className="text-[10px] text-slate-400 font-normal">Reg: {row.reg_no}</div>
                      </td>
                      <td className="py-2 px-4 text-slate-600">{row.father_name}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {row.class_name} {row.section_name ? `(${row.section_name})` : ""}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600">{row.primary_contact || "—"}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {isReissue ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 border border-amber-200">
                            <Sparkles size={11} /> Re-Issue Batch
                          </span>
                        ) : Number(row.id_card_generated) === 1 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={11} /> Generated ({row.id_card_print_count}x)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 border border-slate-200">
                            Not Generated
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        {Number(row.id_card_generated) === 1 && (
                          <button
                            type="button"
                            onClick={() => handleReissue(row.record_id, row.student_name)}
                            disabled={processing}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                            title="Student needs another ID Card (Re-Issue)"
                          >
                            <RefreshCw size={11} />
                            <span>Re-Issue Card</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}