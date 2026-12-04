import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Database,
  Download,
  FileSpreadsheet,
  GitBranch,
  HelpCircle,
  Search,
  Sparkles,
  Table2,
  TrendingUp,
  UploadCloud,
  Zap,
} from "lucide-react";
import type { TableMeta, WorkspaceView } from "../types/api";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  group: string;
  icon: typeof BarChart3;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tables: TableMeta[];
  onNavigate: (view: WorkspaceView) => void;
  onSelectTable: (tableName: string) => void;
  onOpenUpload: () => void;
  onLoadDemo: () => void;
  onExportExcel: () => void;
  onOpenTour: () => void;
  onAskQuestion: (q: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  tables,
  onNavigate,
  onSelectTable,
  onOpenUpload,
  onLoadDemo,
  onExportExcel,
  onOpenTour,
  onAskQuestion,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: "nav-dashboard",
        label: "Executive KPI Dashboard",
        hint: "Overview & visual telemetry",
        group: "Workspaces",
        icon: BarChart3,
        run: () => onNavigate("dashboard"),
      },
      {
        id: "nav-data",
        label: "Data Studio & Polars Cleaner",
        hint: "Upload Excel/CSV, SQL Server, Semantic Layer",
        group: "Workspaces",
        icon: Database,
        run: () => onNavigate("data"),
      },
      {
        id: "nav-rca",
        label: "Root Cause Analysis (Why?)",
        hint: "Variance drivers & Volume/Price mix",
        group: "Workspaces",
        icon: GitBranch,
        run: () => onNavigate("rca"),
      },
      {
        id: "nav-forecast",
        label: "Forecasting Lab & What-If Studio",
        hint: "Holt-Winters ETS + recovery levers",
        group: "Workspaces",
        icon: TrendingUp,
        run: () => onNavigate("forecast"),
      },
      {
        id: "nav-copilot",
        label: "AI SQL Copilot (Local Ollama)",
        hint: "Natural-language Text-to-SQL",
        group: "Workspaces",
        icon: Sparkles,
        run: () => onNavigate("copilot"),
      },
      {
        id: "nav-export",
        label: "Power BI & Excel Export Studio",
        hint: "Star schema Parquet/CSV + Excel workbook",
        group: "Workspaces",
        icon: Download,
        run: () => onNavigate("export"),
      },
      {
        id: "act-upload",
        label: "Upload Your Own Data (.xlsx / .xls / .csv)",
        hint: "Drop spreadsheets and auto-clean immediately",
        group: "Quick Actions",
        icon: UploadCloud,
        run: onOpenUpload,
      },
      {
        id: "act-demo",
        label: "Load 1-Click Sample Business Data",
        hint: "Generates 3 multi-sheet retail tables",
        group: "Quick Actions",
        icon: Zap,
        run: onLoadDemo,
      },
      {
        id: "act-excel",
        label: "Download Executive Multi-Sheet Excel (.xlsx)",
        hint: "Exports all cleaned DuckDB tables",
        group: "Quick Actions",
        icon: FileSpreadsheet,
        run: onExportExcel,
      },
      {
        id: "act-tour",
        label: "Open Interactive Workspace Tour",
        hint: "Quick walkthrough of OpenAnalyst Studio",
        group: "Quick Actions",
        icon: HelpCircle,
        run: onOpenTour,
      },
      ...tables.map((t) => ({
        id: `tbl-${t.table_name}`,
        label: `Switch active table: ${t.table_name}`,
        hint: `${t.row_count.toLocaleString()} rows · ${t.columns.length} cols`,
        group: "Warehouse Library",
        icon: Table2,
        run: () => {
          onSelectTable(t.table_name);
          onNavigate("dashboard");
        },
      })),
    ];

    const q = query.trim().toLowerCase();
    const filtered = q
      ? base.filter(
          (i) =>
            i.label.toLowerCase().includes(q) ||
            i.hint.toLowerCase().includes(q) ||
            i.group.toLowerCase().includes(q)
        )
      : base;

    if (q.length >= 4) {
      filtered.unshift({
        id: "ask-ai-direct",
        label: `Ask AI Copilot: "${query.trim()}"`,
        hint: "Runs DuckDB Text-to-SQL via Ollama or deterministic engine",
        group: "AI Copilot",
        icon: Sparkles,
        run: () => onAskQuestion(query.trim()),
      });
    }

    return filtered;
  }, [
    query,
    tables,
    onNavigate,
    onSelectTable,
    onOpenUpload,
    onLoadDemo,
    onExportExcel,
    onOpenTour,
    onAskQuestion,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((idx) => (items.length ? (idx + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((idx) =>
          items.length ? (idx - 1 + items.length) % items.length : 0
        );
      } else if (e.key === "Enter" && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items, activeIndex, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-md"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command Palette"
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#121217]/95 shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
              <Search className="h-4 w-4 text-[#1ED760]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to workspace, switch dataset, or type a question for AI Copilot..."
                className="w-full bg-transparent text-sm text-zinc-100 placeholder-zinc-500 outline-none"
              />
              <kbd className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                ESC
              </kbd>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {items.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-zinc-500">
                  No matching commands or tables.
                </div>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        item.run();
                        onClose();
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                        active
                          ? "bg-[#1DB954]/15 text-white ring-1 ring-[#1DB954]/30"
                          : "text-zinc-300 hover:bg-white/5"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          active
                            ? "bg-[#1DB954] text-black"
                            : "bg-white/5 text-zinc-400"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{item.label}</div>
                        <div className="truncate text-xs text-zinc-500">{item.hint}</div>
                      </div>
                      <span className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                        {item.group}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
