import { useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  GitBranch,
  HelpCircle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  TrendingUp,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";
import type { HealthResponse, TableMeta, WorkspaceView } from "../types/api";
import { isDemoRuntime } from "../lib/api";
import { EqualizerBars } from "./EqualizerBars";

export interface NavItem {
  id: WorkspaceView;
  label: string;
  shortLabel: string;
  icon: typeof BarChart3;
  badge?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Executive Pulse", shortLabel: "Pulse", icon: BarChart3 },
  { id: "data", label: "Data Studio", shortLabel: "Data", icon: Database },
  { id: "rca", label: "Root Cause", shortLabel: "Why?", icon: GitBranch },
  { id: "forecast", label: "Forecasting Lab", shortLabel: "Forecast", icon: TrendingUp },
  { id: "copilot", label: "AI SQL Copilot", shortLabel: "Copilot", icon: Sparkles },
  { id: "export", label: "Export Studio", shortLabel: "Export", icon: Download },
];

const VIEW_AMBIENT: Record<WorkspaceView, string> = {
  dashboard:
    "radial-gradient(ellipse 80% 50% at 35% -10%, rgba(29, 185, 84, 0.22), transparent 65%), radial-gradient(ellipse 60% 40% at 85% 0%, rgba(14, 165, 233, 0.14), transparent 65%)",
  data:
    "radial-gradient(ellipse 80% 50% at 35% -10%, rgba(6, 182, 212, 0.22), transparent 65%), radial-gradient(ellipse 60% 40% at 85% 0%, rgba(59, 130, 246, 0.14), transparent 65%)",
  rca:
    "radial-gradient(ellipse 80% 50% at 35% -10%, rgba(244, 63, 94, 0.2), transparent 65%), radial-gradient(ellipse 60% 40% at 85% 0%, rgba(245, 158, 11, 0.15), transparent 65%)",
  forecast:
    "radial-gradient(ellipse 80% 50% at 35% -10%, rgba(56, 189, 248, 0.22), transparent 65%), radial-gradient(ellipse 60% 40% at 85% 0%, rgba(99, 102, 241, 0.16), transparent 65%)",
  copilot:
    "radial-gradient(ellipse 80% 50% at 35% -10%, rgba(139, 92, 246, 0.24), transparent 65%), radial-gradient(ellipse 60% 40% at 85% 0%, rgba(29, 185, 84, 0.16), transparent 65%)",
  export:
    "radial-gradient(ellipse 80% 50% at 35% -10%, rgba(245, 158, 11, 0.2), transparent 65%), radial-gradient(ellipse 60% 40% at 85% 0%, rgba(16, 185, 129, 0.16), transparent 65%)",
};

const ARTWORK_GRADIENTS = [
  "from-emerald-400 via-teal-500 to-cyan-600",
  "from-violet-500 via-fuchsia-500 to-pink-500",
  "from-amber-400 via-orange-500 to-rose-500",
  "from-sky-400 via-blue-500 to-indigo-600",
  "from-lime-400 via-emerald-500 to-teal-600",
];

function getArtworkGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return ARTWORK_GRADIENTS[hash % ARTWORK_GRADIENTS.length];
}

interface AppShellProps {
  activeView: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  health: HealthResponse | null;
  tables: TableMeta[];
  activeTable: string;
  onSelectTable: (name: string) => void;
  onOpenUpload: () => void;
  onLoadDemo: () => void;
  loadingDemo: boolean;
  onOpenCommandPalette: () => void;
  onOpenTour: () => void;
  onDownloadExcel: () => void;
  aiThinking: boolean;
  children: ReactNode;
}

