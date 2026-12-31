import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Search,
  FileText,
  ExternalLink,
  Eye,
  Download,
  X,
  Loader2,
  FolderOpen,
  FileDown,
  HelpCircle
} from "lucide-react";
import { API_BASE_URL } from "../../../config/api";

export default function UserManual() {
  const [manuals, setManuals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activeManualId, setActiveManualId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // PDF Viewer Modal
  const [viewingPdfUrl, setViewingPdfUrl] = useState(null);
  const [viewingPdfTitle, setViewingPdfTitle] = useState("");

  // Load Manuals from SQL Database
  const loadManuals = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/user_manual.php?category=${encodeURIComponent(
          selectedCategory
        )}&search=${encodeURIComponent(search)}`
      );
      const data = await res.json();
      if (data.status === "success") {
        setManuals(data.data || []);
        setCategories(["All", ...(data.categories || [])]);
        if (data.data?.length > 0 && !activeManualId) {
          setActiveManualId(data.data[0].id);
        }
      }
    } catch {
      // Graceful fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadManuals();
  }, [selectedCategory, search]);

  const activeManual = manuals.find((m) => m.id === activeManualId) || manuals[0] || null;

  const handleOpenPdf = (manual) => {
    if (!manual?.pdf_url) return;
    const fullPdfUrl = `${API_BASE_URL}/${manual.pdf_url}`;
    setViewingPdfTitle(manual.title);
    setViewingPdfUrl(fullPdfUrl);
  };

  return (
    <div className="flex h-full flex-col space-y-3 p-1 font-sans text-slate-800 text-xs">
      {/* Top Header & Search Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#151b28] text-[#f2a900] shadow-sm">
            <BookOpen size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Institutional Operational Manual & SOPs</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Standard operating procedures for student lifecycle, registries, fee rules, and certificate generation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? "All Categories" : c}
              </option>
            ))}
          </select>

          {/* Search Box */}
          <div className="relative w-64">
            <Search size={14} className="absolute left-3 top-2 text-slate-400" />
            <input
              type="text"
              placeholder="Search instructions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1 text-xs outline-none focus:border-[#151b28]"
            />
          </div>
        </div>
      </div>

      {/* Manual Reading Panel */}
      <div className="flex flex-1 gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm p-2">
        {/* Left Topic Navigation List */}
        <div className="w-80 border-r border-slate-100 pr-2 space-y-1.5 overflow-y-auto">
          {loading ? (
            <div className="p-8 text-center text-slate-400">
              <Loader2 size={20} className="mx-auto animate-spin mb-1 text-[#151b28]" />
              <span>Loading operational manuals...</span>
            </div>
          ) : manuals.length === 0 ? (
            <div className="p-6 text-center text-slate-400">
              No manual guides found matching your query.
            </div>
          ) : (
            manuals.map((item) => {
              const isActive = activeManual?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setActiveManualId(item.id)}
                  className={`flex items-start gap-2.5 rounded-xl p-2.5 transition-all cursor-pointer border ${
                    isActive
                      ? "border-[#151b28] bg-slate-900 text-white shadow-sm"
                      : "border-transparent bg-slate-50 hover:bg-slate-100 text-slate-700"
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {item.pdf_url ? (
                      <FileText size={15} className={isActive ? "text-[#f2a900]" : "text-rose-500"} />
                    ) : (
                      <HelpCircle size={15} className={isActive ? "text-[#f2a900]" : "text-slate-400"} />
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <span
                      className={`text-[9.5px] uppercase font-bold tracking-wider block ${
                        isActive ? "text-slate-300" : "text-slate-400"
                      }`}
                    >
                      {item.category}
                    </span>
                    <b className="block truncate text-xs">{item.title}</b>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Content Reader & PDF Viewer */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col justify-between">
          {activeManual ? (
            <div className="space-y-4">
              {/* Manual Header */}
              <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-2">
                <div>
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 border border-amber-200">
                    {activeManual.category}
                  </span>
                  <h1 className="text-base font-bold text-slate-900 mt-1">{activeManual.title}</h1>
                  <span className="text-[10px] text-slate-400">
                    Documented by {activeManual.created_by || "Institutional Administration"} • Verified Guide
                  </span>
                </div>

                {activeManual.pdf_url && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenPdf(activeManual)}
                      className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-bold shadow cursor-pointer transition-colors"
                    >
                      <Eye size={13} />
                      <span>Show Manual PDF</span>
                    </button>
                    <a
                      href={`${API_BASE_URL}/${activeManual.pdf_url}`}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      title="Download PDF Copy"
                    >
                      <FileDown size={13} />
                    </a>
                  </div>
                )}
              </div>

              {/* Step-by-Step Instructions */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 text-slate-700 leading-relaxed text-xs space-y-3">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <FolderOpen size={14} className="text-[#151b28]" />
                  <span>Standard Operating Instructions:</span>
                </div>
                <div className="whitespace-pre-line text-slate-600">{activeManual.description}</div>
              </div>

              {/* PDF Preview Launcher Card */}
              {activeManual.pdf_url ? (
                <div
                  onClick={() => handleOpenPdf(activeManual)}
                  className="rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/40 p-4 flex items-center justify-between hover:bg-rose-50/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
                      <FileText size={20} />
                    </div>
                    <div>
                      <b className="text-xs text-rose-950 block">Official Attached SOP Document (PDF)</b>
                      <span className="text-[10px] text-rose-700">Click to open full-screen interactive reader</span>
                    </div>
                  </div>
                  <span className="flex items-center gap-1 font-bold text-rose-700 text-xs">
                    <span>Open Reader</span>
                    <ExternalLink size={12} />
                  </span>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-400 italic text-center">
                  No supplemental PDF document attached to this instruction module.
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-slate-400">
              Select an operational guideline from the left panel to begin reading.
            </div>
          )}

          <div className="border-t border-slate-100 pt-3 text-[10px] text-slate-400 flex justify-between">
            <span>R.D.B. Educational Group Management Portal</span>
            <span>Global Standard Operating Procedure Manual</span>
          </div>
        </div>
      </div>

      {/* Embedded High-Resolution PDF Viewer Modal */}
      {viewingPdfUrl &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-slate-900 text-white">
                <div className="flex items-center gap-2">
                  <FileText size={16} className="text-[#f2a900]" />
                  <span className="text-xs font-bold truncate max-w-md">{viewingPdfTitle}</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={viewingPdfUrl}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1 text-xs font-bold text-white transition-colors"
                  >
                    <Download size={13} /> Download
                  </a>
                  <button
                    type="button"
                    onClick={() => setViewingPdfUrl(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="flex-1 bg-slate-100">
                <iframe
                  src={`${viewingPdfUrl}#toolbar=1&navpanes=0`}
                  title={viewingPdfTitle}
                  className="h-full w-full border-none"
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}