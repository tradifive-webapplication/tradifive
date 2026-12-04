import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    const msg = error?.message || '';
    if (
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed') ||
      msg.includes('Loading chunk')
    ) {
      try {
        const hasReloaded = sessionStorage.getItem('chunk_reload');
        if (!hasReloaded) {
          sessionStorage.setItem('chunk_reload', 'true');
          window.location.reload();
        }
      } catch {
        // Ignore storage errors
      }
    }
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    try {
      const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
      if (robots) {
        robots.setAttribute("content", "noindex, nofollow");
      } else {
        const meta = document.createElement("meta");
        meta.setAttribute("name", "robots");
        meta.setAttribute("content", "noindex, nofollow");
        document.head.appendChild(meta);
      }
      document.title = "TradiFive";
    } catch {
      // ignore DOM errors
    }
    this.setState({ error, errorInfo });
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#F4F5F7] dark:bg-[#0D0D10] text-slate-900 dark:text-white p-6">
          <div className="max-w-md w-full rounded-[24px] bg-white dark:bg-[#16161A] border border-slate-200/80 dark:border-white/10 shadow-xl p-6 space-y-4 text-center">
            <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto font-bold text-lg">
              !
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold tracking-tight">Something went wrong</h1>
              <p className="text-[13px] text-slate-500 dark:text-neutral-400">
                An unexpected view error occurred. Reloading usually resolves stale session or network states.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer hover:opacity-90 transition-opacity"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: null, errorInfo: null });
                  window.location.assign('/');
                }}
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-neutral-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                Go Home
              </button>
            </div>
            {import.meta.env.DEV && this.state.error && (
              <details className="text-left mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10">
                <summary className="text-[11px] font-semibold text-slate-500 cursor-pointer">
                  Developer Details
                </summary>
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1.5 break-words">
                  {this.state.error.toString()}
                </p>
                {this.state.errorInfo?.componentStack && (
                  <pre className="text-[10px] whitespace-pre-wrap text-slate-600 dark:text-neutral-400 mt-2 max-h-40 overflow-auto">
                    {this.state.errorInfo.componentStack}
                  </pre>
                )}
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
