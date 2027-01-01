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
  surfaceWash: string;
  cardBorder: string;
  cardHover: string;
  footerTint: string;
  waveStroke: string;
  hoverText: string;
  launchBtn: string;
}

const TOOL_ACCENTS: Record<string, ToolAccentStyle> = {
  "digit-pulse": {
    iconBox:
      "bg-gradient-to-br from-[#FF5416] to-[#E11D48] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(255,84,22,0.45)]",
    topBar: "from-[#FF5416] via-[#FB7185] to-transparent",
    glow: "rgba(255, 84, 22, 0.25)",
    surfaceWash:
      "linear-gradient(145deg, rgba(255, 84, 22, 0.16) 0%, rgba(255, 84, 22, 0.06) 52%, rgba(225, 29, 72, 0.12) 100%)",
    cardBorder: "border-[#FF5416]/35",
    cardHover: "hover:border-[#FF5416]/70 hover:shadow-[0_14px_30px_-12px_rgba(255,84,22,0.28)]",
    footerTint: "rgba(255, 84, 22, 0.18)",
    waveStroke: "#FF5416",
    hoverText: "group-hover:text-[#FF5416]",
    launchBtn:
      "border-[#FF5416]/30 bg-[#FF5416]/12 text-[#FF5416] group-hover:border-[#FF5416] group-hover:bg-[#FF5416] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(255,84,22,0.5)]",
  },
  "multi-strike": {
    iconBox:
      "bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(139,92,246,0.45)]",
    topBar: "from-[#8B5CF6] via-[#A78BFA] to-transparent",
    glow: "rgba(139, 92, 246, 0.25)",
    surfaceWash:
      "linear-gradient(145deg, rgba(139, 92, 246, 0.16) 0%, rgba(139, 92, 246, 0.06) 52%, rgba(99, 102, 241, 0.12) 100%)",
    cardBorder: "border-[#8B5CF6]/35",
    cardHover: "hover:border-[#8B5CF6]/70 hover:shadow-[0_14px_30px_-12px_rgba(139,92,246,0.28)]",
    footerTint: "rgba(139, 92, 246, 0.18)",
    waveStroke: "#8B5CF6",
    hoverText: "group-hover:text-[#7C3AED]",
    launchBtn:
      "border-[#8B5CF6]/30 bg-[#8B5CF6]/12 text-[#7C3AED] group-hover:border-[#8B5CF6] group-hover:bg-[#8B5CF6] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(139,92,246,0.5)]",
  },
  "matrix-grid": {
    iconBox:
      "bg-gradient-to-br from-[#EC4899] to-[#BE185D] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(236,72,153,0.45)]",
    topBar: "from-[#EC4899] via-[#F472B6] to-transparent",
    glow: "rgba(236, 72, 153, 0.25)",
    surfaceWash:
      "linear-gradient(145deg, rgba(236, 72, 153, 0.16) 0%, rgba(236, 72, 153, 0.06) 52%, rgba(190, 24, 93, 0.12) 100%)",
    cardBorder: "border-[#EC4899]/35",
    cardHover: "hover:border-[#EC4899]/70 hover:shadow-[0_14px_30px_-12px_rgba(236,72,153,0.28)]",
    footerTint: "rgba(236, 72, 153, 0.18)",
    waveStroke: "#EC4899",
    hoverText: "group-hover:text-[#DB2777]",
    launchBtn:
      "border-[#EC4899]/30 bg-[#EC4899]/12 text-[#DB2777] group-hover:border-[#EC4899] group-hover:bg-[#EC4899] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(236,72,153,0.5)]",
  },
  "digit-pad": {
    iconBox:
      "bg-gradient-to-br from-[#06B6D4] to-[#0284C7] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(6,182,212,0.45)]",
    topBar: "from-[#06B6D4] via-[#22D3EE] to-transparent",
    glow: "rgba(6, 182, 212, 0.25)",
    surfaceWash:
      "linear-gradient(145deg, rgba(6, 182, 212, 0.16) 0%, rgba(6, 182, 212, 0.06) 52%, rgba(2, 132, 199, 0.12) 100%)",
    cardBorder: "border-[#06B6D4]/35",
    cardHover: "hover:border-[#06B6D4]/70 hover:shadow-[0_14px_30px_-12px_rgba(6,182,212,0.28)]",
    footerTint: "rgba(6, 182, 212, 0.18)",
    waveStroke: "#06B6D4",
    hoverText: "group-hover:text-[#0891B2]",
    launchBtn:
      "border-[#06B6D4]/30 bg-[#06B6D4]/12 text-[#0891B2] group-hover:border-[#0891B2] group-hover:bg-[#0891B2] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(6,182,212,0.5)]",
  },
  "precision-strike": {
    iconBox:
      "bg-gradient-to-br from-[#10B981] to-[#059669] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(16,185,129,0.45)]",
    topBar: "from-[#10B981] via-[#34D399] to-transparent",
    glow: "rgba(16, 185, 129, 0.25)",
    surfaceWash:
      "linear-gradient(145deg, rgba(16, 185, 129, 0.16) 0%, rgba(16, 185, 129, 0.06) 52%, rgba(5, 150, 105, 0.12) 100%)",
    cardBorder: "border-[#10B981]/35",
    cardHover: "hover:border-[#10B981]/70 hover:shadow-[0_14px_30px_-12px_rgba(16,185,129,0.28)]",
    footerTint: "rgba(16, 185, 129, 0.18)",
    waveStroke: "#10B981",
    hoverText: "group-hover:text-[#059669]",
    launchBtn:
      "border-[#10B981]/30 bg-[#10B981]/12 text-[#059669] group-hover:border-[#10B981] group-hover:bg-[#10B981] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(16,185,129,0.5)]",
  },
  "twin-execution": {
    iconBox:
      "bg-gradient-to-br from-[#F97316] to-[#DC2626] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(249,115,22,0.45)]",
    topBar: "from-[#F97316] via-[#FB923C] to-transparent",
    glow: "rgba(249, 115, 22, 0.25)",
    surfaceWash:
      "linear-gradient(145deg, rgba(249, 115, 22, 0.16) 0%, rgba(249, 115, 22, 0.06) 52%, rgba(220, 38, 38, 0.11) 100%)",
    cardBorder: "border-[#F97316]/35",
    cardHover: "hover:border-[#F97316]/70 hover:shadow-[0_14px_30px_-12px_rgba(249,115,22,0.28)]",
    footerTint: "rgba(249, 115, 22, 0.18)",
    waveStroke: "#F97316",
    hoverText: "group-hover:text-[#EA580C]",
    launchBtn:
      "border-[#F97316]/30 bg-[#F97316]/12 text-[#EA580C] group-hover:border-[#F97316] group-hover:bg-[#F97316] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(249,115,22,0.5)]",
  },
  "growth-engine": {
    iconBox:
      "bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(245,158,11,0.45)]",
    topBar: "from-[#F59E0B] via-[#FBBF24] to-transparent",
    glow: "rgba(245, 158, 11, 0.26)",
    surfaceWash:
      "linear-gradient(145deg, rgba(245, 158, 11, 0.17) 0%, rgba(245, 158, 11, 0.06) 52%, rgba(217, 119, 6, 0.12) 100%)",
    cardBorder: "border-[#F59E0B]/40",
    cardHover: "hover:border-[#F59E0B]/70 hover:shadow-[0_14px_30px_-12px_rgba(245,158,11,0.28)]",
    footerTint: "rgba(245, 158, 11, 0.2)",
    waveStroke: "#F59E0B",
    hoverText: "group-hover:text-[#D97706]",
    launchBtn:
      "border-[#F59E0B]/30 bg-[#F59E0B]/12 text-[#D97706] group-hover:border-[#D97706] group-hover:bg-[#D97706] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(245,158,11,0.5)]",
  },
  "strategy-vault": {
    iconBox:
      "bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(79,70,229,0.45)]",
    topBar: "from-[#4F46E5] via-[#818CF8] to-transparent",
    glow: "rgba(99, 102, 241, 0.25)",
    surfaceWash:
      "linear-gradient(145deg, rgba(79, 70, 229, 0.15) 0%, rgba(99, 102, 241, 0.06) 52%, rgba(124, 58, 237, 0.12) 100%)",
    cardBorder: "border-[#6366F1]/35",
    cardHover: "hover:border-[#6366F1]/70 hover:shadow-[0_14px_30px_-12px_rgba(99,102,241,0.28)]",
    footerTint: "rgba(99, 102, 241, 0.18)",
    waveStroke: "#6366F1",
    hoverText: "group-hover:text-[#4F46E5]",
    launchBtn:
      "border-[#6366F1]/30 bg-[#6366F1]/12 text-[#4F46E5] group-hover:border-[#6366F1] group-hover:bg-[#6366F1] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(99,102,241,0.5)]",
  },
  "precision-classic": {
    iconBox:
      "bg-gradient-to-br from-[#22C55E] to-[#15803D] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(34,197,94,0.45)]",
    topBar: "from-[#22C55E] via-[#4ADE80] to-transparent",
    glow: "rgba(34, 197, 94, 0.25)",
    surfaceWash:
      "linear-gradient(145deg, rgba(34, 197, 94, 0.16) 0%, rgba(34, 197, 94, 0.06) 52%, rgba(21, 128, 61, 0.12) 100%)",
    cardBorder: "border-[#22C55E]/35",
    cardHover: "hover:border-[#22C55E]/70 hover:shadow-[0_14px_30px_-12px_rgba(34,197,94,0.28)]",
    footerTint: "rgba(34, 197, 94, 0.18)",
    waveStroke: "#16A34A",
    hoverText: "group-hover:text-[#16A34A]",
    launchBtn:
      "border-[#16A34A]/30 bg-[#16A34A]/12 text-[#16A34A] group-hover:border-[#16A34A] group-hover:bg-[#16A34A] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(22,163,74,0.5)]",
  },
};

