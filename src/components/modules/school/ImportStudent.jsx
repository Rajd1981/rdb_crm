import React, { useState, useEffect } from "react";
import {
  UploadCloud,
  FileSpreadsheet,
  Archive,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Users,
  Check,
  CreditCard,
  Layers,
  Image as ImageIcon
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";
import { getAuthUser } from "../../../components/RouteGuards";

export default function ImportStudent({ activeSession }) {
  const authUser = getAuthUser() || {};
  const branchId = authUser.branch_id || 1;
  const sessionId = activeSession?.id || "";

  const [currentStep, setCurrentStep] = useState(1);
  const [classesList, setClassesList] = useState([]);
  const [sessionsList, setSessionsList] = useState([]);

  // Upload inputs
  const [studentCsvFile, setStudentCsvFile] = useState(null);
  const [feeCsvFile, setFeeCsvFile] = useState(null);
  const [photosZipFile, setPhotosZipFile] = useState(null);

  // Staged data states
  const [stagedStudents, setStagedStudents] = useState([]);
  const [uniqueClasses, setUniqueClasses] = useState([]);
  const [photosMatchedCount, setPhotosMatchedCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Stage 3 Promotions Controls
  const [promoControls, setPromoControls] = useState({
    from_session_id: sessionId || "",
    to_session_id: sessionId || "",
    audited_on: new Date().toISOString().split("T")[0],
    audited_by: authUser.name || "Admin"
  });
  const [classMappings, setClassMappings] = useState({});

  // Stage 4 Dues Controls
  const [duesControls, setDuesControls] = useState({
    from_session_id: sessionId || "",
    promoted_at: new Date().toISOString().slice(0, 16),
    promoted_by: authUser.name || "Admin"
  });

  useEffect(() => {
    fetch(`${API_BASE_URL}/student_import_pipeline.php?action=get_metadata&branch_id=${branchId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.status === "success") {
          setClassesList(d.classes || []);
          setSessionsList(d.sessions || []);
          if (d.sessions?.length > 0) {
            const defSess = d.sessions[0].id;
            setPromoControls((prev) => ({
              ...prev,
              from_session_id: prev.from_session_id || defSess,
              to_session_id: prev.to_session_id || defSess
            }));
            setDuesControls((prev) => ({
              ...prev,
              from_session_id: prev.from_session_id || defSess
            }));
          }
        }
      })
      .catch(() => {});
  }, [branchId]);

  // -------------------------------------------------------------
  // STEP 1: Upload, Parse & Staging Extraction
  // -------------------------------------------------------------
  const handleParseAndStage = async (e) => {
    e.preventDefault();
    if (!studentCsvFile) {
      alert("Please choose the Students CSV file.");
      return;
    }

    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });

      const formData = new FormData();
      formData.append("action", "parse_and_stage");
      formData.append("branch_id", branchId);
      formData.append("session_id", sessionId);
      formData.append("student_csv", studentCsvFile);

      if (feeCsvFile) {
        formData.append("fee_csv", feeCsvFile);
      }
      if (photosZipFile) {
        formData.append("photos_zip", photosZipFile);
      }

      const res = await fetch(`${API_BASE_URL}/student_import_pipeline.php?action=parse_and_stage`, {
        method: "POST",
        headers: { "X-Session-Id": String(sessionId) },
        body: formData
      });

      let d;
      const rawText = await res.text();
      try {
        d = JSON.parse(rawText);
      } catch {
        throw new Error(rawText || "Invalid server response. Please verify upload file size limits.");
      }

      if (res.ok && d.status === "success") {
        setStagedStudents(d.staged_students || []);
        setUniqueClasses(d.unique_classes || []);
        setPhotosMatchedCount(d.photos_count || 0);

        const initMap = {};
        (d.unique_classes || []).forEach((uCls) => {
          const match = classesList.find(
            (c) => c.class_name.toLowerCase() === uCls.toLowerCase() || c.class_name.includes(uCls)
          );
          initMap[uCls] = {
            class_id: match ? match.id : (classesList[0]?.id || 1),
            promoted_to_class_id: match ? match.id + 1 : (classesList[1]?.id || 2)
          };
        });
        setClassMappings(initMap);

        setFeedback({
          type: "success",
          message: `Staged ${d.staged_students.length} students & matched ${d.photos_count} photos. Proceed to Step 2.`
        });
        setCurrentStep(2);
      } else {
        setFeedback({ type: "error", message: d.message || "Failed parsing CSV files." });
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Network error occurred." });
    } finally {
      setLoading(false);
    }
  };

  const handleStudentFieldChange = (index, field, val) => {
    setStagedStudents((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: val } : row))
    );
  };

  // -------------------------------------------------------------
  // STEP 2: Commit Students Table
  // -------------------------------------------------------------
  const handleCommitStudents = async () => {
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });

      const res = await fetch(`${API_BASE_URL}/student_import_pipeline.php?action=commit_students`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "commit_students",
          branch_id: branchId,
          session_id: sessionId,
          students: stagedStudents
        })
      });

      let d;
      const rawText = await res.text();
      try {
        d = JSON.parse(rawText);
      } catch {
        throw new Error(rawText || "Server returned non-JSON response while committing students.");
      }

      if (res.ok && d.status === "success") {
        setStagedStudents(d.inserted_students || []);
        setFeedback({
          type: "success",
          message: "All students committed! Newly generated student_ids are now mapped."
        });
        setCurrentStep(3);
      } else {
        setFeedback({ type: "error", message: d.message || "Failed saving students." });
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Network error." });
    } finally {
      setLoading(false);
    }
  };

  // -------------------------------------------------------------
  // STEP 3: Commit Scholar Session Promotions Table
  // -------------------------------------------------------------
  const handleCommitPromotions = async () => {
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });

      const records = stagedStudents.map((stu) => {
        const mapping = classMappings[stu.csv_class] || { class_id: 1, promoted_to_class_id: null };
        return {
          student_id: stu.student_id,
          class_id: mapping.class_id,
          promoted_to_class_id: mapping.promoted_to_class_id
        };
      });

      const res = await fetch(`${API_BASE_URL}/student_import_pipeline.php?action=commit_promotions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "commit_promotions",
          branch_id: branchId,
          session_id: sessionId,
          from_session_id: promoControls.from_session_id,
          to_session_id: promoControls.to_session_id,
          audited_on: promoControls.audited_on,
          audited_by: promoControls.audited_by,
          records: records
        })
      });

      let d;
      const rawText = await res.text();
      try {
        d = JSON.parse(rawText);
      } catch {
        throw new Error(rawText || "Server returned non-JSON response during promotions.");
      }

      if (res.ok && d.status === "success") {
        setFeedback({
          type: "success",
          message: "Promotions recorded! Now confirm previous session carried dues."
        });
        setCurrentStep(4);
      } else {
        setFeedback({ type: "error", message: d.message || "Failed saving promotions." });
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Network error." });
    } finally {
      setLoading(false);
    }
  };

  // -------------------------------------------------------------
  // STEP 4: Commit Student Previous Session Dues Table
  // -------------------------------------------------------------
  const handleCommitDues = async () => {
    try {
      setLoading(true);
      setFeedback({ type: "", message: "" });

      const duesList = stagedStudents
        .filter((stu) => Number(stu.due_balance) > 0)
        .map((stu) => ({
          student_id: stu.student_id,
          carried_due_amount: stu.due_balance
        }));

      if (duesList.length === 0) {
        alert("No carried dues to save. Import workflow finished!");
        resetWorkflow();
        return;
      }

      const res = await fetch(`${API_BASE_URL}/student_import_pipeline.php?action=commit_dues`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": String(sessionId)
        },
        body: JSON.stringify({
          action: "commit_dues",
          branch_id: branchId,
          session_id: sessionId,
          from_session_id: duesControls.from_session_id,
          promoted_at: duesControls.promoted_at,
          promoted_by: duesControls.promoted_by,
          dues_list: duesList
        })
      });

      let d;
      const rawText = await res.text();
      try {
        d = JSON.parse(rawText);
      } catch {
        throw new Error(rawText || "Server returned non-JSON response during dues entry.");
      }

      if (res.ok && d.status === "success") {
        alert("All tables (Students, Scholar Promotions, and Previous Dues) imported successfully!");
        resetWorkflow();
      } else {
        setFeedback({ type: "error", message: d.message || "Failed saving dues." });
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Network error." });
    } finally {
      setLoading(false);
    }
  };

  const resetWorkflow = () => {
    setCurrentStep(1);
    setStagedStudents([]);
    setUniqueClasses([]);
    setStudentCsvFile(null);
    setFeeCsvFile(null);
    setPhotosZipFile(null);
    setFeedback({ type: "", message: "" });
  };

  return (
    <div className="space-y-4 p-2 text-slate-800 font-sans text-xs max-w-6xl mx-auto">
      {/* Alert Notifications */}
      {feedback.message && (
        <div
          className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? (
              <AlertCircle size={18} className="shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
            )}
            <b className="text-xs">{feedback.message}</b>
          </div>
          <button
            onClick={() => setFeedback({ type: "", message: "" })}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Stepper Progress Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm flex flex-wrap items-center justify-between gap-2">
        {[
          { num: 1, title: "1. Upload & Parse" },
          { num: 2, title: "2. Students Table Entry" },
          { num: 3, title: "3. Session Promotions Entry" },
          { num: 4, title: "4. Previous Dues Entry" }
        ].map((s) => (
          <div
            key={s.num}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl font-bold transition-all ${
              currentStep === s.num
                ? "bg-[#17264A] text-[#f2a900] shadow-sm"
                : currentStep > s.num
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "text-slate-400 bg-slate-50"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] ${
                currentStep === s.num
                  ? "bg-[#f2a900] text-[#17264A]"
                  : currentStep > s.num
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {currentStep > s.num ? <Check size={12} /> : s.num}
            </span>
            <span className="text-xs">{s.title}</span>
          </div>
        ))}
      </div>

      {/* STEP 1: FILE UPLOAD FORM */}
      {currentStep === 1 && (
        <form onSubmit={handleParseAndStage} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17264A] text-[#f2a900] shadow-sm">
                <UploadCloud size={22} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Step 1: Upload Files & Staging Extraction
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Select student details CSV, optional fee CSV, and optional student photos ZIP archive.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Student CSV */}
            <div className="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-4 space-y-3 flex flex-col justify-between">
              <div>
                <b className="text-indigo-950 block text-xs flex items-center gap-1.5">
                  <FileSpreadsheet size={15} className="text-indigo-600" />
                  1. Students CSV File *
                </b>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Required. Columns: <code>reg_no</code>, <code>student_name</code>, <code>stu_class</code>, etc.
                </p>
              </div>
              <label
                className={`py-2 px-3 rounded-xl border text-center font-bold block cursor-pointer transition-all ${
                  studentCsvFile
                    ? "bg-indigo-600 text-white border-indigo-700"
                    : "bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                }`}
              >
                <input
                  type="file"
                  accept=".csv"
                  required
                  onChange={(e) => setStudentCsvFile(e.target.files[0] || null)}
                  className="hidden"
                />
                {studentCsvFile ? studentCsvFile.name : "Select Students CSV"}
              </label>
            </div>

            {/* Fee CSV */}
            <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-4 space-y-3 flex flex-col justify-between">
              <div>
                <b className="text-emerald-950 block text-xs flex items-center gap-1.5">
                  <CreditCard size={15} className="text-emerald-600" />
                  2. Fee Ledger CSV (Optional)
                </b>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Contains: <code>Reg No</code>, <code>Balance</code> (mapped to carried dues).
                </p>
              </div>
              <label
                className={`py-2 px-3 rounded-xl border text-center font-bold block cursor-pointer transition-all ${
                  feeCsvFile
                    ? "bg-emerald-600 text-white border-emerald-700"
                    : "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                }`}
              >
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setFeeCsvFile(e.target.files[0] || null)}
                  className="hidden"
                />
                {feeCsvFile ? feeCsvFile.name : "Select Fee CSV"}
              </label>
            </div>

            {/* Photos ZIP */}
            <div className="rounded-2xl border-2 border-dashed border-amber-200 bg-amber-50/40 p-4 space-y-3 flex flex-col justify-between">
              <div>
                <b className="text-amber-950 block text-xs flex items-center gap-1.5">
                  <Archive size={15} className="text-amber-600" />
                  3. Photos ZIP Archive (Optional)
                </b>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  ZIP archive with images named by <code>[reg_no]</code> in root or subfolders.
                </p>
              </div>
              <label
                className={`py-2 px-3 rounded-xl border text-center font-bold block cursor-pointer transition-all ${
                  photosZipFile
                    ? "bg-amber-600 text-white border-amber-700"
                    : "bg-white text-amber-800 border-amber-200 hover:bg-amber-50"
                }`}
              >
                <input
                  type="file"
                  accept=".zip"
                  onChange={(e) => setPhotosZipFile(e.target.files[0] || null)}
                  className="hidden"
                />
                {photosZipFile ? photosZipFile.name : "Select Photos ZIP"}
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={loading || !studentCsvFile}
              className="flex items-center gap-2 rounded-xl bg-[#17264A] text-white px-8 py-3 font-bold shadow hover:bg-slate-800 cursor-pointer disabled:opacity-50 transition-all text-xs"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
              <span>Extract & Prepare Pipeline</span>
            </button>
          </div>
        </form>
      )}

      {/* STEP 2: STUDENTS TABLE ENTRY */}
      {currentStep === 2 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between border-b pb-3 gap-2">
            <div>
              <b className="text-sm text-slate-900 block flex items-center gap-1.5">
                <Users size={16} className="text-indigo-600" />
                <span>Step 2: Students Table Entry ({stagedStudents.length} Records)</span>
              </b>
              <span className="text-slate-500 text-[11px]">
                Reg No (1001+), UID, and Admission No auto-sequenced according to system rules. Photos matched: <b>{photosMatchedCount}</b>.
              </span>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleCommitStudents}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 font-bold shadow cursor-pointer disabled:opacity-50 transition-all text-xs"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              <span>Save & Commit Students Table</span>
            </button>
          </div>

          <div className="overflow-x-auto max-h-96 border rounded-xl border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#F1F3F9] text-[#17264A] font-bold sticky top-0 z-10 border-b">
                <tr>
                  <th className="p-2.5">Reg No</th>
                  <th className="p-2.5">Generated UID</th>
                  <th className="p-2.5">Admission No</th>
                  <th className="p-2.5">Student Name</th>
                  <th className="p-2.5">Father's Name</th>
                  <th className="p-2.5">CSV Class</th>
                  <th className="p-2.5">Contact</th>
                  <th className="p-2.5 text-center">Photo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {stagedStudents.map((s, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">{s.reg_no}</td>
                    <td className="p-2.5 font-mono text-indigo-700">{s.uid}</td>
                    <td className="p-2.5 font-mono">{s.admission_no}</td>
                    <td className="p-2.5 font-bold uppercase text-slate-900">
                      <input
                        type="text"
                        value={s.name}
                        onChange={(e) => handleStudentFieldChange(idx, "name", e.target.value)}
                        className="bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-600 outline-none w-full uppercase font-bold"
                      />
                    </td>
                    <td className="p-2.5 uppercase">{s.father_name || "—"}</td>
                    <td className="p-2.5 font-semibold text-slate-800">{s.csv_class}</td>
                    <td className="p-2.5 font-mono">{s.primary_contact || "—"}</td>
                    <td className="p-2.5 text-center">
                      {s.has_photo ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[10.5px]">
                          <ImageIcon size={12} /> Matched
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[10.5px]">None</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STEP 3: SCHOLAR SESSION PROMOTIONS */}
      {currentStep === 3 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between border-b pb-3 gap-2">
            <div>
              <b className="text-sm text-slate-900 block flex items-center gap-1.5">
                <Layers size={16} className="text-indigo-600" />
                <span>Step 3: Scholar Session Promotions Entry</span>
              </b>
              <span className="text-slate-500 text-[11px]">
                Student IDs auto-detected. Select from/to session and bulk map CSV classes to system classes.
              </span>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleCommitPromotions}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 font-bold shadow cursor-pointer disabled:opacity-50 transition-all text-xs"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              <span>Save Promotions Table</span>
            </button>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">From Session *</label>
              <select
                value={promoControls.from_session_id}
                onChange={(e) => setPromoControls({ ...promoControls, from_session_id: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold outline-none text-xs"
              >
                {sessionsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.session_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">To Session *</label>
              <select
                value={promoControls.to_session_id}
                onChange={(e) => setPromoControls({ ...promoControls, to_session_id: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold outline-none text-xs"
              >
                {sessionsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.session_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">Audited On *</label>
              <input
                type="date"
                value={promoControls.audited_on}
                onChange={(e) => setPromoControls({ ...promoControls, audited_on: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 font-mono outline-none text-xs"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">Audited By *</label>
              <input
                type="text"
                value={promoControls.audited_by}
                onChange={(e) => setPromoControls({ ...promoControls, audited_by: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 outline-none font-bold text-xs"
              />
            </div>
          </div>

          <div className="p-3.5 bg-indigo-50/50 rounded-2xl border border-indigo-100 space-y-2">
            <b className="text-xs text-indigo-950 block">Bulk Class Mapping & Destination Class</b>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {uniqueClasses.map((csvCls) => (
                <div
                  key={csvCls}
                  className="p-3 bg-white rounded-xl border border-indigo-200 flex items-center justify-between gap-2 shadow-xs"
                >
                  <div>
                    <span className="text-[9.5px] text-slate-400 block font-bold uppercase">CSV Class:</span>
                    <b className="text-sm text-[#17264A]">{csvCls}</b>
                  </div>

                  <div className="flex items-center gap-2">
                    <div>
                      <span className="text-[9.5px] text-slate-500 block">Class:</span>
                      <select
                        value={classMappings[csvCls]?.class_id || ""}
                        onChange={(e) => {
                          const cid = parseInt(e.target.value, 10);
                          setClassMappings({
                            ...classMappings,
                            [csvCls]: { ...classMappings[csvCls], class_id: cid }
                          });
                        }}
                        className="bg-slate-50 border border-slate-300 rounded px-2 py-1 font-bold text-xs"
                      >
                        {classesList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.class_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="text-[9.5px] text-slate-500 block">Promoted To:</span>
                      <select
                        value={classMappings[csvCls]?.promoted_to_class_id || ""}
                        onChange={(e) => {
                          const pcid = parseInt(e.target.value, 10);
                          setClassMappings({
                            ...classMappings,
                            [csvCls]: { ...classMappings[csvCls], promoted_to_class_id: pcid }
                          });
                        }}
                        className="bg-slate-50 border border-slate-300 rounded px-2 py-1 font-bold text-xs text-indigo-950"
                      >
                        <option value="">Same Class</option>
                        {classesList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.class_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: STUDENT PREVIOUS SESSION DUES */}
      {currentStep === 4 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between border-b pb-3 gap-2">
            <div>
              <b className="text-sm text-slate-900 block flex items-center gap-1.5">
                <CreditCard size={16} className="text-rose-600" />
                <span>Step 4: Previous Session Dues Entry</span>
              </b>
              <span className="text-slate-500 text-[11px]">
                Showing carried dues from fee CSV. Status defaults to <code>Pending</code>.
              </span>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleCommitDues}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 font-bold shadow cursor-pointer disabled:opacity-50 transition-all text-xs"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              <span>Commit Dues & Finish Import</span>
            </button>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">From Session ID *</label>
              <select
                value={duesControls.from_session_id}
                onChange={(e) => setDuesControls({ ...duesControls, from_session_id: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold outline-none text-xs"
              >
                {sessionsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.session_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">Promoted At (Timestamp) *</label>
              <input
                type="datetime-local"
                value={duesControls.promoted_at}
                onChange={(e) => setDuesControls({ ...duesControls, promoted_at: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 font-mono outline-none text-xs"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">Promoted By *</label>
              <input
                type="text"
                value={duesControls.promoted_by}
                onChange={(e) => setDuesControls({ ...duesControls, promoted_by: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 outline-none font-bold text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-96 border rounded-xl border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#F1F3F9] text-[#17264A] font-bold sticky top-0 z-10 border-b">
                <tr>
                  <th className="p-2.5">Student ID</th>
                  <th className="p-2.5">Reg No</th>
                  <th className="p-2.5">Student Name</th>
                  <th className="p-2.5">Carried Due Amount (₹)</th>
                  <th className="p-2.5">Default Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {stagedStudents
                  .filter((s) => Number(s.due_balance) > 0)
                  .map((s, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono font-bold text-indigo-700">#{s.student_id}</td>
                      <td className="p-2.5 font-mono">{s.reg_no}</td>
                      <td className="p-2.5 font-bold uppercase">{s.name}</td>
                      <td className="p-2.5 font-mono font-bold text-rose-700">
                        ₹{Number(s.due_balance).toFixed(2)}
                      </td>
                      <td className="p-2.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                          Pending
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}