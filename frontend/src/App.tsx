import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { api } from "./lib/api";
import type {
  HealthResponse,
  PinnedInsight,
  TableMeta,
  ToastItem,
  WorkspaceView,
} from "./types/api";
import { AppShell } from "./components/AppShell";
import { CommandPalette } from "./components/CommandPalette";
import { ToastStack } from "./components/ToastStack";
import { UploadModal } from "./components/UploadModal";
import { WelcomeModal } from "./components/WelcomeModal";
import { DashboardView } from "./views/DashboardView";
import { DataStudioView } from "./views/DataStudioView";
import { RcaView } from "./views/RcaView";
import { ForecastView } from "./views/ForecastView";
import { CopilotView } from "./views/CopilotView";
import { ExportView } from "./views/ExportView";

const TOUR_STORAGE_KEY = "open_analyst_tour_seen_v1";

export function App() {
  const [history, setHistory] = useState<WorkspaceView[]>(["dashboard"]);
  const [histIdx, setHistIdx] = useState(0);
  const activeView = history[histIdx];

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [tables, setTables] = useState<TableMeta[]>([]);
  const [activeTable, setActiveTable] = useState<string>("");
  const [pins, setPins] = useState<PinnedInsight[]>([]);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(() => {
    try {
      return !localStorage.getItem(TOUR_STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (
      title: string,
      description?: string,
      variant: ToastItem["variant"] = "info"
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const refreshWorkspace = useCallback(async () => {
    try {
      const [h, tblRes, pinRes] = await Promise.all([
        api.health(),
        api.listTables(),
        api.listPins(),
      ]);
      setHealth(h);
      setTables(tblRes.tables);
      setPins(pinRes.pins);

      setActiveTable((cur) => {
        if (cur && tblRes.tables.some((t) => t.table_name === cur)) return cur;
        if (tblRes.tables.some((t) => t.table_name === "sales_orders"))
          return "sales_orders";
        return tblRes.tables[0]?.table_name || "";
      });
    } catch (err) {
      pushToast("Backend connection error", (err as Error).message, "error");
    }
  }, [pushToast]);

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navigate = useCallback(
    (view: WorkspaceView) => {
      if (view === activeView) return;
      setHistory((prev) => [...prev.slice(0, histIdx + 1), view]);
      setHistIdx((i) => i + 1);
    },
    [activeView, histIdx]
  );

  const goBack = () => setHistIdx((i) => Math.max(0, i - 1));
  const goForward = () => setHistIdx((i) => Math.min(history.length - 1, i + 1));

  const closeTour = () => {
    setTourOpen(false);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
      // ignore storage failure
    }
  };

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      const res = await api.loadDemo();
      await refreshWorkspace();
      setActiveTable("sales_orders");
      pushToast("Demo Dataset Ready", res.message, "success");
    } catch (err) {
      pushToast("Failed to load demo data", (err as Error).message, "error");
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleDeletePin = async (pinId: string) => {
    try {
      const res = await api.deletePin(pinId);
      setPins(res.pins);
      pushToast("Removed pinned card", undefined, "info");
    } catch (err) {
      pushToast("Failed to remove pin", (err as Error).message, "error");
    }
  };

  const handleDownloadExcel = async () => {
    const fname = await api.downloadWorkbook();
    pushToast("Downloading Clean Report", fname, "success");
  };

  return (
    <>
      <AppShell
        activeView={activeView}
        onNavigate={navigate}
        canGoBack={histIdx > 0}
        canGoForward={histIdx < history.length - 1}
        onBack={goBack}
        onForward={goForward}
        health={health}
        tables={tables}
        activeTable={activeTable}
        onSelectTable={setActiveTable}
        onOpenUpload={() => setUploadOpen(true)}
        onLoadDemo={handleLoadDemo}
        loadingDemo={loadingDemo}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onOpenTour={() => setTourOpen(true)}
        onDownloadExcel={handleDownloadExcel}
        aiThinking={aiThinking}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeView === "dashboard" && (
              <DashboardView
                tables={tables}
                activeTable={activeTable}
                pins={pins}
                onDeletePin={handleDeletePin}
                onOpenUpload={() => setUploadOpen(true)}
                onLoadDemo={handleLoadDemo}
                loadingDemo={loadingDemo}
                onNavigate={navigate}
                onError={(msg) => pushToast("Dashboard notice", msg, "warning")}
              />
            )}

            {activeView === "data" && (
              <DataStudioView
                tables={tables}
                activeTable={activeTable}
                health={health}
                onSelectTable={setActiveTable}
                onRefreshWorkspace={refreshWorkspace}
                onToast={pushToast}
              />
            )}

            {activeView === "rca" && (
              <RcaView
                tables={tables}
                activeTable={activeTable}
                onError={(msg) => pushToast("Root Cause notice", msg, "warning")}
              />
            )}

            {activeView === "forecast" && (
              <ForecastView
                tables={tables}
                activeTable={activeTable}
                onError={(msg) => pushToast("Forecast notice", msg, "warning")}
              />
            )}

            {activeView === "copilot" && (
              <CopilotView
                health={health}
                hasTables={tables.length > 0}
                pendingQuestion={pendingQuestion}
                onClearPendingQuestion={() => setPendingQuestion(null)}
                onPinCreated={setPins}
                onThinkingChange={setAiThinking}
                onToast={pushToast}
              />
            )}

            {activeView === "export" && (
              <ExportView
                tables={tables}
                activeTable={activeTable}
                onToast={pushToast}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        tables={tables}
        onNavigate={navigate}
        onSelectTable={setActiveTable}
        onOpenUpload={() => setUploadOpen(true)}
        onLoadDemo={handleLoadDemo}
        onExportExcel={handleDownloadExcel}
        onOpenTour={() => setTourOpen(true)}
        onAskQuestion={(q) => {
          setPendingQuestion(q);
          navigate("copilot");
        }}
      />

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onRefreshWorkspace={refreshWorkspace}
        onSelectTable={setActiveTable}
        onViewDashboard={() => navigate("dashboard")}
        onViewDataStudio={() => navigate("data")}
        onLoadDemo={handleLoadDemo}
        onToast={pushToast}
      />

      <WelcomeModal
        open={tourOpen}
        hasTables={tables.length > 0}
        onClose={closeTour}
        onOpenUpload={() => setUploadOpen(true)}
        onLoadDemoAndStart={async () => {
          closeTour();
          await handleLoadDemo();
          navigate("dashboard");
        }}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />
    </>
  );
}

export default App;
