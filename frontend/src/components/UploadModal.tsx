import { useEffect, useRef, useState, type DragEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FolderUp,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";
import { api } from "../lib/api";
import { EqualizerBars } from "./EqualizerBars";

interface IngestedSummary {
  filename: string;
  table_name: string;
  rows_in: number;
  rows_out: number;
  cols_out: number;
  actions: string[];
}

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  onRefreshWorkspace: () => Promise<void>;
  onSelectTable: (name: string) => void;
  onViewDashboard: () => void;
  onViewDataStudio: () => void;
  onLoadDemo: () => Promise<void>;
  onToast: (
    title: string,
    description?: string,
    variant?: "success" | "error" | "info" | "warning"
  ) => void;
}

export function UploadModal({
  open,
  onClose,
  onRefreshWorkspace,
  onSelectTable,
  onViewDashboard,
  onViewDataStudio,
  onLoadDemo,
  onToast,
}: UploadModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState<IngestedSummary[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetAndClose = () => {
    setResults([]);
    setErrorMsg(null);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") resetAndClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    setResults([]);
    try {
      const res = await api.uploadFiles(Array.from(fileList));
      if (res.ingested.length > 0) {
        setResults(res.ingested);
        await onRefreshWorkspace();
        onSelectTable(res.ingested[0].table_name);
        onToast(
          `Uploaded ${res.ingested.length} table(s)`,
          res.ingested
            .map((i) => `${i.table_name}: ${i.rows_out.toLocaleString()} clean rows`)
            .join(" · "),
          "success"
        );
      }
      if (res.errors.length > 0) {
        const msg = res.errors.map((e) => `${e.filename}: ${e.error}`).join("; ");
        setErrorMsg(msg);
        onToast("Upload notice", msg, "error");
      }
    } catch (err) {
      const msg = (err as Error).message;
      setErrorMsg(msg);
      onToast("Upload failed", msg, "error");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    processFiles(e.dataTransfer.files);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={resetAndClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Upload Your Data"
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#10131c] dark:text-slate-100 sm:p-7"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-blue-500/15 blur-[80px]" />

            <button
              onClick={resetAndClose}
              className="absolute right-5 top-5 z-20 rounded-full bg-slate-100 p-2 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Close upload dialog"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/25 bg-blue-600/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-300">
                <FileSpreadsheet className="h-3.5 w-3.5" /> Multi-Sheet Excel &amp; CSV Ingestion
              </div>
              <h2 className="mt-3 font-display text-xl font-bold tracking-tight sm:text-2xl">
                Upload Your Own Data
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Upload any <span className="font-mono">.xlsx</span>,{" "}
                <span className="font-mono">.xls</span>, or <span className="font-mono">.csv</span>{" "}
                file. OpenAnalyst auto-cleans headers, currency strings, dates, and duplicates
                instantly.
              </p>

              <input
                ref={inputRef}
                type="file"
                multiple
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => processFiles(e.target.files)}
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
                className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
                  dragging
                    ? "scale-[1.01] border-blue-500 bg-blue-500/10 dark:border-sky-400"
                    : "border-slate-300 bg-slate-50 hover:border-blue-500/60 dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-sky-400/60"
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-sky-500/15 dark:text-sky-400">
                  {uploading ? (
                    <EqualizerBars active color="#38BDF8" size="md" />
                  ) : (
                    <UploadCloud className="h-6 w-6" />
                  )}
                </div>
                <p className="mt-3 text-sm font-bold">
                  {uploading
                    ? "Cleaning & profiling your dataset..."
                    : "Drag & drop spreadsheets here or click to browse"}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Supports .xlsx, .xls, and .csv · Your data stays private on your device
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-brand dark:bg-sky-500 dark:text-slate-950">
                  <FolderUp className="h-3.5 w-3.5" /> Choose Files
                </span>
              </div>

              {errorMsg && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200">
                  {errorMsg}
                </div>
              )}

              {results.length > 0 && (
                <div className="mt-4 space-y-2.5">
                  {results.map((r) => (
                    <div
                      key={r.table_name}
                      className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold">
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          <span className="font-mono">{r.table_name}</span>
                        </div>
                        <span className="font-mono text-emerald-700 dark:text-emerald-300">
                          {r.rows_in.toLocaleString()} → {r.rows_out.toLocaleString()} rows ·{" "}
                          {r.cols_out} cols
                        </span>
                      </div>
                      {r.actions.length > 0 && (
                        <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                          {r.actions[0]} {r.actions[1] || ""}
                        </p>
                      )}
                    </div>
                  ))}

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                    <button
                      onClick={() => {
                        resetAndClose();
                        onViewDataStudio();
                      }}
                      className="rounded-full border border-slate-300 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      Inspect in Data Studio
                    </button>
                    <button
                      onClick={() => {
                        resetAndClose();
                        onViewDashboard();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2 text-xs font-bold text-white dark:bg-sky-500 dark:text-slate-950"
                    >
                      View Executive Pulse <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {results.length === 0 && (
                <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <span>Need a test workbook?</span>
                  <button
                    onClick={async () => {
                      await onLoadDemo();
                      resetAndClose();
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:underline dark:text-sky-400"
                  >
                    <Zap className="h-3.5 w-3.5" /> Load Sample Business Data
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
