"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FlaskConical,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Trophy,
  UserCircle,
  Wallet,
} from "lucide-react";
import { downloadTradeJournalCsv, fetchTradeJournal } from "@/services/botApi";
import { logoutSession, switchDerivAccount } from "@/services/derivOAuth";
import { useAuthStore } from "@/stores/authStore";
import {
  EMPTY_BOT_TOTALS,
  makeBotStatsKey,
  useBotStore,
} from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";

const ACTIVE_BOTS = [
  { slug: "digit-pulse", name: "Digit Pulse" },
  { slug: "multi-strike", name: "Multi-Market Strike" },
  { slug: "matrix-grid", name: "Matrix Grid" },
  { slug: "digit-pad", name: "Quick Digit Pad" },
  { slug: "precision-strike", name: "Precision Strike" },
  { slug: "twin-execution", name: "Twin Execution" },
  { slug: "growth-engine", name: "Growth Engine" },
  { slug: "strategy-vault", name: "Strategy Vault" },
  { slug: "precision-classic", name: "Precision Classic" },
] as const;

export default function AccountPage() {
  const { user, activeBalance, isSandbox } = useAuthStore();
  const { botTotalsByKey, hydrateBotTotals, resetBotTotals } = useBotStore();
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; tone: "ok" | "warn" } | null>(null);

  useEffect(() => {
    hydrateBotTotals();
  }, [hydrateBotTotals]);

  const activeAccount = user?.active_account ?? null;
  const activeAccountId = activeAccount?.login_id ?? "VRTC9042108";
  const isReal = activeAccount?.account_type === "real";

  const botBreakdown = useMemo(() => {
    return ACTIVE_BOTS.map((b) => {
      const key = makeBotStatsKey(activeAccountId, b.slug);
      const stats = botTotalsByKey[key] ?? EMPTY_BOT_TOTALS;
      const winRate =
        stats.tradesCount > 0
          ? Math.round((stats.winsCount / stats.tradesCount) * 1000) / 10
          : 0;
      return { ...b, stats, winRate };
    });
  }, [botTotalsByKey, activeAccountId]);

  const overallTotals = useMemo(() => {
    let trades = 0;
    let wins = 0;
    let losses = 0;
    let netPnl = 0;
    for (const row of botBreakdown) {
      trades += row.stats.tradesCount;
      wins += row.stats.winsCount;
      losses += row.stats.lossesCount;
      netPnl += row.stats.netPnl;
    }
    netPnl = Math.round(netPnl * 100) / 100;
    const winRate = trades > 0 ? Math.round((wins / trades) * 1000) / 10 : 0;
    return { trades, wins, losses, netPnl, winRate };
  }, [botBreakdown]);

  async function handleSwitchAccount(loginId: string) {
    if (switchingId || loginId === activeAccount?.login_id) return;
    setSwitchingId(loginId);
    setFeedback(null);
    try {
      const updated = await switchDerivAccount(loginId);
      setFeedback({
        text: `Switched active trading context to ${updated.active_account?.login_id}.`,
        tone: "ok",
      });
      addConsoleEntry({
        level: "info",
        category: "system",
        message: `Account hub switched active account to ${updated.active_account?.login_id}`,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Failed to switch account",
        tone: "warn",
      });
    } finally {
      setSwitchingId(null);
    }
  }

  async function handleRefreshSync() {
    setRefreshing(true);
    setFeedback(null);
    try {
      await fetchTradeJournal();
      setFeedback({ text: "Account balances and trade journal synced.", tone: "ok" });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Unable to sync right now",
        tone: "warn",
      });
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSignOut() {
    await logoutSession();
    setFeedback({ text: "Signed out cleanly. Switched to Guest Preview Mode.", tone: "warn" });
  }

  function handleResetAllStats() {
    for (const bot of ACTIVE_BOTS) {
      resetBotTotals(bot.slug, activeAccountId);
    }
    setFeedback({
      text: `Cleared all local All-Time HUD counters for ${activeAccountId}.`,
      tone: "ok",
    });
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          {/* Header + Account/Settings Tab Strip */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition hover:border-[#FF5416]/50"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
                aria-label="Back to dashboard"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <UserCircle className="h-5 w-5 text-[#FF5416]" />
                  <h1 className="text-xl font-extrabold tracking-tight">My Account</h1>
                  <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FF5416]">
                    DERIV CONNECTION &amp; STATS
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Manage your linked Deriv Real/Demo accounts, OAuth permissions, and lifetime bot performance.
                </p>
              </div>
            </div>

            {/* Clean Hub Switcher: My Account | Settings */}
            <div
              className="inline-flex self-start rounded-xl border p-1 text-xs font-bold"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-surface)",
              }}
            >
              <Link
                href="/account"
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#FF6B35] to-[#FF5416] px-3.5 py-1.5 text-white shadow-sm"
              >
                <UserCircle className="h-3.5 w-3.5" />
                <span>My Account</span>
              </Link>
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[var(--ti-text-secondary)] transition hover:text-[var(--ti-text-primary)]"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Settings</span>
              </Link>
            </div>
          </div>

          {feedback && (
            <div
              className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
              style={{
                borderColor:
                  feedback.tone === "ok" ? "var(--ti-profit)" : "var(--ti-warning)",
                backgroundColor:
                  feedback.tone === "ok" ? "var(--ti-profit-soft)" : "var(--ti-warning-soft)",
                color: feedback.tone === "ok" ? "var(--ti-profit)" : "var(--ti-warning)",
              }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Top Grid: Profile Overview + Security Permissions */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Profile & Active Identity Card */}
            <section
              className="space-y-4 rounded-2xl border p-5 xl:col-span-7"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF6B35] to-[#DC2626] text-lg font-black text-white shadow-md">
                    {(user?.display_name || "G").charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-extrabold">
                        {user ? user.display_name || "Deriv Trader" : "Guest Preview Mode"}
                      </h2>
                      <span
                        className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase"
                        style={
                          user?.needs_reconnect
                            ? {
                                backgroundColor: "var(--ti-warning-soft)",
                                color: "var(--ti-warning)",
                              }
                            : user
                              ? {
                                  backgroundColor: "var(--ti-profit-soft)",
                                  color: "var(--ti-profit)",
                                }
                              : {
                                  backgroundColor: "var(--ti-bg-elevated)",
                                  color: "var(--ti-text-muted)",
                                }
                        }
                      >
                        {!user
                          ? "Not Connected"
                          : user.needs_reconnect
                            ? "Reconnect Needed"
                            : isSandbox
                              ? "Sandbox Active"
                              : "OAuth Live"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ti-text-secondary)]">
                      {user
                        ? `Deriv ID: ${user.deriv_user_id}${user.email ? ` · ${user.email}` : ""}`
                        : "Connect your Deriv Demo or Real account via OAuth or Sandbox to start trading."}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {user && (
                    <button
                      type="button"
                      disabled={refreshing}
                      onClick={() => void handleRefreshSync()}
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition hover:border-[#FF5416]/50 cursor-pointer disabled:opacity-50"
                      style={{
                        borderColor: "var(--ti-border-strong)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                      <span>Sync</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={openConnectModal}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>{user ? "Reconnect / Link Deriv" : "Connect Deriv Account"}</span>
                  </button>
                </div>
              </div>

              {/* Active Account Spotlight */}
              <div
                className="grid grid-cols-1 gap-3 rounded-xl border p-3.5 sm:grid-cols-3"
                style={{
                  borderColor: isReal ? "var(--ti-accent-primary)" : "var(--ti-border-subtle)",
                  backgroundColor: isReal ? "var(--ti-accent-glow)" : "var(--ti-bg-elevated)",
                }}
              >
                <div>
                  <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                    Active Login ID
                  </span>
                  <span className="font-mono-num mt-0.5 block text-sm font-black">
                    {activeAccount ? activeAccount.login_id : "Preview (VRTC9042108)"}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                    Account Mode
                  </span>
                  <span
                    className="mt-0.5 inline-flex items-center gap-1 text-sm font-extrabold"
                    style={{ color: isReal ? "#FF5416" : "var(--ti-profit)" }}
                  >
                    {isReal ? <Wallet className="h-3.5 w-3.5" /> : <FlaskConical className="h-3.5 w-3.5" />}
                    {isReal ? "Real Live Funds" : "Demo Practice"}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                    Current Balance
                  </span>
                  <span className="font-mono-num mt-0.5 block text-sm font-black">
                    {activeBalance !== null
                      ? `$${activeBalance.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })} ${activeAccount?.currency ?? "USD"}`
                      : "—"}
                  </span>
                </div>
              </div>
            </section>

            {/* Non-Custodial Security & Deriv Permission Scopes Card */}
            <section
              className="space-y-3.5 rounded-2xl border p-5 xl:col-span-5"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#FF5416]" />
                  <h2 className="text-sm font-extrabold">Deriv API Permission Scopes</h2>
                </div>
                <span
                  className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase"
                  style={{
                    backgroundColor: "var(--ti-profit-soft)",
                    color: "var(--ti-profit)",
                  }}
                >
                  Non-Custodial
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[var(--ti-text-secondary)]">
                Your funds stay safely inside Deriv.com at all times. Trade Insight encrypts OAuth session keys server-side and never requests withdrawal permission.
              </p>

              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <div
                  className="flex items-center gap-2 rounded-xl border px-3 py-2"
                  style={{
                    borderColor: "var(--ti-profit)",
                    backgroundColor: "var(--ti-profit-soft)",
                    color: "var(--ti-profit)",
                  }}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Read Balances &amp; Ticks</span>
                </div>
                <div
                  className="flex items-center gap-2 rounded-xl border px-3 py-2"
                  style={{
                    borderColor: "var(--ti-profit)",
                    backgroundColor: "var(--ti-profit-soft)",
                    color: "var(--ti-profit)",
                  }}
                >
                  <Activity className="h-4 w-4 shrink-0" />
                  <span>Execute Bot Contracts</span>
                </div>
                <div
                  className="col-span-2 flex items-center justify-between rounded-xl border px-3 py-2 text-[var(--ti-text-muted)]"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <span className="inline-flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-[var(--ti-danger)]" />
                    <span>Cashier / Payments / Withdrawals</span>
                  </span>
                  <span className="text-[10px] font-extrabold uppercase text-[var(--ti-danger)]">
                    Blocked
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Linked Real & Demo Deriv Accounts Table */}
          <section
            className="space-y-3 rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--ti-bg-surface)",
              borderColor: "var(--ti-border-subtle)",
              boxShadow: "var(--ti-shadow-card)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold">Linked Deriv Accounts</h2>
                <p className="text-[11px] text-[var(--ti-text-secondary)]">
                  Switch cleanly between Practice (Demo) and Live (Real) accounts before running bots.
                </p>
              </div>
              <span className="font-mono-num text-xs font-bold text-[var(--ti-text-muted)]">
                {user ? `${user.accounts.length} account(s) linked` : "0 accounts linked"}
              </span>
            </div>

            {!user ? (
              <div
                className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-6 text-center"
                style={{ borderColor: "var(--ti-border-subtle)" }}
              >
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  No Deriv account is connected yet. Connect your Demo or Real account to view and switch accounts here.
                </p>
                <button
                  type="button"
                  onClick={openConnectModal}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF5416] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Connect Deriv Now</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {user.accounts.map((acc) => {
                  const real = acc.account_type === "real";
                  return (
                    <div
                      key={acc.login_id}
                      className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
                      style={
                        acc.is_active
                          ? {
                              borderColor: "#FF5416",
                              backgroundColor: "var(--ti-accent-glow)",
                            }
                          : {
                              borderColor: "var(--ti-border-subtle)",
                              backgroundColor: "var(--ti-bg-elevated)",
                            }
                      }
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                            real
                              ? "bg-[#FF5416]/18 text-[#FF5416]"
                              : "bg-[#22C55E]/18 text-[var(--ti-profit)]"
                          }`}
                        >
                          {real ? <Wallet className="h-4 w-4" /> : <FlaskConical className="h-4 w-4" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-sm font-black">{acc.login_id}</span>
                            <span
                              className="rounded px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase"
                              style={
                                real
                                  ? {
                                      backgroundColor: "rgba(255,84,22,0.18)",
                                      color: "#FF6B35",
                                    }
                                  : {
                                      backgroundColor: "var(--ti-profit-soft)",
                                      color: "var(--ti-profit)",
                                    }
                              }
                            >
                              {real ? "Real Live" : "Demo"}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--ti-text-secondary)]">
                            Currency: <strong>{acc.currency}</strong>
                            {acc.is_active && activeBalance !== null
                              ? ` · $${activeBalance.toFixed(2)}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {acc.is_active ? (
                        <span className="rounded-lg bg-[#FF5416] px-3 py-1.5 text-[11px] font-extrabold text-white">
                          Active
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={switchingId === acc.login_id}
                          onClick={() => void handleSwitchAccount(acc.login_id)}
                          className="rounded-lg border px-3 py-1.5 text-[11px] font-bold transition hover:border-[#FF5416] cursor-pointer disabled:opacity-50"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-surface)",
                          }}
                        >
                          {switchingId === acc.login_id ? "Switching..." : "Set Active"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* All-Time Performance Summary Across All 9 Bots */}
          <section
            className="space-y-4 rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--ti-bg-surface)",
              borderColor: "var(--ti-border-subtle)",
              boxShadow: "var(--ti-shadow-card)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#F59E0B]" />
                <div>
                  <h2 className="text-sm font-extrabold">
                    All-Time Bot Portfolio ({activeAccountId})
                  </h2>
                  <p className="text-[11px] text-[var(--ti-text-secondary)]">
                    Cumulative results recorded across all 9 bots for your active account.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void downloadTradeJournalCsv()}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:border-[#FF5416] cursor-pointer"
                  style={{
                    borderColor: "var(--ti-border-strong)",
                    backgroundColor: "var(--ti-bg-elevated)",
                    color: "var(--ti-accent-primary)",
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAllStats}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold text-[var(--ti-text-secondary)] transition hover:border-[var(--ti-warning)] cursor-pointer"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Reset HUD Totals</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div
                className="rounded-xl border p-3"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }}
              >
                <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Total Trades
                </span>
                <span className="font-mono-num mt-0.5 block text-lg font-black">
                  {overallTotals.trades}
                </span>
              </div>
              <div
                className="rounded-xl border p-3"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }}
              >
                <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Wins / Losses
                </span>
                <span className="font-mono-num mt-0.5 block text-lg font-black">
                  <span style={{ color: "var(--ti-profit)" }}>{overallTotals.wins}W</span>
                  {" / "}
                  <span style={{ color: "var(--ti-danger)" }}>{overallTotals.losses}L</span>
                </span>
              </div>
              <div
                className="rounded-xl border p-3"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }}
              >
                <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Overall Win Rate
                </span>
                <span className="font-mono-num mt-0.5 block text-lg font-black text-[var(--ti-profit)]">
                  {overallTotals.winRate}%
                </span>
              </div>
              <div
                className="rounded-xl border p-3"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }}
              >
                <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                  All-Time Net P/L
                </span>
                <span
                  className="font-mono-num mt-0.5 block text-lg font-black"
                  style={{
                    color:
                      overallTotals.netPnl > 0
                        ? "var(--ti-profit)"
                        : overallTotals.netPnl < 0
                          ? "var(--ti-danger)"
                          : "var(--ti-text-primary)",
                  }}
                >
                  {overallTotals.netPnl >= 0 ? "+" : "-"}$
                  {Math.abs(overallTotals.netPnl).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr
                    className="border-b text-[10px] uppercase tracking-wider text-[var(--ti-text-muted)]"
                    style={{ borderColor: "var(--ti-border-subtle)" }}
                  >
                    <th className="pb-2 pr-3">Bot Name</th>
                    <th className="pb-2 pr-3 text-right">Trades</th>
                    <th className="pb-2 pr-3 text-right">W / L</th>
                    <th className="pb-2 pr-3 text-right">Win Rate</th>
                    <th className="pb-2 pr-3 text-right">Net P/L</th>
                    <th className="pb-2 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num">
                  {botBreakdown.map((b) => (
                    <tr
                      key={b.slug}
                      className="border-t"
                      style={{ borderColor: "var(--ti-border-subtle)" }}
                    >
                      <td className="py-2 pr-3 font-sans font-bold text-[var(--ti-text-primary)]">
                        {b.name}
                      </td>
                      <td className="py-2 pr-3 text-right">{b.stats.tradesCount}</td>
                      <td className="py-2 pr-3 text-right">
                        {b.stats.winsCount}W / {b.stats.lossesCount}L
                      </td>
                      <td className="py-2 pr-3 text-right">{b.winRate}%</td>
                      <td
                        className="py-2 pr-3 text-right font-extrabold"
                        style={{
                          color:
                            b.stats.netPnl > 0
                              ? "var(--ti-profit)"
                              : b.stats.netPnl < 0
                                ? "var(--ti-danger)"
                                : "var(--ti-text-secondary)",
                        }}
                      >
                        {b.stats.netPnl >= 0 ? "+" : "-"}$
                        {Math.abs(b.stats.netPnl).toFixed(2)}
                      </td>
                      <td className="py-2 text-right font-sans">
                        <Link
                          href={`/bots/${b.slug}`}
                          className="inline-flex items-center gap-1 font-bold text-[var(--ti-accent-primary)] hover:underline"
                        >
                          <span>Launch</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Session & Disconnect Danger Zone */}
          {user && (
            <section
              className="flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between"
              style={{
                borderColor: "var(--ti-danger)",
                backgroundColor: "var(--ti-danger-soft)",
              }}
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ti-danger)]" />
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--ti-danger)]">
                    Session &amp; Disconnect
                  </h3>
                  <p className="text-xs text-[var(--ti-text-secondary)]">
                    Sign out of this browser session and clear active Deriv session tokens from local storage.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#EF4444] px-4 py-2.5 text-xs font-extrabold text-white transition hover:brightness-110 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out Session</span>
              </button>
            </section>
          )}
        </div>
      )}
    </WorkspaceShell>
  );
}
