import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || "Unexpected UI error" };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("OpenAnalyst Studio caught render error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--oa-bg)] p-6 text-[var(--oa-text)]">
          <div className="w-full max-w-md rounded-3xl border border-rose-500/30 bg-white p-7 text-center shadow-2xl dark:bg-[#11141d]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold">Something went wrong</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {this.state.errorMessage}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 dark:bg-sky-500 dark:text-slate-950"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reload OpenAnalyst Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
