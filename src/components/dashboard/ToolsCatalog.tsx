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

const CATEGORIES = [
  { key: "all", label: "All Tools" },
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
    <section id="tools-catalog" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">
            Trading Bots &amp; Quantitative Analyzers
          </h2>
          <p className="mt-1 text-xs text-[var(--ti-text-secondary)]">
            {tools.length} modular workspaces powered by Trade Insight&apos;s shared Deriv execution engine.
          </p>
        </div>

        {/* Search + Grid/List Toggle */}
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
              placeholder="Search bots..."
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
                  ? "bg-emerald-500/15 text-emerald-500"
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
                  ? "bg-emerald-500/15 text-emerald-500"
                  : "text-[var(--ti-text-muted)]"
              }`}
              aria-label="List view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => {
          const active = category === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategory(cat.key)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-500"
                  : "hover:border-emerald-500/30 text-[var(--ti-text-secondary)]"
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

      {/* Bot Tiles */}
      <div
        className={
          viewMode === "grid"
            ? "grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            : "flex flex-col gap-2.5"
        }
      >
        {filtered.map((tool) => {
          const Icon = ICON_MAP[tool.icon_key] ?? Radar;
          return (
            <Link
              key={tool.slug}
              href={tool.route}
              className={`group relative flex rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:border-emerald-500/45 ${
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
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500 transition group-hover:bg-emerald-500/20">
                    <Icon className="h-5 w-5" />
                  </div>
                  {viewMode === "grid" && tool.badge && (
                    <span className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-500">
                      {tool.badge}
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-bold tracking-tight group-hover:text-emerald-500 transition-colors">
                      {tool.name}
                    </h3>
                  </div>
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
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      tool.risk_level === "low"
                        ? "bg-emerald-500/10 text-emerald-500"
                        : tool.risk_level === "high"
                        ? "bg-rose-500/10 text-rose-500"
                        : "bg-amber-500/10 text-amber-500"
                    }`}
                  >
                    {tool.risk_level}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-500">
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
