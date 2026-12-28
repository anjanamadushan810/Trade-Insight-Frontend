"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bell,
  ChevronDown,
  Globe,
  LogIn,
  Menu,
  Moon,
  ShieldAlert,
  Sun,
} from "lucide-react";
import type { PlatformAnnouncement } from "@/types/platform";
import { useUiStore } from "@/stores/uiStore";

interface TopbarProps {
  announcements: PlatformAnnouncement[];
  onConnectClick: () => void;
}

export function Topbar({ announcements, onConnectClick }: TopbarProps) {
  const { theme, toggleTheme, setMobileMenuOpen } = useUiStore();
  const [alertsOpen, setAlertsOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur-md lg:px-6"
      style={{
        backgroundColor: "var(--ti-bg-topbar)",
        borderColor: "var(--ti-border-subtle)",
      }}
    >
      {/* Left: Mobile burger + Live Market Pulse Pill */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border lg:hidden"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Live Synthetic Ticker Indicator (Public Tier A stream ready in Phase 1) */}
        <div
          className="hidden sm:flex items-center gap-2.5 rounded-xl border px-3 py-1.5 text-xs"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <Activity className="h-3.5 w-3.5 text-emerald-500" />
          <span className="font-semibold">V100 (1s)</span>
          <span className="font-mono-num text-[var(--ti-text-secondary)]">Market Ready</span>
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-emerald-500">
            PUBLIC WS
          </span>
        </div>

        {/* Guest Preview Balance Pill */}
        <div
          className="flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-500">
            Guest
          </span>
          <span className="font-mono-num font-semibold">0.00 USD</span>
          <ChevronDown className="h-3.5 w-3.5 text-[var(--ti-text-muted)]" />
        </div>
      </div>

      {/* Right: Language, Theme, Alerts Bell, Connect Deriv CTA */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="hidden md:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition hover:border-emerald-500/40"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
          title="Language selector"
        >
          <Globe className="h-3.5 w-3.5 text-[var(--ti-text-secondary)]" />
          <span>EN</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:border-emerald-500/40"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
          aria-label="Toggle theme"
          title="Switch Light / Dark theme"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-emerald-600" />
          )}
        </button>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setAlertsOpen((v) => !v)}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:border-emerald-500/40"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-surface)",
            }}
            aria-label="Platform updates"
          >
            <Bell className="h-4 w-4" />
            {announcements.length > 0 && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-500" />
            )}
          </button>

          {alertsOpen && (
            <div
              className="absolute right-0 mt-2 w-80 rounded-2xl border p-3 shadow-2xl z-50"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-strong)",
              }}
            >
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                  Platform Updates
                </span>
                <button
                  type="button"
                  onClick={() => setAlertsOpen(false)}
                  className="text-xs text-[var(--ti-text-muted)] hover:text-[var(--ti-text-primary)]"
                >
                  Close
                </button>
              </div>
              <div className="space-y-2">
                {announcements.map((item) => (
                  <Link
                    key={item.id}
                    href={item.target_route}
                    onClick={() => setAlertsOpen(false)}
                    className="block rounded-xl border p-2.5 transition hover:border-emerald-500/40"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{item.title}</span>
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-500">
                        {item.tag}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--ti-text-secondary)]">
                      {item.summary}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Connect Deriv CTA */}
        <button
          type="button"
          onClick={onConnectClick}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-[0_0_24px_-6px_rgba(16,185,129,0.75)] transition hover:bg-emerald-400 active:scale-[0.98]"
        >
          <LogIn className="h-3.5 w-3.5" />
          <span>Connect Deriv</span>
        </button>
      </div>
    </header>
  );
}

export function SecurityNoticePill() {
  return (
    <div
      className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs text-[var(--ti-text-secondary)]"
      style={{
        borderColor: "var(--ti-border-subtle)",
        backgroundColor: "var(--ti-bg-surface)",
      }}
    >
      <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500" />
      <span>
        Backend-Custody Mode: Deriv OAuth tokens remain encrypted on FastAPI; browser streams public market data only.
      </span>
    </div>
  );
}
