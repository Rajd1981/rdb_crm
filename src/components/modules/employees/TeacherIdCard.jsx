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
  Building2,
  Crown,
  Briefcase,
  Phone,
  RefreshCw,
  User
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

/* ------------------------------------------------------------------ */
/*  TEACHER & STAFF ID CARD DESIGN (58.2mm x 88.7mm, portrait)        */
/*  Theme: Rich Burgundy (#3b0a11) + Midnight Slate (#111827)          */
/*  Fields: Name, Father/Husband Name, Qualification, Mobile No        */
/* ------------------------------------------------------------------ */

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const initialsAvatar = (name) => {
  const initials = String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#f1f5f9"/><text x="50%" y="54%" font-family="Arial" font-size="80" font-weight="700" fill="#475569" text-anchor="middle" dominant-baseline="middle">${esc(initials)}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const CARD_W = "219.96850394px";
const CARD_H = "335.24409449px";

const TEACHER_CARD_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');

  @page { size: 58.2mm 88.7mm; margin: 0; }

  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  :root {
    --burgundy: #3b0a11;
    --burgundy-2: #5b131c;
    --gold: #e2a578;
    --gold-bright: #f5b335;
    --slate: #111827;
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
    box-shadow: 0 1px 6px rgba(59, 10, 17, 0.25);
  }

  .card_box::before {
    content: "";
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(59,10,17,0.06) 0.5px, transparent 0.6px);
    background-size: 2.2mm 2.2mm;
    z-index: 0;
  }

  /* Header banner with logo */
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
    color: var(--burgundy);
    text-align: center;
    line-height: 1.15;
    padding: 0 3mm;
  }

  /* Curved Burgundy Hero */
  .hero {
    position: absolute;
    top: 19.3mm; left: 0;
    width: 100%;
    height: 19mm;
    background:
      radial-gradient(circle at 85% -10%, rgba(226,165,120,0.3) 0, transparent 45%),
      linear-gradient(160deg, var(--burgundy-2) 0%, var(--burgundy) 80%);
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

  .role_wrap {
    position: absolute;
    top: 26mm;
    right: 2mm;
    width: 16mm;
    text-align: center;
    color: #fff;
    z-index: 4;
    line-height: 1.2;
  }
  .role_title { font-size: 5pt; color: var(--gold); font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; }
  .role_value { font-size: 6.8pt; font-weight: 700; margin-top: 0.6mm; text-transform: uppercase; color: #fff; }
  .role_rule { width: 7mm; height: 0.35mm; background: var(--gold); margin: 1mm auto 0; border-radius: 1mm; }

  .emp_img_div {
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
  .emp_img_div img { width: 100%; height: 100%; object-fit: cover; display: block; }

  .emp_nme_div {
    position: absolute;
    top: 45.6mm; left: 2mm;
    width: calc(100% - 4mm);
    text-align: center;
    color: var(--burgundy);
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    line-height: 1.15;
    z-index: 3;
  }

  .desig_chip {
    position: absolute;
    top: 50.4mm;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    background: linear-gradient(135deg, var(--burgundy) 0%, var(--burgundy-2) 100%);
    color: #fff;
    border: 0.3mm solid var(--gold);
    font-size: 5.8pt;
    font-weight: 700;
    padding: 0.4mm 3.2mm;
    border-radius: 5mm;
    z-index: 3;
    text-transform: uppercase;
  }

  .table {
    position: absolute;
    top: 55.4mm;
    left: 3mm;
    width: calc(100% - 6mm);
    border-collapse: collapse;
    font-size: 6.2pt;
    line-height: 1.3;
    z-index: 3;
  }
  .table td { padding: 0.6mm 0; vertical-align: top; border-bottom: 0.2mm dashed rgba(59,10,17,0.18); }
  .table tr:last-child td { border-bottom: none; }
  .h_width { width: 17mm; color: var(--muted); font-weight: 500; }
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
    color: var(--burgundy);
    border-top: 0.25mm solid var(--burgundy);
    padding-top: 0.4mm;
    z-index: 3;
  }

  .s_address {
    position: absolute;
    left: 0; bottom: 0;
    width: 100%;
    height: 6.6mm;
    background: linear-gradient(90deg, var(--burgundy) 0%, var(--slate) 100%);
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

const buildTeacherCardHtml = ({ emp, cfg }) => {
  const headerImgUrl = cfg.school_header_id_card ? `${API_BASE_URL}/${cfg.school_header_id_card}` : "";
  const princSignUrl = cfg.principal_sign ? `${API_BASE_URL}/${cfg.principal_sign}` : "";

  const photoUrl = emp.photo_url || (emp.employee_photo ? `${API_BASE_URL}/${emp.employee_photo}` : initialsAvatar(emp.name));
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=0&data=${encodeURIComponent(
    `${emp.employee_code ?? emp.mobile_no ?? ""}`
  )}`;

  const name = String(emp.name || "");
  const nameSize = name.length > 24 ? 6.4 : name.length > 18 ? 7.2 : 8.4;
  const isHod = parseInt(emp.is_hod, 10) === 1;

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

      <div class="role_wrap">
        <div class="role_title">${isHod ? "Head of Dept" : "Staff ID"}</div>
        <div class="role_value">${esc(emp.employee_code || "FACULTY")}</div>
        <div class="role_rule"></div>
      </div>

      <div class="emp_img_div"><img src="${esc(photoUrl)}" alt="${esc(name)}" /></div>

      <div class="emp_nme_div" style="font-size:${nameSize}pt">${esc(name)}</div>
      <div class="desig_chip">${esc(emp.designation || "Staff Member")}</div>

      <table class="table" cellspacing="0" cellpadding="0">
        <tr><td class="h_width">Father Name</td><td class="v up">${esc(emp.father_husband_name || "—")}</td></tr>
        <tr><td class="h_width">Qualification</td><td class="v up">${esc(emp.qualification || "—")}</td></tr>
        <tr><td class="h_width">Mobile No</td><td class="v font-mono">${esc(emp.mobile_no || "—")}</td></tr>
        <tr><td class="h_width">Department</td><td class="v up">${esc(emp.department_name || "General")}</td></tr>
      </table>

      <div class="princ_sign">${princSignUrl ? `<img src="${esc(princSignUrl)}" />` : ""}</div>
      <div class="text_sign">Principal</div>

      <div class="s_address"><b>${esc(cfg.branch_details || "")}</b></div>
    </div>
  `;
};

export default function TeacherIdCard({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [activeTab, setActiveTab] = useState("pending");
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState("0");
  const [branchConfig, setBranchConfig] = useState({});

  const [employees, setEmployees] = useState([]);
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
          `${API_BASE_URL}/teacher_id_card.php?action=metadata&branch_id=${branchId}`
        );
        const data = await res.json();
        if (data.status === "success") {
          setDepartments(data.departments || []);
          setBranchConfig(data.branch_config || {});
        }
      } catch {
        setFeedback({ type: "error", message: "Failed to load department metadata." });
      }
    };
    loadMeta();
  }, [branchId]);

  // Load Employees
  const loadEmployees = async () => {
    try {
      setLoading(true);
      setSelectedIds([]);
      setFeedback({ type: "", message: "" });
      const res = await fetch(
        `${API_BASE_URL}/teacher_id_card.php?action=list&branch_id=${branchId}&department_id=${selectedDept}&tab=${activeTab}`
      );
      const data = await res.json();
      if (data.status === "success") {
        setEmployees(data.data || []);
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load employee list." });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error loading employees." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, [selectedDept, activeTab]);

  const handleToggleSelect = (empId) => {
    setSelectedIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === displayedEmployees.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(displayedEmployees.map((e) => e.id));
    }
  };

  // Reissue ID Card handler
  const handleReissue = async (employeeId, empName) => {
    if (!window.confirm(`Request a Re-Issue ID card for ${empName}? This staff member will be moved back to the Pending Print queue.`)) {
      return;
    }
    try {
      setProcessing(true);
      const res = await fetch(`${API_BASE_URL}/teacher_id_card.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reissue_card",
          employee_id: employeeId,
          branch_id: branchId
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadEmployees();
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
    const targetEmployees =
      selectedIds.length > 0
        ? employees.filter((e) => selectedIds.includes(e.id))
        : displayedEmployees;

    if (targetEmployees.length === 0) {
      setFeedback({ type: "error", message: "No staff members selected to print ID cards." });
      return;
    }

    const cardsHtml = targetEmployees
      .map((emp) => buildTeacherCardHtml({ emp, cfg: branchConfig }))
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
          <title>Teacher & Staff ID Cards</title>
          <style>${TEACHER_CARD_CSS}</style>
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

    // Mark these employees as generated
    const targetIds = targetEmployees.map((e) => e.id);
    try {
      setProcessing(true);
      const res = await fetch(`${API_BASE_URL}/teacher_id_card.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_batch_generated",
          employee_ids: targetIds,
          branch_id: branchId
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadEmployees();
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to update ID card generation state." });
    } finally {
      setProcessing(false);
    }
  };

  const displayedEmployees = employees.filter(
    (e) =>
      e.name?.toLowerCase().includes(search.toLowerCase()) ||
      e.father_husband_name?.toLowerCase().includes(search.toLowerCase()) ||
      e.qualification?.toLowerCase().includes(search.toLowerCase()) ||
      e.employee_code?.toLowerCase().includes(search.toLowerCase()) ||
      e.mobile_no?.includes(search) ||
      e.department_name?.toLowerCase().includes(search.toLowerCase()) ||
      e.designation?.toLowerCase().includes(search.toLowerCase())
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
            <Building2 size={13} className="text-slate-400" />
            <span className="text-xs font-semibold text-slate-600">Department:</span>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#4a0e17] cursor-pointer"
            >
              <option value="0">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.department_name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative ml-2 w-52">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, father, qual, phone..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-7 pr-2.5 py-1 text-xs outline-none focus:border-[#4a0e17]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === "pending" ? (
            <button
              type="button"
              onClick={handleGenerateAndPrint}
              disabled={processing || displayedEmployees.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-[#4a0e17] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#60121d] disabled:opacity-50 shadow-sm cursor-pointer transition-colors"
            >
              {processing ? <Loader2 size={13} className="animate-spin" /> : <Printer size={13} />}
              <span>
                {selectedIds.length > 0
                  ? `Print Selected (${selectedIds.length})`
                  : `Generate & Print All (${displayedEmployees.length})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerateAndPrint}
              disabled={processing || displayedEmployees.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 shadow-sm cursor-pointer transition-colors"
            >
              <Printer size={13} />
              <span>Print Archive Copy</span>
            </button>
          )}

          <button
            type="button"
            onClick={loadEmployees}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Reload table"
          >
            <RotateCw size={13} />
          </button>
        </div>
      </div>

      {/* Employees Data Grid */}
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
                    {selectedIds.length > 0 && selectedIds.length === displayedEmployees.length ? (
                      <CheckSquare size={14} className="text-[#4a0e17]" />
                    ) : (
                      <Square size={14} />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 w-24">Emp Code</th>
                <th className="py-2.5 px-3 w-16">Photo</th>
                <th className="py-2.5 px-4">Employee Name</th>
                <th className="py-2.5 px-4">Father / Husband</th>
                <th className="py-2.5 px-3">Qualification</th>
                <th className="py-2.5 px-3">Mobile No</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Card Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#4a0e17]" />
                    <span>Loading staff directory...</span>
                  </td>
                </tr>
              ) : displayedEmployees.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    {activeTab === "pending"
                      ? "No pending teacher ID cards for this department. All faculty cards are up to date!"
                      : "No generated faculty ID card history found for this department."}
                  </td>
                </tr>
              ) : (
                displayedEmployees.map((row) => {
                  const isSelected = selectedIds.includes(row.id);
                  const isReissue = Number(row.id_card_reissued) === 1;
                  const isHod = Number(row.is_hod) === 1;

                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        isSelected ? "bg-rose-50/30" : ""
                      }`}
                    >
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(row.id)}
                          className="rounded border-slate-300 text-[#4a0e17] focus:ring-0 cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">
                        {row.employee_code || "—"}
                      </td>
                      <td className="py-2 px-3">
                        <div className="h-8 w-8 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                          {row.employee_photo ? (
                            <img
                              src={`${API_BASE_URL}/${row.employee_photo}`}
                              alt={row.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-[9px] text-slate-400 font-bold uppercase">
                              {row.name ? row.name.charAt(0) : "N/A"}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-4 font-bold text-slate-900">
                        <div className="flex items-center gap-1.5">
                          <span>{row.name}</span>
                          {isHod && (
                            <span className="bg-amber-100 text-amber-800 text-[9.5px] px-1.5 py-0.2 rounded font-bold border border-amber-200 inline-flex items-center gap-0.5">
                              <Crown size={10} /> HOD
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-normal">
                          {row.designation || "Staff"}
                        </div>
                      </td>
                      <td className="py-2 px-4 text-slate-600">{row.father_husband_name || "—"}</td>
                      <td className="py-2 px-3 font-semibold text-slate-700">{row.qualification || "—"}</td>
                      <td className="py-2 px-3 font-mono text-slate-600">{row.mobile_no || "—"}</td>
                      <td className="py-2 px-3">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {row.department_name || "General"}
                        </span>
                      </td>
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
                            onClick={() => handleReissue(row.id, row.name)}
                            disabled={processing}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                            title="Re-Issue Card"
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