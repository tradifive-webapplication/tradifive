import React from "react";

interface PageLoaderProps {
  /** Lock to viewport center (`fixed inset-0`) vs fill parent workspace area. */
  fullScreen?: boolean;
  label?: string;
}

/**
 * Minimal, dead-center loading state aligned with TradiFive light/dark surfaces.
 */
export const PageLoader: React.FC<PageLoaderProps> = ({ fullScreen = true, label }) => {
  return (
    <div
      className={
        fullScreen
          ? "fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-background select-none"
          : "w-full min-h-[calc(100dvh-5rem)] flex flex-col items-center justify-center gap-3 p-6 select-none"
      }
      role="status"
      aria-live="polite"
      aria-label={label || "Loading"}
    >
      <div className="w-6 h-6 rounded-full border-2 border-slate-200 border-t-slate-900 dark:border-white/15 dark:border-t-white animate-spin" />
      {label ? (
        <p className="text-[11px] font-medium tracking-wide text-slate-500 dark:text-neutral-400">
          {label}
        </p>
      ) : null}
    </div>
  );
};

export default PageLoader;
