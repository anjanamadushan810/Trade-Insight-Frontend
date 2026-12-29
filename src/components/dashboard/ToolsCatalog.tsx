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

interface ToolAccentStyle {
  iconBox: string;
  topBar: string;
  glow: string;
  hoverText: string;
  launchHover: string;
}

const TOOL_ACCENTS: Record<string, ToolAccentStyle> = {
  "digit-pulse": {
    iconBox: "bg-[#FF5416]/14 text-[#FF5416] border-[#FF5416]/30",
    topBar: "from-[#FF5416] via-[#FB7185] to-transparent",
    glow: "rgba(255, 84, 22, 0.14)",
    hoverText: "group-hover:text-[#FF5416]",
    launchHover: "group-hover:bg-[#FF5416] group-hover:text-white group-hover:border-[#FF5416]",
  },
  "multi-strike": {
    iconBox: "bg-[#8B5CF6]/14 text-[#8B5CF6] border-[#8B5CF6]/30",
    topBar: "from-[#8B5CF6] via-[#A78BFA] to-transparent",
    glow: "rgba(139, 92, 246, 0.14)",
    hoverText: "group-hover:text-[#8B5CF6]",
    launchHover: "group-hover:bg-[#8B5CF6] group-hover:text-white group-hover:border-[#8B5CF6]",
  },
  "matrix-grid": {
    iconBox: "bg-[#EC4899]/14 text-[#EC4899] border-[#EC4899]/30",
    topBar: "from-[#EC4899] via-[#F472B6] to-transparent",
    glow: "rgba(236, 72, 153, 0.14)",
    hoverText: "group-hover:text-[#EC4899]",
    launchHover: "group-hover:bg-[#EC4899] group-hover:text-white group-hover:border-[#EC4899]",
  },
  "cloud-pilot": {
    iconBox: "bg-[#3B82F6]/14 text-[#3B82F6] border-[#3B82F6]/30",
    topBar: "from-[#3B82F6] via-[#60A5FA] to-transparent",
    glow: "rgba(59, 130, 246, 0.14)",
    hoverText: "group-hover:text-[#3B82F6]",
    launchHover: "group-hover:bg-[#3B82F6] group-hover:text-white group-hover:border-[#3B82F6]",
  },
  "digit-pad": {
    iconBox: "bg-[#06B6D4]/14 text-[#0891B2] border-[#06B6D4]/30",
    topBar: "from-[#06B6D4] via-[#22D3EE] to-transparent",
    glow: "rgba(6, 182, 212, 0.14)",
    hoverText: "group-hover:text-[#0891B2]",
    launchHover: "group-hover:bg-[#0891B2] group-hover:text-white group-hover:border-[#0891B2]",
  },
  "precision-strike": {
    iconBox: "bg-[#10B981]/14 text-[#10B981] border-[#10B981]/30",
    topBar: "from-[#10B981] via-[#34D399] to-transparent",
    glow: "rgba(16, 185, 129, 0.14)",
    hoverText: "group-hover:text-[#10B981]",
    launchHover: "group-hover:bg-[#10B981] group-hover:text-white group-hover:border-[#10B981]",
  },
  "twin-execution": {
    iconBox: "bg-[#F97316]/14 text-[#F97316] border-[#F97316]/30",
    topBar: "from-[#F97316] via-[#FB923C] to-transparent",
    glow: "rgba(249, 115, 22, 0.14)",
    hoverText: "group-hover:text-[#F97316]",
    launchHover: "group-hover:bg-[#F97316] group-hover:text-white group-hover:border-[#F97316]",
  },
  "tick-radar": {
    iconBox: "bg-[#14B8A6]/14 text-[#0D9488] border-[#14B8A6]/30",
    topBar: "from-[#14B8A6] via-[#2DD4BF] to-transparent",
    glow: "rgba(20, 184, 166, 0.14)",
    hoverText: "group-hover:text-[#0D9488]",
    launchHover: "group-hover:bg-[#0D9488] group-hover:text-white group-hover:border-[#0D9488]",
  },
  "growth-engine": {
    iconBox: "bg-[#F59E0B]/14 text-[#D97706] border-[#F59E0B]/30",
    topBar: "from-[#F59E0B] via-[#FBBF24] to-transparent",
    glow: "rgba(245, 158, 11, 0.14)",
    hoverText: "group-hover:text-[#D97706]",
    launchHover: "group-hover:bg-[#D97706] group-hover:text-white group-hover:border-[#D97706]",
  },
  "strategy-vault": {
    iconBox: "bg-[#6366F1]/14 text-[#6366F1] border-[#6366F1]/30",
    topBar: "from-[#6366F1] via-[#818CF8] to-transparent",
    glow: "rgba(99, 102, 241, 0.14)",
    hoverText: "group-hover:text-[#6366F1]",
    launchHover: "group-hover:bg-[#6366F1] group-hover:text-white group-hover:border-[#6366F1]",
  },
  "digit-pulse-pro": {
    iconBox: "bg-[#A855F7]/14 text-[#9333EA] border-[#A855F7]/30",
    topBar: "from-[#A855F7] via-[#C084FC] to-transparent",
    glow: "rgba(168, 85, 247, 0.14)",
    hoverText: "group-hover:text-[#9333EA]",
    launchHover: "group-hover:bg-[#9333EA] group-hover:text-white group-hover:border-[#9333EA]",
  },
  "precision-classic": {
    iconBox: "bg-[#22C55E]/14 text-[#16A34A] border-[#22C55E]/30",
    topBar: "from-[#22C55E] via-[#4ADE80] to-transparent",
    glow: "rgba(34, 197, 94, 0.14)",
    hoverText: "group-hover:text-[#16A34A]",
    launchHover: "group-hover:bg-[#16A34A] group-hover:text-white group-hover:border-[#16A34A]",
  },
};

