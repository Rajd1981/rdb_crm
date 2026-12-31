import React, { useRef } from "react";

export default function DockTray({
  openWindows,
  onToggleWindow,
  onOpenAbout,
  onOpenContact,
  onOpenUserManual,
}) {
  const scrollContainerRef = useRef(null);

  // Enable smooth horizontal wheel scrolling
  const handleWheel = (e) => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft += e.deltaY;
    }
  };

  return (
    <div className="absolute inset-x-0 bottom-0 z-30 flex h-14 items-center justify-between border-t border-slate-200 bg-white px-6">
      <span className="text-[12.5px] text-slate-500 whitespace-nowrap">
        {new Date().getFullYear()} © RDB CRM
      </span>

      {/* Center Open Windows Dock Container */}
      <div className="flex flex-1 justify-center px-4 overflow-hidden">
        <div
          ref={scrollContainerRef}
          onWheel={handleWheel}
          className="flex max-w-[720px] min-w-[240px] items-center gap-2 overflow-x-auto rounded-full bg-slate-100/90 px-3 py-1.5 scroll-smooth no-scrollbar"
          style={{
            scrollbarWidth: "none", // Firefox
            msOverflowStyle: "none", // IE/Edge
          }}
        >
          {openWindows.length === 0 ? (
            <span className="mx-auto whitespace-nowrap text-[11.5px] italic text-slate-400">
              No windows open
            </span>
          ) : (
            openWindows.map((win) => (
              <button
                key={win.id}
                onClick={() => onToggleWindow(win.id)}
                title={win.title}
                className={`flex w-[130px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium transition-all ${
                  !win.isMinimized
                    ? "border-[#151b28] bg-[#151b28] text-white shadow-sm"
                    : "border-slate-300/80 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    !win.isMinimized ? "bg-[#f2a900]" : "bg-slate-400"
                  }`}
                />
                <span className="truncate text-left select-none">{win.title}</span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Footer Navigation Action Links */}
      <div className="flex items-center gap-5 whitespace-nowrap text-[12.5px] text-slate-500">
        <button
          type="button"
          onClick={onOpenAbout}
          className="hover:text-slate-800 transition-colors"
        >
          About
        </button>
        <button
          type="button"
          onClick={onOpenContact}
          className="hover:text-slate-800 transition-colors"
        >
          Contact
        </button>
        <button
          type="button"
          onClick={onOpenUserManual}
          className="hover:text-slate-800 transition-colors"
        >
          User Manual
        </button>
      </div>
    </div>
  );
}