export function AppShell({
  activeView,
  onNavigate,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  health,
  tables,
  activeTable,
  onSelectTable,
  onOpenUpload,
  onLoadDemo,
  loadingDemo,
  onOpenCommandPalette,
  onOpenTour,
  onDownloadExcel,
  aiThinking,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeMeta = tables.find((t) => t.table_name === activeTable) || tables[0];
  const ollamaOnline = Boolean(health?.ollama?.online && health?.ollama?.models?.length);
  const currentIdx = NAV_ITEMS.findIndex((i) => i.id === activeView);

  const stepWorkspace = (delta: number) => {
    const next = (currentIdx + delta + NAV_ITEMS.length) % NAV_ITEMS.length;
    onNavigate(NAV_ITEMS[next].id);
  };

  const renderSidebarContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 pb-4 pt-5">
        <button
          onClick={() => onNavigate("dashboard")}
          className="flex items-center gap-3 text-left focus:outline-none"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1ED760] via-[#1DB954] to-teal-500 text-black shadow-glow">
            <EqualizerBars active={aiThinking || tables.length > 0} color="#070709" size="md" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-base font-extrabold tracking-tight text-white">
                  OpenAnalyst
                </span>
                <span className="rounded-md bg-[#1DB954]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-[#1ED760]">
                  Studio
                </span>
              </div>
              <p className="truncate text-[11px] text-zinc-500">Local AI BI Engine</p>
            </div>
          )}
        </button>

        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/10 hover:text-zinc-200 lg:inline-flex"
          title={isCompact ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCompact ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation items */}
      <nav className="space-y-1 px-2.5" aria-label="Primary workspaces">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeView;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              title={isCompact ? item.label : undefined}
              className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1ED760]/60 ${
                isActive ? "text-white" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebarActivePill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl border border-[#1DB954]/30 bg-gradient-to-r from-[#1DB954]/20 via-[#1DB954]/10 to-transparent shadow-[0_0_25px_-10px_rgba(29,185,84,0.6)]"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  isActive ? "text-[#1ED760]" : "text-zinc-400 group-hover:text-zinc-200"
                }`}
              />
              {!isCompact && (
                <span className="relative z-10 truncate">{item.label}</span>
              )}
              {!isCompact && item.id === "copilot" && (
                <span
                  className={`relative z-10 ml-auto h-2 w-2 rounded-full ${
                    ollamaOnline
                      ? "bg-[#1ED760] shadow-[0_0_8px_#1ED760]"
                      : "bg-amber-400"
                  }`}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Quick Data Upload & Demo CTAs */}
      <div className="space-y-2 px-3 pt-4">
        <button
          onClick={() => {
            onOpenUpload();
            setMobileOpen(false);
          }}
          title="Upload Excel (.xlsx/.xls) or CSV files"
          className={`flex w-full items-center justify-center gap-2 rounded-xl bg-[#1DB954] py-2.5 text-xs font-bold text-black shadow-glow transition hover:bg-[#1ED760] ${
            isCompact ? "px-0" : "px-3"
          }`}
        >
          <UploadCloud className="h-3.5 w-3.5 shrink-0" />
          {!isCompact && <span>Upload Your Data</span>}
        </button>

        <button
          onClick={onLoadDemo}
          disabled={loadingDemo}
          title="Load 1-Click Sample Business Data"
          className={`flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#1DB954]/40 hover:bg-[#1DB954]/10 hover:text-[#1ED760] disabled:opacity-60 ${
            isCompact ? "px-0" : "px-3"
          }`}
        >
          <Zap className={`h-3.5 w-3.5 shrink-0 ${loadingDemo ? "animate-spin" : ""}`} />
          {!isCompact && (
            <span>{loadingDemo ? "Loading Sample..." : "Load Sample Data"}</span>
          )}
        </button>
      </div>

      {/* Spotify-inspired "Your Library" Warehouse section */}
      <div className="mt-5 flex min-h-0 flex-1 flex-col border-t border-white/[0.06] pt-4">
        {!isCompact && (
          <div className="flex items-center justify-between px-4 pb-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Your Warehouse
            </span>
            <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
              {tables.length}
            </span>
          </div>
        )}

        <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-4">
          {tables.length === 0 ? (
            !isCompact && (
              <div className="mx-1.5 rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-3 text-xs text-zinc-500">
                No tables in DuckDB yet. Upload files or click{" "}
                <strong className="text-zinc-300">Load Sample Data</strong>.
              </div>
            )
          ) : (
            tables.map((tbl) => {
              const selected = tbl.table_name === activeMeta?.table_name;
              const grad = getArtworkGradient(tbl.table_name);
              return (
                <button
                  key={tbl.table_name}
                  onClick={() => {
                    onSelectTable(tbl.table_name);
                    setMobileOpen(false);
                  }}
                  title={`${tbl.table_name} (${tbl.row_count.toLocaleString()} rows)`}
                  className={`group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition ${
                    selected
                      ? "bg-white/[0.09] ring-1 ring-white/10"
                      : "hover:bg-white/[0.04]"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${grad} text-xs font-extrabold text-black shadow-md transition-transform group-hover:scale-105`}
                  >
                    {tbl.table_name.slice(0, 2).toUpperCase()}
                  </div>
                  {!isCompact && (
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-xs font-semibold ${
                            selected ? "text-[#1ED760]" : "text-zinc-200"
                          }`}
                        >
                          {tbl.table_name}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500">
                        <span className="tabular-nums">
                          {tbl.row_count.toLocaleString()} rows
                        </span>
                        <span>·</span>
                        <span>{tbl.health_pct}% clean</span>
                      </div>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-[#070709] text-zinc-100">
      {/* Dynamic Ambient Mood Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-700"
        style={{ background: VIEW_AMBIENT[activeView] }}
      />
      {/* Floating blurred atmospheric orbs */}
      <div className="pointer-events-none fixed -left-24 top-1/3 z-0 h-80 w-80 animate-float-slow rounded-full bg-[#1DB954]/[0.07] blur-[110px]" />
      <div
        className="pointer-events-none fixed -right-24 bottom-1/4 z-0 h-96 w-96 animate-float-slow rounded-full bg-indigo-500/[0.07] blur-[120px]"
        style={{ animationDelay: "-6s" }}
      />

      {/* Desktop Left Sidebar */}
      <aside
        className={`relative z-20 hidden shrink-0 p-2.5 pr-0 transition-[width] duration-300 ease-out lg:block ${
          collapsed ? "w-[86px]" : "w-[272px]"
        }`}
      >
        <div className="h-[calc(100vh-76px)] overflow-hidden rounded-2xl glass-panel">
          {renderSidebarContent(collapsed)}
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-[272px] border-r border-white/10 bg-[#0e0e13]"
            >
              <div className="flex justify-end p-3 pb-0">
                <button
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderSidebarContent(false)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Stage */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col p-2.5 pb-[76px]">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl glass-panel">
          {/* Top Sticky Glass Header */}
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-[#0d0d12]/70 px-4 py-3 backdrop-blur-xl sm:px-6">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-zinc-300 hover:bg-white/10 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Spotify-style history arrows */}
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  onClick={onBack}
                  disabled={!canGoBack}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-zinc-200 ring-1 ring-white/10 transition hover:bg-white/10 disabled:opacity-30"
                  title="Back"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={onForward}
                  disabled={!canGoForward}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-zinc-200 ring-1 ring-white/10 transition hover:bg-white/10 disabled:opacity-30"
                  title="Forward"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* Active Dataset Pill Selector */}
              {tables.length > 0 && (
                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#1ED760]" />
                  <select
                    value={activeMeta?.table_name || ""}
                    onChange={(e) => onSelectTable(e.target.value)}
                    aria-label="Active warehouse table"
                    className="bg-transparent text-xs font-semibold text-zinc-100 outline-none [&>option]:bg-[#141419]"
                  >
                    {tables.map((t) => (
                      <option key={t.table_name} value={t.table_name}>
                        {t.table_name} ({t.row_count.toLocaleString()} rows)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Center Search / Command Trigger */}
            <button
              onClick={onOpenCommandPalette}
              className="flex min-w-[210px] max-w-md flex-1 items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-left text-xs text-zinc-400 transition hover:border-white/20 hover:bg-white/[0.07] hover:text-zinc-200"
            >
              <Search className="h-3.5 w-3.5 text-zinc-400" />
              <span className="flex-1 truncate">
                Search tables, jump views, or ask AI...
              </span>
              <kbd className="hidden rounded-md border border-white/10 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-block">
                Ctrl+K
              </kbd>
            </button>

            {/* Right Upload, Status & Tour */}
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenUpload}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1DB954] px-3.5 py-1.5 text-xs font-bold text-black shadow-glow transition hover:scale-[1.03] hover:bg-[#1ED760]"
                title="Upload your own .xlsx, .xls, or .csv file"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload Data</span>
              </button>

              <button
                onClick={() => onNavigate("copilot")}
                className={`hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition sm:inline-flex ${
                  ollamaOnline
                    ? "border-[#1DB954]/30 bg-[#1DB954]/10 text-[#1ED760] hover:bg-[#1DB954]/20"
                    : isDemoRuntime()
                    ? "border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                }`}
                title={health?.ollama?.message || "Local AI Status"}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    ollamaOnline
                      ? "animate-pulse bg-[#1ED760]"
                      : isDemoRuntime()
                      ? "bg-sky-400"
                      : "bg-amber-400"
                  }`}
                />
                <span>
                  {ollamaOnline
                    ? health?.ollama?.models[0]
                    : isDemoRuntime()
                    ? "Browser Demo"
                    : "Zero-LLM Mode"}
                </span>
              </button>

              <button
                onClick={onOpenTour}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                title="Workspace walkthrough"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Scrollable Workspace Body */}
          <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-7">
            <div className="mx-auto max-w-[1440px]">{children}</div>
          </main>
        </div>
      </div>

      {/* Bottom Persistent "Now Analyzing" Spotify-Inspired Studio Dock */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 flex h-[64px] items-center justify-between border-t border-white/[0.08] bg-[#0a0a0e]/90 px-4 backdrop-blur-2xl sm:px-6">
        {/* Left: Active Dataset Card */}
        <div className="flex min-w-0 items-center gap-3 sm:w-[280px]">
          {activeMeta ? (
            <>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${getArtworkGradient(
                  activeMeta.table_name
                )} text-xs font-extrabold text-black shadow-lg`}
              >
                {activeMeta.table_name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-xs font-bold text-white">
                    {activeMeta.table_name}
                  </span>
                  <EqualizerBars
                    active={aiThinking}
                    color="#1ED760"
                    size="sm"
                  />
                </div>
                <p className="truncate text-[11px] text-zinc-400">
                  {activeMeta.row_count.toLocaleString()} clean rows ·{" "}
                  {activeMeta.columns.length} cols
                </p>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2.5 text-xs text-zinc-400">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5">
                <Database className="h-4 w-4 text-zinc-500" />
              </div>
              <span>No active dataset</span>
            </div>
          )}
        </div>

        {/* Center: Studio Transport Controls & Health Track */}
        <div className="hidden max-w-md flex-1 flex-col items-center gap-1 md:flex">
          <div className="flex items-center gap-4">
            <button
              onClick={() => stepWorkspace(-1)}
              className="text-zinc-400 transition hover:text-white"
              title="Previous workspace"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              onClick={() => onNavigate("copilot")}
              className="flex items-center gap-1.5 rounded-full bg-white px-4 py-1 text-xs font-bold text-black transition hover:scale-105"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask Copilot
            </button>

            <button
              onClick={() => stepWorkspace(1)}
              className="text-zinc-400 transition hover:text-white"
              title="Next workspace"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex w-full items-center gap-2.5 text-[10px] font-mono text-zinc-500">
            <span>DATA HEALTH</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#1DB954] to-[#1ED760]"
                initial={{ width: 0 }}
                animate={{ width: `${health?.workspace?.avg_health ?? 100}%` }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
            </div>
            <span className="tabular-nums text-zinc-300">
              {health?.workspace?.avg_health ?? 100}%
            </span>
          </div>
        </div>

        {/* Right: Quick Export & View Indicator */}
        <div className="flex items-center justify-end gap-2 sm:w-[280px]">
          <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-400 xl:inline-flex">
            {NAV_ITEMS[currentIdx]?.label}
          </span>
          {tables.length > 0 && (
            <button
              onClick={onDownloadExcel}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-zinc-100 transition hover:border-[#1DB954]/50 hover:bg-[#1DB954]/15 hover:text-[#1ED760]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Excel Export</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
