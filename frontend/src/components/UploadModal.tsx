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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={resetAndClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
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
            className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-white/10 bg-[#101016] p-6 shadow-2xl sm:p-7"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#1DB954]/20 blur-[80px]" />

            <button
              onClick={resetAndClose}
              className="absolute right-5 top-5 z-20 rounded-full bg-white/5 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close upload dialog"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#1DB954]/30 bg-[#1DB954]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#1ED760]">
                <FileSpreadsheet className="h-3.5 w-3.5" /> Multi-Sheet Excel &amp; CSV Ingestion
              </div>
              <h2 className="mt-3 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                Upload Your Own Data
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Upload any <span className="font-mono text-zinc-200">.xlsx</span>,{" "}
                <span className="font-mono text-zinc-200">.xls</span>, or{" "}
                <span className="font-mono text-zinc-200">.csv</span> file. OpenAnalyst auto-cleans
                headers, currency strings, dates, and duplicates instantly.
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
                    ? "scale-[1.01] border-[#1ED760] bg-[#1DB954]/10"
                    : "border-white/15 bg-white/[0.02] hover:border-[#1DB954]/60 hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1DB954]/15 text-[#1ED760]">
                  {uploading ? (
                    <EqualizerBars active color="#1ED760" size="md" />
                  ) : (
                    <UploadCloud className="h-6 w-6" />
                  )}
                </div>
                <p className="mt-3 text-sm font-bold text-white">
                  {uploading
                    ? "Cleaning & profiling your dataset..."
                    : "Drag & drop spreadsheets here or click to browse"}
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Supports .xlsx, .xls, and .csv · Your data stays private on your device
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#1DB954] px-5 py-2 text-xs font-bold text-black shadow-glow">
                  <FolderUp className="h-3.5 w-3.5" /> Choose Files
                </span>
              </div>

              {errorMsg && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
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
                        <div className="flex items-center gap-2 font-bold text-white">
                          <CheckCircle2 className="h-4 w-4 text-[#1ED760]" />
                          <span className="font-mono">{r.table_name}</span>
                        </div>
                        <span className="font-mono text-emerald-300">
                          {r.rows_in.toLocaleString()} → {r.rows_out.toLocaleString()} rows ·{" "}
                          {r.cols_out} cols
                        </span>
                      </div>
                      {r.actions.length > 0 && (
                        <p className="mt-1.5 text-[11px] text-zinc-300">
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
                      className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
                    >
                      Inspect in Data Studio
                    </button>
                    <button
                      onClick={() => {
                        resetAndClose();
                        onViewDashboard();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1DB954] px-5 py-2 text-xs font-bold text-black hover:bg-[#1ED760]"
                    >
                      View Executive Pulse <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {results.length === 0 && (
                <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-zinc-400">
                  <span>Don&apos;t have a file handy?</span>
                  <button
                    onClick={async () => {
                      await onLoadDemo();
                      resetAndClose();
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#1ED760] hover:underline"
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