const DEFAULT_ACCENT: ToolAccentStyle = {
  iconBox:
    "bg-gradient-to-br from-[#FF5416] to-[#DC2626] text-white border-transparent shadow-[0_8px_18px_-4px_rgba(255,84,22,0.45)]",
  topBar: "from-[#FF5416] via-[#FF7A45] to-transparent",
  glow: "rgba(255, 84, 22, 0.25)",
  surfaceWash:
    "linear-gradient(145deg, rgba(255, 84, 22, 0.16) 0%, rgba(255, 84, 22, 0.06) 52%, rgba(220, 38, 38, 0.11) 100%)",
  cardBorder: "border-[#FF5416]/35",
  cardHover: "hover:border-[#FF5416]/70 hover:shadow-[0_14px_30px_-12px_rgba(255,84,22,0.28)]",
  footerTint: "rgba(255, 84, 22, 0.18)",
  waveStroke: "#FF5416",
  hoverText: "group-hover:text-[#FF5416]",
  launchBtn:
    "border-[#FF5416]/30 bg-[#FF5416]/12 text-[#FF5416] group-hover:border-[#FF5416] group-hover:bg-[#FF5416] group-hover:text-white group-hover:shadow-[0_6px_14px_-4px_rgba(255,84,22,0.5)]",
};

