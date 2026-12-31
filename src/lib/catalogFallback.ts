import type { PlatformBootstrap } from "@/types/platform";

export const FALLBACK_BOOTSTRAP: PlatformBootstrap = {
  platform_name: "Trade Insight",
  maintenance_mode: false,
  default_stake: 1.0,
  max_stake: 500.0,
  default_take_profit: 10.0,
  default_stop_loss: 10.0,
  deriv_public_ws_url: "wss://ws.derivws.com/websockets/v3?app_id=1089",
  announcements: [
    {
      id: 1,
      title: "Trade Insight Terminal v1.0",
      summary: "Backend-custody Deriv OAuth PKCE & real-time market pulse architecture active.",
      tag: "NEW",
      target_route: "/",
    },
    {
      id: 2,
      title: "Matrix Grid 10-Market Heatmap",
      summary: "Track live 0–9 digit probabilities across 10 synthetic indices simultaneously.",
      tag: "LIVE",
      target_route: "/bots/matrix-grid",
    },
  ],
  tools: [
    {
      slug: "digit-pulse",
      name: "Digit Pulse",
      tagline: "Real-time 0–9 last-digit distribution, streak detector & frequency stats",
      category: "analyzers",
      contract_type: "DIGITS",
      badge: "POPULAR",
      risk_level: "low",
      route: "/bots/digit-pulse",
      icon_key: "radar",
    },
    {
      slug: "multi-strike",
      name: "Multi-Market Strike",
      tagline: "Simultaneous 1-tick Over/Under execution across 10 synthetic markets",
      category: "multi-market",
      contract_type: "DIGITS",
      badge: "MULTI",
      risk_level: "medium",
      route: "/bots/multi-strike",
      icon_key: "layers",
    },
    {
      slug: "matrix-grid",
      name: "Matrix Grid",
      tagline: "Live multi-market digit heatmap with Matches & Differs matrix execution",
      category: "multi-market",
      contract_type: "DIGITS",
      badge: "NEW",
      risk_level: "medium",
      route: "/bots/matrix-grid",
      icon_key: "grid",
    },
    {
      slug: "digit-pad",
      name: "Quick Digit Pad",
      tagline: "Low-latency multi-market keypad engineered for rapid Digit Differs sniping",
      category: "multi-market",
      contract_type: "DIGITS",
      badge: "FAST",
      risk_level: "low",
      route: "/bots/digit-pad",
      icon_key: "keypad",
    },
    {
      slug: "precision-strike",
      name: "Precision Strike",
      tagline: "Signal-triggered automated entry bot with configurable recovery & cooldown",
      category: "auto-traders",
      contract_type: "DIGITS",
      badge: "PRO",
      risk_level: "high",
      route: "/bots/precision-strike",
      icon_key: "crosshair",
    },
    {
      slug: "twin-execution",
      name: "Twin Execution",
      tagline: "Dual-leg simultaneous contract firing for paired synthetic setups",
      category: "multi-market",
      contract_type: "DIGITS",
      badge: "HOT",
      risk_level: "medium",
      route: "/bots/twin-execution",
      icon_key: "split",
    },
    {
      slug: "growth-engine",
      name: "Growth Engine",
      tagline: "Automated Deriv Accumulator engine with 1%–5% growth rate & TP target",
      category: "accumulators",
      contract_type: "ACCU",
      badge: "TOP PICK",
      risk_level: "medium",
      route: "/bots/growth-engine",
      icon_key: "trending-up",
    },
    {
      slug: "strategy-vault",
      name: "Strategy Vault",
      tagline: "9 built-in digit & price-action strategies inside one configurable runner",
      category: "auto-traders",
      contract_type: "DIGITS",
      badge: "9 MODES",
      risk_level: "medium",
      route: "/bots/strategy-vault",
      icon_key: "shield",
    },
    {
      slug: "precision-classic",
      name: "Precision Classic",
      tagline: "Lightweight digit signal bot with classic step-capped Martingale recovery",
      category: "auto-traders",
      contract_type: "DIGITS",
      badge: "CLASSIC",
      risk_level: "medium",
      route: "/bots/precision-classic",
      icon_key: "target",
    },
  ],
};

export async function fetchBootstrap(): Promise<PlatformBootstrap> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
  try {
    const res = await fetch(`${baseUrl}/api/v1/platform/bootstrap`, {
      cache: "no-store",
    });
    if (!res.ok) return FALLBACK_BOOTSTRAP;
    return (await res.json()) as PlatformBootstrap;
  } catch {
    return FALLBACK_BOOTSTRAP;
  }
}
