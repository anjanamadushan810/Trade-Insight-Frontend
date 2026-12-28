"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, Loader2, LogIn, ShieldCheck, X } from "lucide-react";
import type { PlatformBootstrap } from "@/types/platform";
import {
  fetchDerivOAuthClient,
  startDerivOAuthPKCE,
  startDevSandboxLogin,
} from "@/services/derivOAuth";
import { fetchActiveBotSession, fetchTradeJournal } from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { Sidebar } from "@/components/layout/Sidebar";
import { SecurityNoticePill, Topbar } from "@/components/layout/Topbar";
import { MobileDock } from "@/components/layout/MobileDock";
import { CommandDeck } from "@/components/dashboard/CommandDeck";
import { ToolsCatalog } from "@/components/dashboard/ToolsCatalog";
import { AutoTraderDrawer } from "@/components/trading/AutoTraderDrawer";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

export function DashboardWorkspace({ bootstrap }: { bootstrap: PlatformBootstrap }) {
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [traderDrawerOpen, setTraderDrawerOpen] = useState(false);
  const [oauthConfigured, setOauthConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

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
        message: `Connected Sandbox session (${profile.active_account?.login_id} · DEMO). Switch between Demo & Real in the top bar.`,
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
          announcements={bootstrap.announcements}
          onConnectClick={() => setConnectModalOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-4 sm:p-6">
          <SecurityNoticePill />

          <CommandDeck
            defaultStake={bootstrap.default_stake}
            defaultTakeProfit={bootstrap.default_take_profit}
            defaultStopLoss={bootstrap.default_stop_loss}
            onLaunchClick={() =>
              user ? setTraderDrawerOpen(true) : setConnectModalOpen(true)
            }
          />

          <TradeJournalPanel />

          <ToolsCatalog tools={bootstrap.tools} />

          <footer
            className="mt-10 border-t pt-6 text-xs text-[var(--ti-text-muted)]"
            style={{ borderColor: "var(--ti-border-subtle)" }}
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-4">
                <span className="font-semibold text-[var(--ti-text-secondary)]">
                  &copy; {new Date().getFullYear()} {bootstrap.platform_name}
                </span>
                <Link href="/guides" className="hover:text-emerald-500">
                  Guides
                </Link>
                <Link href="/legal/privacy" className="hover:text-emerald-500">
                  Privacy
                </Link>
                <Link href="/legal/terms" className="hover:text-emerald-500">
                  Terms
                </Link>
                <Link href="/legal/disclaimer" className="hover:text-emerald-500">
                  Risk Disclaimer
                </Link>
              </div>
              <span className="font-mono-num text-[11px]">
                Phase 1 Ready &bull; Two-Tier WS + PKCE Custody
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
          user ? setTraderDrawerOpen(true) : setConnectModalOpen(true)
        }
      />

      <AutoTraderDrawer
        open={traderDrawerOpen}
        onClose={() => setTraderDrawerOpen(false)}
        defaultStake={bootstrap.default_stake}
        defaultTakeProfit={bootstrap.default_take_profit}
        defaultStopLoss={bootstrap.default_stop_loss}
      />

      {/* Deriv OAuth PKCE & Dev Sandbox Modal */}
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

            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-500">
              <ShieldCheck className="h-6 w-6" />
            </div>

            <h3 className="mt-4 text-lg font-extrabold">
              {user ? "Deriv Connection & Session" : "Connect Your Deriv Account"}
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[var(--ti-text-secondary)]">
              Trade Insight uses <strong>Backend-Custody Deriv OAuth PKCE</strong>. Your Deriv
              tokens stay encrypted on FastAPI and are never stored in browser cookies or localStorage.
            </p>

            {oauthConfigured === false && (
              <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-300">
                <strong>Deriv App ID / Client ID not set yet:</strong> Add{" "}
                <code>DERIV_APP_ID</code> &amp; <code>DERIV_OAUTH_CLIENT_ID</code> in{" "}
                <code>Trade-Insight-Backend/.env</code> when ready. You can use{" "}
                <strong>Dev Sandbox Account</strong> below to test Demo/Real switching and Tier-B
                WebSockets right now!
              </div>
            )}

            {authError && (
              <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-400">
                {authError}
              </div>
            )}

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={busy || oauthConfigured === false}
                onClick={() => void handleRealOAuth()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                <span>Log in with Deriv OAuth (PKCE)</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSandboxLogin()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-2.5 text-xs font-bold text-sky-400 transition hover:bg-sky-500/20 disabled:opacity-50"
              >
                <FlaskConical className="h-4 w-4" />
                <span>Enter Dev Sandbox (Demo + Real Switcher)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
