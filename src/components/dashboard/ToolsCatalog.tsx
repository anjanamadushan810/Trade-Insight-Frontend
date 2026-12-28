"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Cloud,
  Crosshair,
  GitFork,
  Grid3X3,
  Keyboard,
  Layers,
  LayoutGrid,
  List,
  Radar,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import type { BotCatalogItem } from "@/types/platform";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  radar: Radar,
  layers: Layers,
  grid: Grid3X3,
  cloud: Cloud,
  keypad: Keyboard,
  crosshair: Crosshair,
  split: GitFork,
  activity: Activity,
  "trending-up": TrendingUp,
  shield: ShieldCheck,
  sparkles: Sparkles,
  target: Target,
};

// Curated distinct icon accents per tool so the grid feels crisp, scannable, and lively
const TOOL_ACCENTS: Record<string, { box: string; cta: string }> = {
  "digit-pulse": { box: "bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/20", cta: "text-rose-600 dark:text-rose-400" },
  "multi-strike": { box: "bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/20", cta: "text-violet-600 dark:text-violet-400" },
  "matrix-grid": { box: "bg-fuchsia-500/12 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-500/20", cta: "text-fuchsia-600 dark:text-fuchsia-400" },
  "cloud-pilot": { box: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/20", cta: "text-indigo-600 dark:text-indigo-400" },
  "digit-pad": { box: "bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 border-cyan-500/20", cta: "text-cyan-600 dark:text-cyan-400" },
  "precision-strike": { box: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", cta: "text-emerald-600 dark:text-emerald-400" },
  "twin-execution": { box: "bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/20", cta: "text-slate-700 dark:text-slate-300" },
  "tick-radar": { box: "bg-teal-500/12 text-teal-600 dark:text-teal-400 border-teal-500/20", cta: "text-teal-600 dark:text-teal-400" },
  "growth-engine": { box: "bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20", cta: "text-amber-600 dark:text-amber-400" },
  "strategy-vault": { box: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/20", cta: "text-indigo-600 dark:text-indigo-400" },
  "digit-pulse-pro": { box: "bg-purple-500/12 text-purple-600 dark:text-purple-400 border-purple-500/20", cta: "text-purple-600 dark:text-purple-400" },
  "precision-classic": { box: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", cta: "text-emerald-600 dark:text-emerald-400" },
};

const CATEGORIES = [
  { key: "all", label: "All Bots" },
  { key: "analyzers", label: "Digit Analyzers" },
  { key: "multi-market", label: "Multi-Market" },
  { key: "auto-traders", label: "Auto-Traders" },
  { key: "accumulators", label: "Accumulators" },
];

export function ToolsCatalog({ tools }: { tools: BotCatalogItem[] }) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter((tool) => {
      const catMatch = category === "all" || tool.category === category;
      const qMatch =
        !q ||
        tool.name.toLowerCase().includes(q) ||
        tool.tagline.toLowerCase().includes(q) ||
        tool.contract_type.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [tools, category, query]);

  return (
    <section id="tools-catalog" className="scroll-mt-20 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">
            Deriv Trading Bots &amp; Analysis Tools
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ti-text-secondary)]">
            {tools.length} ready-to-run bots and digit analyzers — zero downloads, instant execution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-2 rounded-xl border px-3 py-1.5"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-surface)",
            }}
          >
            <Search className="h-3.5 w-3.5 text-[var(--ti-text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter tools..."
              className="w-36 bg-transparent text-xs outline-none placeholder:text-[var(--ti-text-muted)] sm:w-44"
            />
          </div>

          <div
            className="flex items-center rounded-xl border p-0.5"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-surface)",
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`rounded-lg p-1.5 transition ${
                viewMode === "grid"
                  ? "bg-[#FF5416]/15 text-[#FF6B35]"
                  : "text-[var(--ti-text-muted)]"
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`rounded-lg p-1.5 transition ${
                viewMode === "list"
                  ? "bg-[#FF5416]/15 text-[#FF6B35]"
                  : "text-[var(--ti-text-muted)]"
              }`}
              aria-label="List view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => {
          const active = category === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategory(cat.key)}
              className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
                active
                  ? "border-[#FF5416] bg-gradient-to-r from-[#FF5416] to-[#DC2626] text-white shadow-[0_6px_18px_-4px_rgba(255,84,22,0.5)]"
                  : "hover:border-[#FF5416]/40 text-[var(--ti-text-secondary)]"
              }`}
              style={
                active
                  ? undefined
                  : {
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }
              }
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Bot Cards Grid */}
      <div
        className={
          viewMode === "grid"
            ? "grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            : "flex flex-col gap-2.5"
        }
      >
        {filtered.map((tool) => {
          const Icon = ICON_MAP[tool.icon_key] ?? Radar;
          const accent = TOOL_ACCENTS[tool.slug] ?? {
            box: "bg-[#FF5416]/12 text-[#FF6B35] border-[#FF5416]/25",
            cta: "text-[#FF6B35]",
          };
          return (
            <Link
              key={tool.slug}
              href={tool.route}
              className={`group relative flex rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:border-[#FF5416]/50 ${
                viewMode === "grid" ? "flex-col justify-between gap-4" : "items-center justify-between gap-4"
              }`}
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className={viewMode === "grid" ? "space-y-3" : "flex items-center gap-3.5 min-w-0"}>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${accent.box}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  {viewMode === "grid" && tool.badge && (
                    <span
                      className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--ti-text-secondary)]"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      {tool.badge}
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold tracking-tight group-hover:text-[#FF6B35] transition-colors">
                    {tool.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ti-text-secondary)]">
                    {tool.tagline}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-semibold text-[var(--ti-text-secondary)]"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    {tool.contract_type}
                  </span>
                </div>

                <span className={`inline-flex items-center gap-1 text-xs font-bold ${accent.cta}`}>
                  <span>Launch</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