const DEFAULT_ACCENT: ToolAccentStyle = {
  iconBox: "bg-[#FF5416]/14 text-[#FF5416] border-[#FF5416]/30",
  topBar: "from-[#FF5416] via-[#FF7A45] to-transparent",
  glow: "rgba(255, 84, 22, 0.14)",
  hoverText: "group-hover:text-[#FF5416]",
  launchHover: "group-hover:bg-[#FF5416] group-hover:text-white group-hover:border-[#FF5416]",
};

function getBadgeStyle(badge: string): { pill: string; dot: string } {
  const b = badge.toUpperCase();
  if (b === "POPULAR" || b === "HOT" || b === "ON FIRE") {
    return {
      pill: "border-[#FF5416]/30 bg-[#FF5416]/12 text-[#FF5416]",
      dot: "bg-[#FF5416]",
    };
  }
  if (b === "PRO" || b === "TOP PICK") {
    return {
      pill: "border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#D97706]",
      dot: "bg-[#F59E0B]",
    };
  }
  if (b === "NEW" || b === "AI" || b === "9 MODES") {
    return {
      pill: "border-[#A855F7]/30 bg-[#A855F7]/12 text-[#A855F7]",
      dot: "bg-[#A855F7]",
    };
  }
  if (b === "CLOUD" || b === "MULTI") {
    return {
      pill: "border-[#3B82F6]/30 bg-[#3B82F6]/12 text-[#3B82F6]",
      dot: "bg-[#3B82F6]",
    };
  }
  return {
    pill: "border-[#10B981]/30 bg-[#10B981]/12 text-[#10B981]",
    dot: "bg-[#10B981]",
  };
}

function getRiskMeta(riskLevel: string): { label: string; dot: string } {
  const r = riskLevel.toLowerCase();
  if (r === "low") return { label: "Low Risk", dot: "bg-[#22C55E]" };
  if (r === "high") return { label: "High Yield", dot: "bg-[#FF5416]" };
  return { label: "Balanced", dot: "bg-[#F59E0B]" };
}

const CATEGORIES = [
  { key: "all", label: "All Bots" },
  { key: "analyzers", label: "Digit Analyzers" },
  { key: "multi-market", label: "Multi-Market" },
  { key: "auto-traders", label: "Auto-Traders" },
  { key: "accumulators", label: "Accumulators" },
];

