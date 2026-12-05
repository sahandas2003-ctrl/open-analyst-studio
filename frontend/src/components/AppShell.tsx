import { useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  GitBranch,
  HelpCircle,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  Sun,
  TrendingUp,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";
import type { HealthResponse, TableMeta, WorkspaceView } from "../types/api";
import { isDemoRuntime } from "../lib/api";
import { useTheme } from "../lib/theme";
import { EqualizerBars } from "./EqualizerBars";

export interface NavItem {
  id: WorkspaceView;
  label: string;
  shortLabel: string;
  icon: typeof BarChart3;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Executive Pulse", shortLabel: "Pulse", icon: BarChart3 },
  { id: "data", label: "Data Studio", shortLabel: "Data", icon: Database },
  { id: "rca", label: "Root Cause", shortLabel: "Why?", icon: GitBranch },
  { id: "forecast", label: "Forecasting Lab", shortLabel: "Forecast", icon: TrendingUp },
  { id: "copilot", label: "AI SQL Copilot", shortLabel: "Copilot", icon: Sparkles },
  { id: "export", label: "Export Studio", shortLabel: "Export", icon: Download },
];

const VIEW_AMBIENT_DARK: Record<WorkspaceView, string> = {
  dashboard:
    "radial-gradient(ellipse 80% 48% at 40% -12%, rgba(56, 189, 248, 0.16), transparent 65%)",
  data:
    "radial-gradient(ellipse 80% 48% at 40% -12%, rgba(37, 99, 235, 0.18), transparent 65%)",
  rca:
    "radial-gradient(ellipse 80% 48% at 40% -12%, rgba(244, 63, 94, 0.15), transparent 65%)",
  forecast:
    "radial-gradient(ellipse 80% 48% at 40% -12%, rgba(99, 102, 241, 0.18), transparent 65%)",
  copilot:
    "radial-gradient(ellipse 80% 48% at 40% -12%, rgba(16, 185, 129, 0.16), transparent 65%)",
  export:
    "radial-gradient(ellipse 80% 48% at 40% -12%, rgba(245, 158, 11, 0.15), transparent 65%)",
};

const ARTWORK_GRADIENTS = [
  "from-sky-400 to-blue-600",
  "from-indigo-400 to-violet-600",
  "from-emerald-400 to-teal-600",
  "from-amber-400 to-orange-500",
  "from-rose-400 to-pink-600",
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
  onGoHome: () => void;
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
  onGoHome,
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
  const { isDark, toggleTheme } = useTheme();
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
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <button
          onClick={() => {
            setMobileOpen(false);
            onGoHome();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none"
          title="Back to OpenAnalyst Home"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-sky-500 to-emerald-500 text-white shadow-brand">
            <EqualizerBars active={aiThinking} color="#ffffff" size="sm" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  OpenAnalyst
                </span>
                <span className="rounded bg-blue-600/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-blue-700 dark:bg-sky-500/15 dark:text-sky-300">
                  Studio
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                ← Product Home
              </p>
            </div>
          )}
        </button>

        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white lg:inline-flex"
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
      <nav className="space-y-1 px-2.5 pt-2" aria-label="Primary workspaces">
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
              className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
                isActive
                  ? "font-semibold text-blue-700 dark:text-white"
                  : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebarActivePill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl border border-blue-600/25 bg-blue-600/10 dark:border-sky-400/30 dark:bg-sky-500/15"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 ${
                  isActive
                    ? "text-blue-600 dark:text-sky-400"
                    : "text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200"
                }`}
              />
              {!isCompact && <span className="relative z-10 truncate">{item.label}</span>}
              {!isCompact && item.id === "copilot" && (
                <span
                  className={`relative z-10 ml-auto h-2 w-2 rounded-full ${
                    ollamaOnline ? "bg-emerald-500" : "bg-sky-400"
                  }`}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet secondary sample trigger */}
      <div className="px-3 pt-3">
        <button
          onClick={onLoadDemo}
          disabled={loadingDemo}
          title="Load 1-Click Sample Business Data"
          className={`flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100/80 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-500/40 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-sky-400/40 dark:hover:bg-sky-500/10 dark:hover:text-sky-300 ${
            isCompact ? "px-0" : "px-3"
          }`}
        >
          <Zap className={`h-3.5 w-3.5 shrink-0 ${loadingDemo ? "animate-spin" : ""}`} />
          {!isCompact && (
            <span>{loadingDemo ? "Loading Sample..." : "Reset Sample Data"}</span>
          )}
        </button>
      </div>

      {/* Warehouse Library */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-slate-200/80 pt-3.5 dark:border-white/[0.06]">
        {!isCompact && (
          <div className="flex items-center justify-between px-4 pb-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
              Warehouse
            </span>
            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-white/5 dark:text-slate-400">
              {tables.length}
            </span>
          </div>
        )}

        <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-4">
          {tables.length === 0 ? (
            !isCompact && (
              <div className="mx-1.5 rounded-xl border border-dashed border-slate-300 p-3 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                No tables loaded yet. Click <strong>Upload Data</strong> above.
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
                  className={`group flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition ${
                    selected
                      ? "bg-slate-200/70 ring-1 ring-slate-300 dark:bg-white/[0.08] dark:ring-white/10"
                      : "hover:bg-slate-100 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${grad} font-mono text-[11px] font-bold text-white shadow-sm`}
                  >
                    {tbl.table_name.slice(0, 2).toUpperCase()}
                  </div>
                  {!isCompact && (
                    <div className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-xs font-semibold ${
                          selected
                            ? "text-blue-700 dark:text-sky-300"
                            : "text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {tbl.table_name}
                      </span>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                        <span className="tabular-nums">
                          {tbl.row_count.toLocaleString()} rows
                        </span>
                        <span>·</span>
                        <span>{tbl.health_pct}%</span>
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
    <div className="relative flex h-screen w-full overflow-hidden bg-[var(--oa-bg)] text-[var(--oa-text)] architectural-grid">
      {isDark && (
        <div
          className="pointer-events-none fixed inset-0 z-0 transition-all duration-700"
          style={{ background: VIEW_AMBIENT_DARK[activeView] }}
        />
      )}

      {/* Desktop Left Sidebar */}
      <aside
        className={`relative z-20 hidden shrink-0 p-2.5 pr-0 transition-[width] duration-300 ease-out lg:block ${
          collapsed ? "w-[84px]" : "w-[264px]"
        }`}
      >
        <div className="h-[calc(100vh-74px)] overflow-hidden rounded-2xl glass-panel">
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
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-[268px] border-r border-slate-200 bg-white dark:border-white/10 dark:bg-[#0d1018]"
            >
              <div className="flex justify-end p-3 pb-0">
                <button
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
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
      <div className="relative z-10 flex min-w-0 flex-1 flex-col p-2.5 pb-[72px]">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl glass-panel">
          {/* Top Sticky Clean Header */}
          <header className="flex shrink-0 items-center justify-between gap-1.5 border-b border-slate-200/80 px-2.5 py-2.5 dark:border-white/[0.06] sm:gap-2 sm:px-5">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              <button
                onClick={onGoHome}
                className="hidden items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:text-sky-400 sm:inline-flex"
                title="Return to Product Homepage"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Home</span>
              </button>

              <div className="hidden items-center gap-1 md:flex">
                <button
                  onClick={onBack}
                  disabled={!canGoBack}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-100 disabled:opacity-30 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                  title="Back"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={onForward}
                  disabled={!canGoForward}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-100 disabled:opacity-30 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                  title="Forward"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {tables.length > 0 && (
                <div className="flex min-w-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100/80 px-2 py-1 dark:border-white/10 dark:bg-white/[0.04] sm:px-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <select
                    value={activeMeta?.table_name || ""}
                    onChange={(e) => onSelectTable(e.target.value)}
                    aria-label="Active warehouse table"
                    className="max-w-[116px] truncate bg-transparent text-xs font-semibold text-slate-800 outline-none dark:text-slate-100 sm:max-w-[220px] [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-[#11141d] dark:[&>option]:text-white"
                  >
                    {tables.map((t) => (
                      <option key={t.table_name} value={t.table_name}>
                        {t.table_name} ({t.row_count.toLocaleString()})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Center Search */}
            <button
              onClick={onOpenCommandPalette}
              className="hidden max-w-sm flex-1 items-center gap-2 rounded-full border border-slate-200 bg-slate-100/70 px-3.5 py-1.5 text-left text-xs text-slate-500 transition hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-white/20 md:flex"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1 truncate">Search tables, jump views, or ask AI...</span>
              <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] dark:border-white/10 dark:bg-black/40">
                Ctrl+K
              </kbd>
            </button>

            {/* Right Primary Upload + Theme + Status */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                onClick={onOpenUpload}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold shadow-brand transition sm:px-3.5 ${
                  isDark
                    ? "bg-sky-400 text-slate-950 hover:bg-sky-300"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
                title="Upload your own .xlsx, .xls, or .csv file"
              >
                <UploadCloud className="h-3.5 w-3.5 shrink-0" />
                <span>Upload Data</span>
              </button>

              <button
                onClick={toggleTheme}
                aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                title={isDark ? "Light Mode" : "Dark Mode"}
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>

              <button
                onClick={() => onNavigate("copilot")}
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition xl:inline-flex ${
                  ollamaOnline
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : isDemoRuntime()
                    ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    ollamaOnline
                      ? "animate-pulse bg-emerald-500"
                      : isDemoRuntime()
                      ? "bg-blue-500 dark:bg-sky-400"
                      : "bg-amber-500"
                  }`}
                />
                <span>
                  {ollamaOnline
                    ? health?.ollama?.models[0]
                    : isDemoRuntime()
                    ? "Browser Engine"
                    : "Deterministic"}
                </span>
              </button>

              <button
                onClick={onOpenTour}
                className="hidden h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 sm:inline-flex"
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

      {/* Persistent Studio Status Dock */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 flex h-[60px] items-center justify-between border-t border-slate-200/80 bg-white/90 px-4 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#08090d]/90 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 sm:w-[260px]">
          {activeMeta ? (
            <>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${getArtworkGradient(
                  activeMeta.table_name
                )} font-mono text-[11px] font-bold text-white shadow`}
              >
                {activeMeta.table_name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {activeMeta.table_name}
                  </span>
                  <EqualizerBars
                    active={aiThinking}
                    color={isDark ? "#38BDF8" : "#2563EB"}
                    size="sm"
                  />
                </div>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {activeMeta.row_count.toLocaleString()} rows · {activeMeta.columns.length} cols
                </p>
              </div>
            </>
          ) : (
            <span className="text-xs text-slate-500">No dataset selected</span>
          )}
        </div>

        <div className="hidden max-w-md flex-1 flex-col items-center gap-1 md:flex">
          <div className="flex items-center gap-4">
            <button
              onClick={() => stepWorkspace(-1)}
              className="text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              title="Previous workspace"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              onClick={() => onNavigate("copilot")}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-bold transition ${
                isDark
                  ? "bg-white text-slate-950 hover:bg-sky-400"
                  : "bg-slate-900 text-white hover:bg-blue-600"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask Copilot
            </button>

            <button
              onClick={() => stepWorkspace(1)}
              className="text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              title="Next workspace"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex w-full items-center gap-2.5 font-mono text-[10px] text-slate-500">
            <span>HEALTH</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 dark:from-sky-400 dark:to-emerald-400"
                initial={{ width: 0 }}
                animate={{ width: `${health?.workspace?.avg_health ?? 100}%` }}
                transition={{ duration: 0.6 }}
              />
            </div>
            <span className="tabular-nums text-slate-700 dark:text-slate-300">
              {health?.workspace?.avg_health ?? 100}%
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 sm:w-[260px]">
          <span className="hidden rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 xl:inline-flex">
            {NAV_ITEMS[currentIdx]?.label}
          </span>
          {tables.length > 0 && (
            <button
              onClick={onDownloadExcel}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-500/40 hover:text-blue-600 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:border-sky-400/50 dark:hover:text-sky-300"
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
