"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Loader2, Play, Store } from "lucide-react";
import { startAiAutoTrader, type ContractKind } from "@/services/botApi";
import { fetchBotPresets, type BotPresetItem } from "@/services/ecosystemApi";
import { useAuthStore } from "@/stores/authStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";

export default function BotStorePage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [presets, setPresets] = useState<BotPresetItem[]>([]);
  const [category, setCategory] = useState<string>("All");
  const [launching, setLaunching] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void fetchBotPresets().then(setPresets).catch(() => null);
  }, []);

  const categories = ["All", "Digits", "Rise/Fall", "Accumulator"];
  const visible =
    category === "All" ? presets : presets.filter((p) => p.category === category);

  function downloadPreset(preset: BotPresetItem) {
    const blob = new Blob([JSON.stringify(preset, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${preset.slug}.tradeinsight.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function deployPreset(preset: BotPresetItem, openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    if (user.active_account?.account_type === "real") {
      router.push(preset.bot_route);
      return;
    }
    setMsg(null);
    setLaunching(preset.slug);
    try {
      await startAiAutoTrader({
        bot_slug: preset.slug,
        mode: "cloud_pilot",
        market: preset.market,
        contract_type: preset.contract_type as ContractKind,
        strategy: preset.strategy,
        stake: preset.stake,
        take_profit: preset.take_profit,
        stop_loss: preset.stop_loss,
        duration: preset.contract_type === "CALL" || preset.contract_type === "PUT" ? 5 : 1,
        duration_unit: "t",
        multiplier: preset.multiplier,
        max_steps: preset.max_steps,
        barrier: preset.barrier ?? undefined,
        growth_rate: preset.contract_type === "ACCU" ? 0.02 : undefined,
        confirm_real: false,
      });
      router.push("/bots/cloud-pilot");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to deploy preset");
    } finally {
      setLaunching(null);
    }
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                  <Store className="h-5 w-5 text-emerald-500" />
                  <h1 className="text-xl font-extrabold tracking-tight">Bot Preset Store</h1>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                    CURATED
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Download JSON strategy presets or deploy directly into Cloud Pilot in 1 click.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    category === cat
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                      : "text-[var(--ti-text-secondary)]"
                  }`}
                  style={
                    category === cat
                      ? undefined
                      : { borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }
                  }
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {msg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
              {msg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {visible.map((preset) => (
              <div
                key={preset.slug}
                className="flex flex-col justify-between gap-4 rounded-2xl border p-5"
                style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase text-[var(--ti-text-muted)]">
                        {preset.category} &bull; {preset.market}
                      </span>
                      <h2 className="mt-0.5 text-base font-extrabold">{preset.name}</h2>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        preset.tier === "PRO"
                          ? "bg-amber-500/15 text-amber-400"
                          : "bg-emerald-500/15 text-emerald-400"
                      }`}
                    >
                      {preset.tier}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--ti-text-secondary)]">
                    {preset.description}
                  </p>

                  <div className="flex flex-wrap gap-2 font-mono-num text-[11px]">
                    <span className="rounded-lg bg-white/5 px-2 py-1">
                      Stake ${preset.stake.toFixed(2)}
                    </span>
                    <span className="rounded-lg bg-emerald-500/10 px-2 py-1 text-emerald-400">
                      TP +${preset.take_profit.toFixed(0)}
                    </span>
                    <span className="rounded-lg bg-rose-500/10 px-2 py-1 text-rose-400">
                      SL -${preset.stop_loss.toFixed(0)}
                    </span>
                    <span className="rounded-lg bg-white/5 px-2 py-1">{preset.strategy}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => downloadPreset(preset)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold hover:border-emerald-500/40"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download JSON</span>
                  </button>
                  <button
                    type="button"
                    disabled={launching !== null}
                    onClick={() => void deployPreset(preset, openConnectModal)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                  >
                    {launching === preset.slug ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    )}
                    <span>Deploy Preset</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}