export function ToolsCatalog({
  tools,
  hideTitle = false,
}: {
  tools: BotCatalogItem[];
  hideTitle?: boolean;
}) {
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
      <div
        className={`flex flex-col gap-3 sm:flex-row sm:items-end ${
          hideTitle ? "sm:justify-end" : "sm:justify-between"
        }`}
      >
        {!hideTitle && (
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">
                Deriv Trading Bots &amp; Analysis Tools
              </h2>
              <span className="rounded-full bg-[#FF5416]/15 px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#FF5416]">
                {tools.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--ti-text-secondary)]">
              Ready-to-run algorithmic bots and digit analyzers — zero downloads, instant execution.
            </p>
          </div>
        )}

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
                  ? "bg-[#FF5416]/15 text-[#FF5416]"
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
                  ? "bg-[#FF5416]/15 text-[#FF5416]"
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
              className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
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

      {/* Bot Cards Grid / List */}
      {filtered.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-2xl border p-8 text-center"
          style={{
            backgroundColor: "var(--ti-bg-surface)",
            borderColor: "var(--ti-border-subtle)",
          }}
        >
          <p className="text-sm font-bold text-[var(--ti-text-primary)]">
            No tools matched &ldquo;{query}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory("all");
              setQuery("");
            }}
            className="mt-3 rounded-xl bg-[#FF5416]/15 px-3.5 py-1.5 text-xs font-bold text-[#FF5416] hover:bg-[#FF5416]/25 transition"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          className={
            viewMode === "grid"
              ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              : "flex flex-col gap-2.5"
          }
        >
          {filtered.map((tool) => {
            const Icon = ICON_MAP[tool.icon_key] ?? Radar;
            const accent = TOOL_ACCENTS[tool.slug] ?? DEFAULT_ACCENT;
            const badgeStyle = tool.badge ? getBadgeStyle(tool.badge) : null;
            const risk = getRiskMeta(tool.risk_level);

            return (
              <Link
                key={tool.slug}
                href={tool.route}
                className={`group relative overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-1 hover:border-[#FF5416]/45 ${
                  viewMode === "grid"
                    ? "flex flex-col justify-between p-4"
                    : "flex items-center justify-between gap-4 px-4 py-3.5"
                }`}
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                {/* Top Signature Accent Hairline */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r opacity-75 transition-opacity group-hover:opacity-100 ${accent.topBar}`}
                />

                {/* Subtle Radial Hover Aura */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
                  style={{ backgroundColor: accent.glow }}
                />

                {/* Top & Body Content */}
                <div
                  className={
                    viewMode === "grid"
                      ? "relative z-10 space-y-3"
                      : "relative z-10 flex items-center gap-3.5 min-w-0"
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 ${accent.iconBox}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    {viewMode === "grid" && tool.badge && badgeStyle && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeStyle.pill}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${badgeStyle.dot}`} />
                        {tool.badge}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3
                        className={`truncate text-[14.5px] font-extrabold tracking-tight text-[var(--ti-text-primary)] transition-colors ${accent.hoverText}`}
                      >
                        {tool.name}
                      </h3>
                      {viewMode === "list" && tool.badge && badgeStyle && (
                        <span
                          className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${badgeStyle.pill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${badgeStyle.dot}`} />
                          {tool.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ti-text-secondary)]">
                      {tool.tagline}
                    </p>
                  </div>
                </div>

                {/* Card Footer Strip (Salora-inspired clean divider + metadata + interactive Launch pill) */}
                <div
                  className={
                    viewMode === "grid"
                      ? "relative z-10 mt-4 flex items-center justify-between gap-2 border-t pt-3"
                      : "relative z-10 flex shrink-0 items-center gap-3"
                  }
                  style={
                    viewMode === "grid"
                      ? { borderColor: "var(--ti-border-subtle)" }
                      : undefined
                  }
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold text-[var(--ti-text-secondary)]"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      {tool.contract_type}
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1 text-[10.5px] font-medium text-[var(--ti-text-muted)] truncate">
                      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${risk.dot}`} />
                      <span>{risk.label}</span>
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold text-[var(--ti-text-primary)] transition-all ${accent.launchHover}`}
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <span>Launch</span>
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