function getBadgeStyle(badge: string): { pill: string; dot: string } {
  const b = badge.toUpperCase();
  if (b === "POPULAR" || b === "HOT" || b === "ON FIRE") {
    return {
      pill: "border-transparent bg-gradient-to-r from-[#FF5416] to-[#E11D48] text-white shadow-[0_3px_10px_-2px_rgba(255,84,22,0.45)]",
      dot: "bg-white",
    };
  }
  if (b === "PRO" || b === "TOP PICK") {
    return {
      pill: "border-transparent bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white shadow-[0_3px_10px_-2px_rgba(245,158,11,0.45)]",
      dot: "bg-white",
    };
  }
  if (b === "NEW" || b === "AI" || b === "9 MODES") {
    return {
      pill: "border-transparent bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white shadow-[0_3px_10px_-2px_rgba(139,92,246,0.45)]",
      dot: "bg-white",
    };
  }
  if (b === "CLOUD" || b === "MULTI") {
    return {
      pill: "border-transparent bg-gradient-to-r from-[#06B6D4] to-[#0284C7] text-white shadow-[0_3px_10px_-2px_rgba(6,182,212,0.45)]",
      dot: "bg-white",
    };
  }
  return {
    pill: "border-transparent bg-gradient-to-r from-[#10B981] to-[#059669] text-white shadow-[0_3px_10px_-2px_rgba(16,185,129,0.45)]",
    dot: "bg-white",
  };
}

