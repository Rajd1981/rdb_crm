import React, { useState, useEffect } from "react";
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Filter,
  Users,
  Coins,
  Calendar,
  CheckSquare,
  Square,
  AlertTriangle
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function StudentFeePromotion({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;

  const [sessions, setSessions] = useState([]);
  const [classes, setClasses] = useState([]);

  const [fromSessionId, setFromSessionId] = useState("");
  const [toSessionId, setToSessionId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // 1. Load Sessions & Classes Metadata
  useEffect(() => {
    fetch(`${API_BASE_URL}/student_fee_promotion.php?action=metadata&branch_id=${branchId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.status === "success") {
          setSessions(d.sessions || []);
          setClasses(d.classes || []);

          if (d.sessions?.length > 1) {
            setFromSessionId(String(d.sessions[0].id));
            setToSessionId(String(d.sessions[1].id));
          } else if (d.sessions?.length === 1) {
            setFromSessionId(String(d.sessions[0].id));
          }
        }
      })
      .catch(() => setFeedback({ type: "error", message: "Failed to load fee promotion metadata." }));
  }, [branchId]);

  // 2. Fetch Fee Promotion Candidates
  const loadCandidates = async () => {
    if (!fromSessionId || !toSessionId) return;

    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });

      const res = await fetch(
        `${API_BASE_URL}/student_fee_promotion.php?action=candidates&branch_id=${branchId}&from_session_id=${fromSessionId}&to_session_id=${toSessionId}&class_id=${selectedClassId}`
      );
      const data = await res.json();

      if (data.status === "success") {
        setCandidates(data.data || []);
      } else {
        setFeedback({ type: "error", message: data.message || "Failed to load candidates." });
        setCandidates([]);
      }
    } catch {
      setFeedback({ type: "error", message: "Error contacting fee promotion service." });
      setCandidates([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCandidates();
  }, [fromSessionId, toSessionId, selectedClassId]);

  // Select / Deselect toggles
  const handleToggleSelect = (studentId) => {
    setCandidates((prev) =>
      prev.map((c) => (c.student_id === studentId ? { ...c, selected: !c.selected } : c))
    );
  };

  const handleToggleSelectAll = () => {
    const allSelected = candidates.every((c) => c.selected);
    setCandidates((prev) => prev.map((c) => ({ ...c, selected: !allSelected })));
  };

  // 3. Execute Fee Promotion
  const handleExecutePromotion = async () => {
    const selectedList = candidates.filter((c) => c.selected);
    if (selectedList.length === 0) {
      alert("Please select at least one student to promote fee.");
      return;
    }

    if (
      !window.confirm(
        `Are you sure you want to promote fee for ${selectedList.length} student(s)?\n\n• In the source session, their due balance will become ₹0.00 and all unbilled months will be marked settled.\n• In the target session, the outstanding amount will be registered as previous session due.`
      )
    ) {
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/student_fee_promotion.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_session_id: fromSessionId,
          to_session_id: toSessionId,
          promoted_by: authUser.name || "Admin",
          students: selectedList
        })
      });

      const data = await res.json();
      if (data.status === "success") {
        setFeedback({ type: "success", message: data.message });
        loadCandidates();
      } else {
        setFeedback({ type: "error", message: data.message });
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to execute fee promotion." });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCandidates = candidates.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.father_name.toLowerCase().includes(search.toLowerCase()) ||
      c.uid.toLowerCase().includes(search.toLowerCase()) ||
      c.admission_no.toLowerCase().includes(search.toLowerCase())
  );

  const selectedCount = candidates.filter((c) => c.selected).length;
  const totalPromotedDues = candidates
    .filter((c) => c.selected)
    .reduce((sum, c) => sum + Number(c.total_promoted_due || 0), 0);

  return (
    <div className="flex h-full flex-col space-y-3 p-2 text-slate-800 font-sans text-xs">
      {/* Alert Feedback Banner */}
      {feedback.message && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: "", message: "" })} className="text-slate-400 hover:text-slate-600">
            ×
          </button>
        </div>
      )}

      {/* Control Header & Session Selector */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Coins size={17} className="text-[#f2a900]" />
              Annual Student Fee Promotion Desk
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Settles all remaining months in the source session (balance ₹0) and carries outstanding dues to the destination session.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={submitting || selectedCount === 0}
              onClick={handleExecutePromotion}
              className="flex items-center gap-1.5 rounded-xl bg-[#151b28] px-4 py-2 font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Coins size={14} className="text-[#f2a900]" />}
              <span>Promote Selected Fees ({selectedCount})</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
          <div>
            <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Source Session (From)</label>
            <select
              value={fromSessionId}
              onChange={(e) => setFromSessionId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 outline-none"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.session_name} {s.is_current ? "(Active)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Destination Session (To)</label>
            <select
              value={toSessionId}
              onChange={(e) => setToSessionId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 outline-none"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.session_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Filter Class</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 outline-none"
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10.5px] font-bold text-slate-600 block mb-1">Search Candidate</label>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, UID, Adm No..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 outline-none focus:border-[#151b28]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="flex items-center gap-1.5 font-bold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              {candidates.length > 0 && candidates.every((c) => c.selected) ? (
                <CheckSquare size={15} className="text-[#151b28]" />
              ) : (
                <Square size={15} className="text-slate-400" />
              )}
              <span>Select All</span>
            </button>
            <span className="text-[11px] text-slate-500">
              Selected: <b>{selectedCount}</b> of <b>{candidates.length}</b>
            </span>
          </div>

          {selectedCount > 0 && (
            <span className="font-mono font-bold text-indigo-700 text-xs">
              Total Carried Dues: ₹{totalPromotedDues.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3 w-10 text-center">#</th>
                <th className="py-2.5 px-3">Student Name</th>
                <th className="py-2.5 px-3">Class</th>
                <th className="py-2.5 px-3">Unbilled Months</th>
                <th className="py-2.5 px-3 text-right">Ledger Balance</th>
                <th className="py-2.5 px-3 text-right">Unbilled Fee</th>
                <th className="py-2.5 px-3 text-right">Total Carried Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#151b28]" />
                    <span>Calculating unbilled months and dues...</span>
                  </td>
                </tr>
              ) : filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No candidates found awaiting fee promotion for these sessions.
                  </td>
                </tr>
              ) : (
                filteredCandidates.map((row) => (
                  <tr
                    key={row.student_id}
                    onClick={() => handleToggleSelect(row.student_id)}
                    className={`cursor-pointer transition-colors ${
                      row.selected ? "bg-amber-50/40 hover:bg-amber-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onChange={() => handleToggleSelect(row.student_id)}
                        className="rounded border-slate-300 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <b className="text-slate-900 block uppercase">{row.name}</b>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {row.uid} • Adm: {row.admission_no}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        {row.class_name}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {row.unpaid_months.map((m) => (
                          <span
                            key={m}
                            className="rounded bg-rose-50 text-rose-700 border border-rose-200 px-1 py-0.2 text-[9.5px] uppercase font-bold"
                          >
                            {m === "dec_m" ? "DEC" : m}
                          </span>
                        ))}
                      </div>
                      <span className="text-[9.5px] text-slate-400 block mt-0.5">
                        {row.unpaid_months_count} months remaining (will be selected & cleared)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-600">
                      ₹{Number(row.ledger_due_balance).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-600">
                      ₹{Number(row.unbilled_months_fee).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                      ₹{Number(row.total_promoted_due).toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}