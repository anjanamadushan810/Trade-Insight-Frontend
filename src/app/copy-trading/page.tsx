"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Loader2, Pause, Play, Trash2, X } from "lucide-react";
import {
  fetchCopyStrategies,
  fetchCopySubscriptions,
  subscribeCopyStrategy,
  toggleCopySubscription,
  unsubscribeCopyStrategy,
  type CopyStrategyItem,
  type CopySubscriptionItem,
} from "@/services/ecosystemApi";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";

function Sparkline({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const d = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * 180;
      const y = 36 - ((v - min) / span) * 28;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 180 40" className="h-10 w-full">
      <path d={d} fill="none" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export default function CopyTradingPage() {
  const user = useAuthStore((s) => s.user);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [strategies, setStrategies] = useState<CopyStrategyItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<CopySubscriptionItem[]>([]);
  const [selected, setSelected] = useState<CopyStrategyItem | null>(null);
  const [stakeOverride, setStakeOverride] = useState("1.0");
  const [takeProfit, setTakeProfit] = useState("15.0");
  const [stopLoss, setStopLoss] = useState("15.0");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const isReal = user?.active_account?.account_type === "real";

  useEffect(() => {
    void fetchCopyStrategies().then(setStrategies).catch(() => null);
  }, []);

  useEffect(() => {
    if (!user) {
      setSubscriptions([]);
      return;
    }
    void fetchCopySubscriptions().then(setSubscriptions).catch(() => null);
  }, [user]);

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErr(null);
    if (isReal && !confirmReal) {
      setErr("Confirm real-account copy trading before activating.");
      return;
    }
    setBusy(true);
    try {
      const sub = await subscribeCopyStrategy({
        strategy_id: selected.id,
        stake_override: Number(stakeOverride) || 1.0,
        take_profit: Number(takeProfit) || 15.0,
        stop_loss: Number(stopLoss) || 15.0,
        confirm_real: isReal ? confirmReal : false,
      });
      setSubscriptions((prev) => [sub, ...prev]);
      addConsoleEntry({
        level: "success",
        category: "trades",
        message: `Following copy strategy '${selected.name}' (${sub.account_login_id})`,
      });
      setSelected(null);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Subscription failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(subId: number) {
    const updated = await toggleCopySubscription(subId);
    setSubscriptions((prev) => prev.map((s) => (s.id === subId ? updated : s)));
  }

  async function handleUnsubscribe(subId: number) {
    await unsubscribeCopyStrategy(subId);
    setSubscriptions((prev) => prev.filter((s) => s.id !== subId));
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border hover:border-emerald-500/40"
              style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <Copy className="h-5 w-5 text-emerald-500" />
                <h1 className="text-xl font-extrabold tracking-tight">Copy Trading Marketplace</h1>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                  FREE
                </span>
              </div>
              <p className="text-xs text-[var(--ti-text-secondary)]">
                Follow verified quantitative strategies with custom stake, Take-Profit, and Stop-Loss overrides.
              </p>
            </div>
          </div>

          {subscriptions.length > 0 && (
            <section
              className="space-y-3 rounded-2xl border p-5"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <h2 className="text-sm font-extrabold">My Active Copy Subscriptions</h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {subscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-3 rounded-xl border p-3.5 text-xs"
                    style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{sub.strategy_name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            sub.status === "active"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-amber-500/15 text-amber-400"
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <p className="font-mono-num mt-1 text-[11px] text-[var(--ti-text-secondary)]">
                        {sub.account_login_id} &bull; Stake ${sub.stake_override.toFixed(2)} &bull; TP $
                        {sub.take_profit.toFixed(0)} / SL ${sub.stop_loss.toFixed(0)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleToggle(sub.id)}
                        className="rounded-lg border p-2 hover:border-emerald-500/40"
                        style={{ borderColor: "var(--ti-border-strong)" }}
                        title={sub.status === "active" ? "Pause" : "Resume"}
                      >
                        {sub.status === "active" ? (
                          <Pause className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <Play className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUnsubscribe(sub.id)}
                        className="rounded-lg border border-rose-500/30 p-2 text-rose-400 hover:bg-rose-500/10"
                        title="Unsubscribe"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Strategy Leaderboard */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {strategies.map((st, idx) => (
              <div
                key={st.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border p-5"
                style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          #{idx + 1}
                        </span>
                        <h3 className="text-base font-extrabold">{st.name}</h3>
                        {st.is_featured && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                            TOP
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--ti-text-secondary)]">{st.description}</p>
                    </div>
                    <span className="font-mono-num text-lg font-extrabold text-emerald-500">
                      +${st.total_pnl.toFixed(2)}
                    </span>
                  </div>

                  <Sparkline points={st.sparkline} />

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl p-2" style={{ backgroundColor: "var(--ti-bg-elevated)" }}>
                      <div className="text-[10px] uppercase text-[var(--ti-text-muted)]">Win Rate</div>
                      <div className="font-mono-num font-bold text-emerald-400">{st.win_rate}%</div>
                    </div>
                    <div className="rounded-xl p-2" style={{ backgroundColor: "var(--ti-bg-elevated)" }}>
                      <div className="text-[10px] uppercase text-[var(--ti-text-muted)]">Max DD</div>
                      <div className="font-mono-num font-bold text-rose-400">{st.drawdown}%</div>
                    </div>
                    <div className="rounded-xl p-2" style={{ backgroundColor: "var(--ti-bg-elevated)" }}>
                      <div className="text-[10px] uppercase text-[var(--ti-text-muted)]">Risk</div>
                      <div className="font-bold uppercase">{st.risk_level}</div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => (user ? setSelected(st) : openConnectModal())}
                  className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                >
                  {user ? "Subscribe & Auto-Copy" : "Connect Deriv to Copy"}
                </button>
              </div>
            ))}
          </div>

          {selected && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
              <form
                onSubmit={(e) => void handleSubscribe(e)}
                className="relative w-full max-w-md space-y-4 rounded-2xl border p-6"
                style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-strong)" }}
              >
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="absolute right-4 top-4 rounded-lg p-1 text-[var(--ti-text-muted)] hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>

                <h3 className="text-base font-extrabold">Subscribe: {selected.name}</h3>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stake ($)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.35"
                      value={stakeOverride}
                      onChange={(e) => setStakeOverride(e.target.value)}
                      className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold outline-none"
                      style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Take Profit</label>
                    <input
                      type="number"
                      step="1"
                      value={takeProfit}
                      onChange={(e) => setTakeProfit(e.target.value)}
                      className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold text-emerald-500 outline-none"
                      style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stop Loss</label>
                    <input
                      type="number"
                      step="1"
                      value={stopLoss}
                      onChange={(e) => setStopLoss(e.target.value)}
                      className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold text-rose-500 outline-none"
                      style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                    />
                  </div>
                </div>

                {isReal && (
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-300">
                    <input
                      type="checkbox"
                      checked={confirmReal}
                      onChange={(e) => setConfirmReal(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>Confirm real-money copying on {user?.active_account?.login_id}</span>
                  </label>
                )}

                {err && <p className="text-xs text-rose-400">{err}</p>}

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Activate Copy Subscription</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </WorkspaceShell>
  );
}
