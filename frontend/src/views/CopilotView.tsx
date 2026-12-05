import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  Check,
  Code2,
  Copy,
  Pin,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { api } from "../lib/api";
import { buildCopilotChartOption } from "../lib/charts";
import { useTheme } from "../lib/theme";
import type { CopilotResponse, HealthResponse, PinnedInsight } from "../types/api";
import { EChartBox } from "../components/EChartBox";
import { EqualizerBars } from "../components/EqualizerBars";
import { SpotlightCard } from "../components/SpotlightCard";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: CopilotResponse;
  pinned?: boolean;
}

interface CopilotViewProps {
  health: HealthResponse | null;
  hasTables: boolean;
  pendingQuestion: string | null;
  onClearPendingQuestion: () => void;
  onPinCreated: (pins: PinnedInsight[]) => void;
  onThinkingChange: (thinking: boolean) => void;
  onToast: (
    title: string,
    description?: string,
    variant?: "success" | "error" | "info" | "warning"
  ) => void;
}

const SUGGESTIONS = [
  "Which regions missed their revenue target in 2026-11?",
  "Compare total revenue by category and sales channel",
  "Show monthly net revenue trend",
  "Top 5 products by total net revenue",
];

export function CopilotView({
  health,
  hasTables,
  pendingQuestion,
  onClearPendingQuestion,
  onPinCreated,
  onThinkingChange,
  onToast,
}: CopilotViewProps) {
  const { isDark } = useTheme();
  const models = health?.ollama?.models || [];
  const ollamaReady = Boolean(health?.ollama?.online && models.length > 0);

  const [useOllama, setUseOllama] = useState(ollamaReady);
  const [selectedModel, setSelectedModel] = useState(
    health?.ollama?.default_model || models[0] || "qwen2.5-coder:3b"
  );
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openSqlMap, setOpenSqlMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (ollamaReady) {
      setUseOllama(true);
      if (models.length && !models.includes(selectedModel)) {
        setSelectedModel(models[0]);
      }
    }
  }, [ollamaReady]);

  const ask = async (q: string) => {
    const clean = q.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    onThinkingChange(true);

    try {
      const res = await api.askCopilot({
        question: clean,
        model: selectedModel,
        use_ollama: useOllama,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.answer_text,
          response: res,
        },
      ]);
    } catch (err) {
      onToast("Copilot error", (err as Error).message, "error");
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: `Unable to execute query: ${(err as Error).message}`,
        },
      ]);
    } finally {
      setLoading(false);
      onThinkingChange(false);
    }
  };

  useEffect(() => {
    if (pendingQuestion) {
      const q = pendingQuestion;
      onClearPendingQuestion();
      ask(q);
    }
  }, [pendingQuestion]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(input);
  };

  const handlePin = async (msgId: string, resp: CopilotResponse) => {
    try {
      const created = await api.createPin({
        label: `${resp.mode} · ${resp.question.slice(0, 60)}`,
        mode: resp.mode,
        answer_text: resp.answer_text,
        sql_used: resp.sql_used,
        chart_type: resp.chart_type,
        x_col: resp.x_col,
        y_col: resp.y_col,
        columns: resp.columns,
        rows: resp.rows,
      });
      onPinCreated(created.pins);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, pinned: true } : m))
      );
      onToast(
        "Pinned to Executive Pulse",
        "Card added to your Executive Dashboard.",
        "success"
      );
    } catch (err) {
      onToast("Pin failed", (err as Error).message, "error");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Model Bar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-600/25 bg-indigo-600/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:border-violet-400/30 dark:bg-violet-500/10 dark:text-violet-300">
            <Sparkles className="h-3.5 w-3.5" /> Local Ollama Text-to-SQL + sqlglot Firewall
          </div>
          <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            AI SQL Copilot
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Ask natural-language questions over DuckDB. Every query is AST-validated as read-only and
            verified against exact query numbers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white/90 p-2 shadow-sm dark:border-white/10 dark:bg-white/[0.03]">
          <label className="flex cursor-pointer items-center gap-2 px-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={useOllama}
              onChange={(e) => setUseOllama(e.target.checked)}
              className="accent-blue-600 dark:accent-sky-400"
            />
            <span>Ollama Mode</span>
          </label>

          {models.length > 0 ? (
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              disabled={!useOllama}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-blue-700 outline-none disabled:opacity-40 dark:border-white/10 dark:bg-black/50 dark:text-sky-300 [&>option]:bg-white dark:[&>option]:bg-[#11141d]"
            >
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          ) : (
            <span className="rounded-xl bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Deterministic Mode (Ollama offline)
            </span>
          )}
        </div>
      </motion.div>

      {/* Suggestion Chips */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => ask(s)}
            disabled={!hasTables || loading}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-700 disabled:opacity-40 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-sky-400/50 dark:hover:bg-sky-500/15 dark:hover:text-white"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Chat Stream */}
      <div className="space-y-4 pb-6">
        {messages.length === 0 && (
          <SpotlightCard
            className="p-10 text-center"
            accentColor="rgba(59, 130, 246, 0.14)"
          >
            <Bot className="mx-auto h-10 w-10 text-blue-600 dark:text-sky-400" />
            <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
              {hasTables
                ? "Ready to Query Your DuckDB Warehouse"
                : "Load Data to Start Asking Questions"}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Click a prompt above or ask your own question below. Responses combine plain-English
              insight, verified DuckDB SQL, and auto-selected ECharts visualizations.
            </p>
          </SpotlightCard>
        )}

        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-blue-700 ring-1 ring-blue-600/25 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-500/30">
                <Bot className="h-4 w-4" />
              </div>
            )}

            {msg.role === "user" ? (
              <div className="flex max-w-2xl items-center gap-2.5 rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-brand dark:bg-sky-400 dark:text-slate-950">
                <span>{msg.text}</span>
                <User className="h-4 w-4 shrink-0 opacity-75" />
              </div>
            ) : (
              <SpotlightCard
                className="w-full max-w-4xl p-5"
                accentColor="rgba(59, 130, 246, 0.14)"
              >
                {msg.response ? (
                  <div className="space-y-4">
                    {/* Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-indigo-600/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:bg-violet-500/15 dark:text-violet-300">
                          {msg.response.mode}
                        </span>
                        {msg.response.verification_note && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <ShieldCheck className="h-3 w-3" />
                            {msg.response.verification_note}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {msg.response.sql_used && (
                          <button
                            onClick={() =>
                              setOpenSqlMap((p) => ({ ...p, [msg.id]: !p[msg.id] }))
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                          >
                            <Code2 className="h-3 w-3" />
                            {openSqlMap[msg.id] ? "Hide SQL" : "View SQL"}
                          </button>
                        )}
                        <button
                          onClick={() => handlePin(msg.id, msg.response!)}
                          disabled={msg.pinned}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                            msg.pinned
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : isDark
                              ? "bg-white text-slate-950 hover:bg-sky-300"
                              : "bg-slate-900 text-white hover:bg-blue-600"
                          }`}
                        >
                          {msg.pinned ? (
                            <>
                              <Check className="h-3 w-3" /> Pinned
                            </>
                          ) : (
                            <>
                              <Pin className="h-3 w-3" /> Pin to Dashboard
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Warnings */}
                    {msg.response.warnings.map((w, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
                      >
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{w}</span>
                      </div>
                    ))}

                    {/* Answer text */}
                    <p
                      className="text-sm leading-relaxed text-slate-700 dark:text-slate-200"
                      dangerouslySetInnerHTML={{
                        __html: msg.response.answer_text
                          .replace(
                            /\*\*(.*?)\*\*/g,
                            "<strong class='text-slate-900 dark:text-white'>$1</strong>"
                          )
                          .replace(
                            /`(.*?)`/g,
                            "<code class='rounded bg-slate-100 px-1 font-mono text-xs text-blue-700 dark:bg-white/10 dark:text-sky-300'>$1</code>"
                          ),
                      }}
                    />

                    {/* SQL viewer */}
                    {openSqlMap[msg.id] && msg.response.sql_used && (
                      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 dark:border-white/10 dark:bg-black/70">
                        <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.03] px-3.5 py-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Verified Read-Only DuckDB SQL
                          </span>
                          <button
                            onClick={() => {
                              navigator.clipboard?.writeText(msg.response!.sql_used || "");
                              setCopiedId(msg.id);
                              setTimeout(() => setCopiedId(null), 1500);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-slate-200 hover:bg-white/20"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-400" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="whitespace-pre-wrap break-words p-3.5 font-mono text-xs leading-relaxed text-sky-300">
                          {msg.response.sql_used}
                        </pre>
                      </div>
                    )}

                    {/* Auto-chart */}
                    {msg.response.rows.length > 0 &&
                      (msg.response.chart_type === "bar" ||
                        msg.response.chart_type === "line") &&
                      msg.response.x_col &&
                      msg.response.y_col && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-black/30">
                          <EChartBox
                            height={260}
                            option={buildCopilotChartOption(
                              msg.response.rows,
                              msg.response.chart_type,
                              msg.response.x_col,
                              msg.response.y_col,
                              isDark
                            )}
                          />
                        </div>
                      )}

                    {/* Result Data Table */}
                    {msg.response.rows.length > 0 && (
                      <div className="max-h-64 overflow-auto rounded-xl border border-slate-200 dark:border-white/[0.07]">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 bg-slate-100 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-[#141722] dark:text-slate-400">
                            <tr>
                              {msg.response.columns.map((c) => (
                                <th key={c} className="whitespace-nowrap px-3 py-2">
                                  {c}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                            {msg.response.rows.map((r, rIdx) => (
                              <tr
                                key={rIdx}
                                className="hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                              >
                                {msg.response!.columns.map((c) => {
                                  const raw = r[c];
                                  let cell = "—";
                                  if (raw !== null && raw !== undefined) {
                                    if (typeof raw === "number" && Number.isFinite(raw)) {
                                      cell = Number.isInteger(raw)
                                        ? raw.toLocaleString("en-US")
                                        : raw.toLocaleString("en-US", {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2,
                                          });
                                    } else {
                                      cell = String(raw);
                                    }
                                  }
                                  return (
                                    <td
                                      key={c}
                                      className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-700 dark:text-slate-200"
                                    >
                                      {cell}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-600 dark:text-slate-300">{msg.text}</p>
                )}
              </SpotlightCard>
            )}
          </motion.div>
        ))}

        {loading && (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600/15 text-blue-700 dark:bg-sky-500/20 dark:text-sky-300">
              <Bot className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
              <EqualizerBars active color="#38BDF8" size="sm" />
              <span>Synthesizing verified DuckDB SQL...</span>
            </div>
          </div>
        )}
      </div>

      {/* Prompt Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-card backdrop-blur-xl dark:border-white/15 dark:bg-[#10131c]/95"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!hasTables || loading}
          placeholder={
            hasTables
              ? "Ask your warehouse anything in plain English..."
              : "Load a dataset in Data Studio first..."
          }
          className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-white dark:placeholder-slate-500"
        />
        <button
          type="submit"
          disabled={!hasTables || loading || !input.trim()}
          className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold shadow-brand transition disabled:opacity-40 ${
            isDark
              ? "bg-sky-400 text-slate-950 hover:bg-sky-300"
              : "bg-blue-600 text-white hover:bg-blue-700"
          }`}
        >
          <Send className="h-3.5 w-3.5" />
          Run Query
        </button>
      </form>
    </div>
  );
}