function getRiskMeta(riskLevel: string): { label: string; dot: string; pill: string } {
  const r = riskLevel.toLowerCase();
  if (r === "low") {
    return {
      label: "Low Risk",
      dot: "bg-[#16A34A]",
      pill: "bg-[#16A34A]/10 text-[#15803D]",
    };
  }
  if (r === "high") {
    return {
      label: "High Yield",
      dot: "bg-[#FF5416]",
      pill: "bg-[#FF5416]/10 text-[#EA430A]",
    };
  }
  return {
    label: "Balanced",
    dot: "bg-[#D97706]",
    pill: "bg-[#F59E0B]/12 text-[#B45309]",
  };
}

const CATEGORIES = [
  { key: "all", label: "All Bots" },
  { key: "analyzers", label: "Digit Analyzers" },
  { key: "multi-market", label: "Multi-Market" },
  { key: "auto-traders", label: "Auto-Traders" },
  { key: "accumulators", label: "Accumulators" },
];

const REMOVED_BOT_SLUGS = new Set(["cloud-pilot", "tick-radar", "digit-pulse-pro"]);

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

  const visibleTools = useMemo(
    () => tools.filter((tool) => !REMOVED_BOT_SLUGS.has(tool.slug)),
    [tools]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleTools.filter((tool) => {
      const catMatch = category === "all" || tool.category === category;
      const qMatch =
        !q ||
        tool.name.toLowerCase().includes(q) ||
        tool.tagline.toLowerCase().includes(q) ||
        tool.contract_type.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [visibleTools, category, query]);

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
                {visibleTools.length}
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
              ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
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
                className={`group relative overflow-hidden rounded-2xl border ${accent.cardBorder} transition-all duration-200 hover:-translate-y-1 ${accent.cardHover} ${
                  viewMode === "grid"
                    ? "flex flex-col justify-between p-4.5"
                    : "flex items-center justify-between gap-4 px-4 py-3.5"
                }`}
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  backgroundImage: accent.surfaceWash,
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                {/* Top Signature Accent Hairline */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-[3.5px] bg-gradient-to-r opacity-90 transition-opacity group-hover:opacity-100 ${accent.topBar}`}
                />

                {/* Subtle Radial Hover Aura */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-55 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
                  style={{ backgroundColor: accent.glow }}
                />

                {/* Subtle Financial Curve Watermark */}
                {viewMode === "grid" && (
                  <svg
                    viewBox="0 0 120 44"
                    fill="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-12 right-2 h-12 w-32 opacity-[0.2] transition-opacity duration-300 group-hover:opacity-[0.36]"
                  >
                    <path
                      d="M4 34 L26 24 L42 29 L64 14 L84 20 L114 6 L114 42 L4 42 Z"
                      fill={accent.waveStroke}
                      fillOpacity="0.16"
                    />
                    <path
                      d="M4 34 L26 24 L42 29 L64 14 L84 20 L114 6"
                      stroke={accent.waveStroke}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}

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
                      ? { borderColor: accent.footerTint }
                      : undefined
                  }
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold text-[var(--ti-text-primary)]"
                      style={{
                        borderColor: accent.footerTint,
                        backgroundColor: "var(--ti-bg-surface)",
                      }}
                    >
                      {tool.contract_type}
                    </span>
                    <span
                      className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold truncate ${risk.pill}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${risk.dot}`} />
                      <span>{risk.label}</span>
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all ${accent.launchBtn}`}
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
