"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, FlaskConical, Loader2, LogIn, RefreshCw, ShieldCheck, Wrench, X } from "lucide-react";
import type { PlatformAnnouncement, PlatformBootstrap } from "@/types/platform";
import { FALLBACK_BOOTSTRAP, fetchBootstrap } from "@/lib/catalogFallback";
import { fetchActiveBotSession, fetchTradeJournal } from "@/services/botApi";
import {
  fetchDerivOAuthClient,
  startDerivOAuthPKCE,
  startDevSandboxLogin,
} from "@/services/derivOAuth";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { Sidebar } from "@/components/layout/Sidebar";
import { SecurityNoticePill, Topbar } from "@/components/layout/Topbar";
import { MobileDock } from "@/components/layout/MobileDock";

interface WorkspaceShellProps {
  announcements?: PlatformAnnouncement[];
  onMobileTradeClick?: () => void;
  children: (ctx: { openConnectModal: () => void }) => React.ReactNode;
}

export function WorkspaceShell({
  announcements = FALLBACK_BOOTSTRAP.announcements,
  onMobileTradeClick,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [oauthConfigured, setOauthConfigured] = useState<boolean | null>(null);
  const [liveBootstrap, setLiveBootstrap] = useState<PlatformBootstrap | null>(null);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  useEffect(() => {
    void fetchBootstrap().then((b) => setLiveBootstrap(b));
  }, []);

  const currentBotSlug = pathname.startsWith("/bots/")
    ? pathname.slice("/bots/".length).split("/")[0]
    : null;
  const isCurrentBotDisabled = Boolean(
    currentBotSlug &&
      liveBootstrap &&
      !liveBootstrap.tools.some((t) => t.slug === currentBotSlug)
  );

  useEffect(() => {
    if (!accessToken) return;
    void fetchActiveBotSession().catch(() => null);
    void fetchTradeJournal().catch(() => null);
  }, [accessToken]);

  useEffect(() => {
    if (!connectModalOpen) return;
    setAuthError(null);
    fetchDerivOAuthClient()
      .then((cfg) => setOauthConfigured(cfg.configured))
      .catch(() => setOauthConfigured(false));
  }, [connectModalOpen]);

  async function handleRealOAuth() {
    setBusy(true);
    setAuthError(null);
    try {
      const res = await startDerivOAuthPKCE();
      if (!res.started) {
        setAuthError(res.reason ?? "Deriv OAuth client_id is not set yet.");
        setBusy(false);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Failed to start Deriv OAuth");
      setBusy(false);
    }
  }

  async function handleSandboxLogin() {
    setBusy(true);
    setAuthError(null);
    try {
      const profile = await startDevSandboxLogin();
      addConsoleEntry({
        level: "success",
        category: "system",
        message: `Connected Sandbox session (${profile.active_account?.login_id} · DEMO).`,
      });
      setConnectModalOpen(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Failed to start sandbox session");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <Topbar
          announcements={announcements}
          onConnectClick={() => setConnectModalOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-4 sm:p-6">
          <SecurityNoticePill />

          {liveBootstrap?.maintenance_mode && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#F59E0B]/45 bg-[#F59E0B]/12 px-4 py-3 text-xs text-[var(--ti-warning)]">
              <Wrench className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong className="font-extrabold">Platform Maintenance Active:</strong>{" "}
                New bot launches, copy trading, and instant trade executions are temporarily paused by administrators.
              </div>
            </div>
          )}

          {user?.needs_reconnect && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EF4444]/45 bg-[#EF4444]/12 px-4 py-3 text-xs text-[#EF4444]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  <strong className="font-extrabold">Deriv OAuth Reconnect Required:</strong>{" "}
                  Your linked account ({user.active_account?.login_id || "Deriv"}) must be re-authorized before trading.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConnectModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-3 py-1.5 text-[11px] font-extrabold text-white hover:brightness-110"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reconnect Deriv</span>
              </button>
            </div>
          )}

          {isCurrentBotDisabled ? (
            <div
              className="rounded-2xl border p-8 text-center space-y-3"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
              }}
            >
              <AlertTriangle className="mx-auto h-8 w-8 text-[var(--ti-warning)]" />
              <h2 className="text-lg font-extrabold">Bot Temporarily Unavailable</h2>
              <p className="mx-auto max-w-md text-xs text-[var(--ti-text-secondary)]">
                <code>{currentBotSlug}</code> is currently disabled by platform administrators.
                Choose another active engine from the Bot Store.
              </p>
              <Link
                href="/bot-store"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5416] px-4 py-2 text-xs font-extrabold text-white"
              >
                Browse Active Bots
              </Link>
            </div>
          ) : (
            children({ openConnectModal: () => setConnectModalOpen(true) })
          )}

          <footer
            className="mt-10 border-t pt-6 text-xs text-[var(--ti-text-muted)]"
            style={{ borderColor: "var(--ti-border-subtle)" }}
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-4">
                <span className="font-semibold text-[var(--ti-text-secondary)]">
                  &copy; {new Date().getFullYear()} Trade Insight
                </span>
                <Link href="/guides" className="hover:text-[#FF5416] transition-colors">
                  Guides
                </Link>
                <Link href="/legal/privacy" className="hover:text-[#FF5416] transition-colors">
                  Privacy
                </Link>
                <Link href="/legal/terms" className="hover:text-[#FF5416] transition-colors">
                  Terms
                </Link>
                <Link href="/legal/disclaimer" className="hover:text-[#FF5416] transition-colors">
                  Risk Disclaimer
                </Link>
              </div>
              <span className="font-mono-num text-[11px]">
                Obsidian Ember Quant &bull; Backend-Custody Deriv Engine
              </span>
            </div>
            <p className="mt-2.5 leading-relaxed">
              Risk Warning: Trading synthetic indices and options contracts carries substantial risk
              and may result in loss of capital. Trade Insight is independent and not affiliated with Deriv.
            </p>
          </footer>
        </main>
      </div>

      <MobileDock
        onTradeClick={() =>
          onMobileTradeClick ? onMobileTradeClick() : setConnectModalOpen(true)
        }
      />

      {connectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div
            className="relative w-full max-w-md rounded-2xl border p-6 shadow-2xl"
            style={{
              backgroundColor: "var(--ti-bg-surface)",
              borderColor: "var(--ti-border-strong)",
            }}
          >
            <button
              type="button"
              onClick={() => setConnectModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--ti-text-muted)] hover:bg-white/10"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FF5416]/35 bg-[#FF5416]/15 text-[#FF6B35]">
              <ShieldCheck className="h-6 w-6" />
            </div>

            <h3 className="mt-4 text-lg font-extrabold">
              {user ? "Deriv Account Session" : "Connect Your Deriv Account"}
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[var(--ti-text-secondary)]">
              Sign in securely with Deriv OAuth to trade on your Demo or Real accounts, or test
              the platform immediately using the Sandbox Demo account.
            </p>

            {oauthConfigured === false && (
              <div className="mt-3 rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 p-3 text-[11px] leading-relaxed text-[var(--ti-profit)]">
                <strong>UI &amp; Sandbox Ready:</strong> Deriv App ID can be added later in{" "}
                <code>Trade-Insight-Backend/.env</code>. Click{" "}
                <strong>Enter Sandbox Account</strong> below to unlock and test all 12 bots right now.
              </div>
            )}

            {authError && (
              <div className="mt-3 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-2.5 text-xs text-[#EF4444]">
                {authError}
              </div>
            )}

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSandboxLogin()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] px-4 py-3 text-xs font-extrabold text-white shadow-[0_10px_26px_-6px_rgba(255,84,22,0.5)] transition hover:brightness-110 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FlaskConical className="h-4 w-4" />
                )}
                <span>Enter Sandbox Account (Demo &amp; Real)</span>
              </button>

              <button
                type="button"
                disabled={busy || oauthConfigured === false}
                onClick={() => void handleRealOAuth()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                  color: "var(--ti-text-primary)",
                }}
              >
                <LogIn className="h-4 w-4" />
                <span>Log in with Deriv (App ID Later)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
