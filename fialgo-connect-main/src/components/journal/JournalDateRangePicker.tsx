import React, { useEffect, useRef, useState } from "react";
import { Calendar, ChevronDown, X } from "lucide-react";
import {
  DEFAULT_JOURNAL_DATE_RANGE,
  JournalDateRange,
  JournalRangePreset,
  formatDateRangeLabel,
  resolveDateRangeBounds,
} from "@/lib/dateRange";

interface JournalDateRangePickerProps {
  value: JournalDateRange;
  onChange: (next: JournalDateRange) => void;
}

const PRESET_OPTIONS: Array<{ id: JournalRangePreset; label: string }> = [
  { id: "all", label: "All Dates" },
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7D" },
  { id: "30d", label: "Last 30D" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
];

export default function JournalDateRangePicker({
  value,
  onChange,
}: JournalDateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(value.from || "");
  const [draftTo, setDraftTo] = useState(value.to || "");
  const containerRef = useRef<HTMLDivElement>(null);

  const isFiltered = value.preset !== "all" && Boolean(value.from || value.to);
  const activeLabel = formatDateRangeLabel(value);

  useEffect(() => {
    setDraftFrom(value.from || "");
    setDraftTo(value.to || "");
  }, [value.from, value.to, value.preset, open]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handlePresetSelect = (preset: JournalRangePreset) => {
    const resolved = resolveDateRangeBounds(preset);
    onChange(resolved);
    setOpen(false);
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const resolved = resolveDateRangeBounds("custom", draftFrom, draftTo);
    onChange(resolved);
    setOpen(false);
  };

  const handleReset = () => {
    onChange(DEFAULT_JOURNAL_DATE_RANGE);
    setOpen(false);
  };

  return (
    <div className="relative inline-flex items-center gap-1" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={
          isFiltered && value.from && value.to
            ? `Showing ${value.from} to ${value.to}`
            : "Filter journal by date range"
        }
        className={`tactile-white-pill inline-flex items-center gap-1.5 h-[34px] px-3 rounded-full text-[11.5px] font-bold cursor-pointer shadow-sm transition-all active:scale-95 ${
          isFiltered ? "tactile-pill-active" : ""
        }`}
      >
        <Calendar
          size={13}
          className={
            isFiltered
              ? "text-slate-900 dark:text-white shrink-0"
              : "text-slate-400 dark:text-neutral-500 shrink-0"
          }
        />
        <span className="tabular-nums text-slate-800 dark:text-white whitespace-nowrap">
          {activeLabel}
        </span>
        <ChevronDown
          size={12}
          className={`text-slate-400 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {isFiltered && (
        <button
          type="button"
          onClick={handleReset}
          aria-label="Clear date range filter"
          title="Reset to All Dates"
          className="tactile-white-pill inline-flex items-center justify-center w-[30px] h-[34px] rounded-full text-slate-400 hover:text-slate-700 dark:text-neutral-500 dark:hover:text-white cursor-pointer shadow-sm transition-all active:scale-95"
        >
          <X size={12} />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Select journal date range"
          className="absolute top-full left-0 sm:left-auto sm:right-0 mt-1.5 w-[288px] sm:w-[308px] bg-white dark:bg-[#1C1C20] border border-slate-200/80 dark:border-white/10 rounded-2xl shadow-xl z-50 p-3.5"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500 mb-2">
            Quick Presets
          </div>

          <div className="grid grid-cols-2 gap-1.5 mb-3">
            {PRESET_OPTIONS.map((opt) => {
              const isSelected = value.preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePresetSelect(opt.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold text-left transition-colors cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-white/[0.04] dark:text-neutral-200 dark:hover:bg-white/[0.08]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isSelected
                          ? "bg-white dark:bg-slate-900"
                          : "bg-slate-400"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleApplyCustom}
            className="pt-3 border-t border-slate-100 dark:border-white/[0.07]"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500 mb-2">
              Custom Range
            </div>

            <div className="grid grid-cols-2 gap-2 mb-3">
              <label className="block">
                <span className="block text-[10px] font-medium text-slate-400 dark:text-neutral-500 mb-1">
                  From
                </span>
                <input
                  type="date"
                  value={draftFrom}
                  onChange={(e) => setDraftFrom(e.target.value)}
                  className="w-full h-8 px-2 rounded-lg text-[11.5px] font-medium bg-slate-50 dark:bg-[#141416] text-slate-800 dark:text-white border border-slate-200/80 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-white/20 tabular-nums"
                />
              </label>

              <label className="block">
                <span className="block text-[10px] font-medium text-slate-400 dark:text-neutral-500 mb-1">
                  To
                </span>
                <input
                  type="date"
                  value={draftTo}
                  onChange={(e) => setDraftTo(e.target.value)}
                  className="w-full h-8 px-2 rounded-lg text-[11.5px] font-medium bg-slate-50 dark:bg-[#141416] text-slate-800 dark:text-white border border-slate-200/80 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-white/20 tabular-nums"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="h-8 px-3 rounded-lg text-[11.5px] font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={!draftFrom && !draftTo}
                className="h-8 px-3.5 rounded-lg text-[11.5px] font-bold bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Apply Range
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
