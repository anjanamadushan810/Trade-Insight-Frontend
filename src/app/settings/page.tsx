"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Moon,
  Palette,
  RotateCcw,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Sun,
  UserCircle,
  Volume2,
} from "lucide-react";
import { stopAiAutoTrader } from "@/services/botApi";
import { useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import {
  useSettingsStore,
  type DefaultRecoveryStrategy,
} from "@/stores/settingsStore";
import { SUPPORTED_MARKETS } from "@/stores/tickStore";
import { useUiStore } from "@/stores/uiStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";

function playTestChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore audio context autoplay errors
  }
}

export default function SettingsPage() {
  const { theme, setTheme } = useUiStore();
  const sessionsByBot = useBotStore((s) => s.sessionsByBot);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);
  const settings = useSettingsStore();

  const [stoppingAll, setStoppingAll] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const activeRunningSessions = Object.values(sessionsByBot).filter((s) =>
    ["running", "analyzing", "open_trade", "paused"].includes(s.status)
  );

  function notifySaved(msg: string) {
    setSavedNotice(msg);
    setTimeout(() => {
      setSavedNotice((cur) => (cur === msg ? null : cur));
    }, 2500);
  }

  async function handleEmergencyStopAll() {
    if (stoppingAll || activeRunningSessions.length === 0) return;
    setStoppingAll(true);
    try {
      await Promise.allSettled(
        activeRunningSessions.map((s) =>
          s.sessionId ? stopAiAutoTrader(s.sessionId, s.botSlug) : Promise.resolve(null)
        )
      );
      addConsoleEntry({
        level: "warn",
        category: "trades",
        message: `Emergency Stop triggered: halted ${activeRunningSessions.length} active bot session(s).`,
      });
      notifySaved(`Stopped ${activeRunningSessions.length} active bot(s) safely.`);
    } finally {
      setStoppingAll(false);
    }
  }

  return (
    <WorkspaceShell>
      {() => (
        <div className="space-y-6">
          {/* Header + My Account | Settings Switcher */}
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
                  <Settings className="h-5 w-5 text-[#FF5416]" />
                  <h1 className="text-xl font-extrabold tracking-tight">Platform Settings</h1>
                  <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FF5416]">
                    RISK GUARDRAILS &amp; PREFERENCES
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Configure global safety limits, default bot presets, sound/Telegram alerts, and theme preferences.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {savedNotice && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold"
                  style={{
                    borderColor: "var(--ti-profit)",
                    backgroundColor: "var(--ti-profit-soft)",
                    color: "var(--ti-profit)",
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{savedNotice}</span>
                </span>
              )}

              <div
                className="inline-flex rounded-xl border p-1 text-xs font-bold"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <Link
                  href="/account"
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[var(--ti-text-secondary)] transition hover:text-[var(--ti-text-primary)]"
                >
                  <UserCircle className="h-3.5 w-3.5" />
                  <span>My Account</span>
                </Link>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#FF6B35] to-[#FF5416] px-3.5 py-1.5 text-white shadow-sm"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Settings</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* 1. Global Risk Guardrails (Left 7 Cols) */}
            <section
              className="space-y-4 rounded-2xl border p-5 xl:col-span-7"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[#FF5416]" />
                  <h2 className="text-sm font-extrabold">Global Risk Guardrails</h2>
                </div>
                <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
                  CAPITAL PROTECTION
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                <div
                  className="space-y-2 rounded-xl border p-3.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <label className="font-bold">Personal Max Stake Cap ($)</label>
                    <span className="font-mono-num text-[10.5px] font-bold text-[#FF5416]">
                      Deriv Max: $5,000
                    </span>
                  </div>
                  <input
                    type="number"
                    min="5"
                    max="5000"
                    step="5"
                    value={settings.personalMaxStake}
                    onChange={(e) => {
                      const val = Math.max(5, Math.min(5000, Number(e.target.value) || 5));
                      settings.updateSettings({ personalMaxStake: val });
                      notifySaved("Max stake cap updated.");
                    }}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 text-sm font-extrabold outline-none focus:border-[#FF5416]"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[25, 50, 100, 500, 5000].map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => {
                          settings.updateSettings({ personalMaxStake: cap });
                          notifySaved(`Personal cap set to $${cap}.`);
                        }}
                        className={`rounded-lg border px-2 py-0.5 font-mono-num text-[10px] font-bold cursor-pointer ${
                          settings.personalMaxStake === cap
                            ? "border-[#FF5416] bg-[#FF5416] text-white"
                            : "text-[var(--ti-text-secondary)]"
                        }`}
                        style={
                          settings.personalMaxStake === cap
                            ? undefined
                            : {
                                borderColor: "var(--ti-border-subtle)",
                                backgroundColor: "var(--ti-bg-surface)",
                              }
                        }
                      >
                        ${cap}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className="space-y-2 rounded-xl border p-3.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold">Daily Loss Limit ($)</label>
                    <input
                      type="checkbox"
                      checked={settings.dailyLossGuardEnabled}
                      onChange={(e) => {
                        settings.updateSettings({ dailyLossGuardEnabled: e.target.checked });
                        notifySaved("Daily loss guard toggled.");
                      }}
                      className="accent-[#FF5416] cursor-pointer"
                    />
                  </div>
                  <input
                    type="number"
                    min="5"
                    step="5"
                    disabled={!settings.dailyLossGuardEnabled}
                    value={settings.dailyLossLimit}
                    onChange={(e) => {
                      const val = Math.max(5, Number(e.target.value) || 5);
                      settings.updateSettings({ dailyLossLimit: val });
                      notifySaved("Daily loss limit updated.");
                    }}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 text-sm font-extrabold text-[var(--ti-danger)] outline-none disabled:opacity-45"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }}
                  />
                  <p className="text-[10.5px] text-[var(--ti-text-muted)]">
                    Recommended safety guardrail so one bad session cannot exceed your daily budget.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div
                  className="flex items-center justify-between rounded-xl border px-3.5 py-3"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div>
                    <div className="font-bold">Max Concurrent Bots</div>
                    <div className="text-[10.5px] text-[var(--ti-text-muted)]">
                      Server allows up to 5 running bots
                    </div>
                  </div>
                  <select
                    value={settings.maxConcurrentBots}
                    onChange={(e) => {
                      settings.updateSettings({ maxConcurrentBots: Number(e.target.value) });
                      notifySaved("Concurrency cap updated.");
                    }}
                    className="font-mono-num rounded-lg border px-2.5 py-1.5 font-extrabold outline-none"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} Bot{n > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <label
                  className="flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-3"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div>
                    <div className="font-bold">Real-Account Confirm Lock</div>
                    <div className="text-[10.5px] text-[var(--ti-text-muted)]">
                      Require checkbox before live funds run
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.requireRealConfirm}
                    onChange={(e) => {
                      settings.updateSettings({ requireRealConfirm: e.target.checked });
                      notifySaved("Real-money confirmation updated.");
                    }}
                    className="h-4 w-4 accent-[#FF5416]"
                  />
                </label>
              </div>

              {/* Emergency Stop All Bots */}
              <div
                className="flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                style={{
                  borderColor: "var(--ti-danger)",
                  backgroundColor: "var(--ti-danger-soft)",
                }}
              >
                <div>
                  <div className="text-xs font-extrabold text-[var(--ti-danger)]">
                    Emergency Kill Switch
                  </div>
                  <p className="text-[11px] text-[var(--ti-text-secondary)]">
                    {activeRunningSessions.length > 0
                      ? `${activeRunningSessions.length} active bot session(s) currently running.`
                      : "No background server bots running right now."}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={stoppingAll || activeRunningSessions.length === 0}
                  onClick={() => void handleEmergencyStopAll()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-extrabold text-white transition hover:brightness-110 disabled:opacity-45 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{stoppingAll ? "Stopping..." : "Stop All Running Bots"}</span>
                </button>
              </div>
            </section>

            {/* 2. Appearance & Display Preferences (Right 5 Cols) */}
            <section
              className="space-y-4 rounded-2xl border p-5 xl:col-span-5"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[#FF5416]" />
                <h2 className="text-sm font-extrabold">Appearance &amp; Display</h2>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTheme("dark");
                    notifySaved("Switched to Dark Mode.");
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-3 font-extrabold transition cursor-pointer ${
                    theme === "dark"
                      ? "border-[#FF5416] bg-[#FF5416]/15 text-[#FF5416]"
                      : "text-[var(--ti-text-secondary)]"
                  }`}
                  style={
                    theme === "dark"
                      ? undefined
                      : {
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }
                  }
                >
                  <Moon className="h-4 w-4" />
                  <span>Dark Mode</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTheme("light");
                    notifySaved("Switched to Light Mode.");
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-3 font-extrabold transition cursor-pointer ${
                    theme === "light"
                      ? "border-[#FF5416] bg-[#FF5416]/15 text-[#FF5416]"
                      : "text-[var(--ti-text-secondary)]"
                  }`}
                  style={
                    theme === "light"
                      ? undefined
                      : {
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }
                  }
                >
                  <Sun className="h-4 w-4" />
                  <span>Light Mode</span>
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div
                  className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <span className="font-bold">Journal Timezone</span>
                  <select
                    value={settings.timezoneMode}
                    onChange={(e) => {
                      settings.updateSettings({
                        timezoneMode: e.target.value as "local" | "utc",
                      });
                      notifySaved("Timezone preference saved.");
                    }}
                    className="rounded-lg border px-2.5 py-1 font-bold outline-none"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }}
                  >
                    <option value="local">Local Browser Time</option>
                    <option value="utc">UTC / GMT</option>
                  </select>
                </div>

                <label
                  className="flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div>
                    <div className="font-bold">Compact Dashboard Cards</div>
                    <div className="text-[10.5px] text-[var(--ti-text-muted)]">
                      Fit more bot cards cleanly on smaller screens
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.compactCards}
                    onChange={(e) => {
                      settings.updateSettings({ compactCards: e.target.checked });
                      notifySaved("Layout preference saved.");
                    }}
                    className="h-4 w-4 accent-[#FF5416]"
                  />
                </label>
              </div>

              <div className="border-t pt-3" style={{ borderColor: "var(--ti-border-subtle)" }}>
                <button
                  type="button"
                  onClick={() => {
                    settings.resetDefaults();
                    notifySaved("All preferences reset to defaults.");
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold text-[var(--ti-text-secondary)] transition hover:border-[#FF5416] hover:text-[var(--ti-text-primary)] cursor-pointer"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset All Settings to Defaults</span>
                </button>
              </div>
            </section>
          </div>

          {/* Bottom Row: Default Bot Presets + Alerts & Notifications */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* 3. Default Trading Presets */}
            <section
              className="space-y-4 rounded-2xl border p-5 xl:col-span-6"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#FF5416]" />
                <h2 className="text-sm font-extrabold">Default Bot Trading Presets</h2>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                    Default Market
                  </label>
                  <select
                    value={settings.defaultMarket}
                    onChange={(e) => {
                      settings.updateSettings({ defaultMarket: e.target.value });
                      notifySaved("Default market updated.");
                    }}
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    {SUPPORTED_MARKETS.map((m) => (
                      <option key={m.symbol} value={m.symbol}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                    Default Recovery Mode
                  </label>
                  <select
                    value={settings.defaultStrategy}
                    onChange={(e) => {
                      settings.updateSettings({
                        defaultStrategy: e.target.value as DefaultRecoveryStrategy,
                      });
                      notifySaved("Default strategy saved.");
                    }}
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <option value="martingale">Martingale (Scale on Loss)</option>
                    <option value="fixed">Same Stake (Fixed)</option>
                    <option value="anti_martingale">Anti-Martingale (Scale on Win)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                    Base Stake ($)
                  </label>
                  <input
                    type="number"
                    min="0.35"
                    step="0.5"
                    value={settings.defaultStake}
                    onChange={(e) => {
                      settings.updateSettings({
                        defaultStake: Math.max(0.35, Number(e.target.value) || 0.35),
                      });
                      notifySaved("Default stake updated.");
                    }}
                    className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold outline-none"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                    Target Profit ($)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="1"
                    value={settings.defaultTakeProfit}
                    onChange={(e) => {
                      settings.updateSettings({
                        defaultTakeProfit: Math.max(0.5, Number(e.target.value) || 10),
                      });
                      notifySaved("Default Target Profit updated.");
                    }}
                    className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold text-[var(--ti-profit)] outline-none"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                    Stop Loss ($)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="1"
                    value={settings.defaultStopLoss}
                    onChange={(e) => {
                      settings.updateSettings({
                        defaultStopLoss: Math.max(0.5, Number(e.target.value) || 10),
                      });
                      notifySaved("Default Stop Loss updated.");
                    }}
                    className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold text-[var(--ti-danger)] outline-none"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                    Max Steps
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={settings.defaultMaxSteps}
                    onChange={(e) => {
                      settings.updateSettings({
                        defaultMaxSteps: Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 5))),
                      });
                      notifySaved("Default Max Steps updated.");
                    }}
                    className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold outline-none"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  />
                </div>
              </div>
            </section>

            {/* 4. Notifications, Sound Effects & Telegram Hook */}
            <section
              className="space-y-4 rounded-2xl border p-5 xl:col-span-6"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#FF5416]" />
                  <h2 className="text-sm font-extrabold">Sound &amp; Alert Notifications</h2>
                </div>
                <button
                  type="button"
                  onClick={playTestChime}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:border-[#FF5416] cursor-pointer"
                  style={{
                    borderColor: "var(--ti-border-strong)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#FF5416]" />
                  <span>Test Sound</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                {(
                  [
                    {
                      key: "soundOnWin",
                      title: "Sound on Trade Win",
                      desc: "Soft chime when a contract settles Won",
                    },
                    {
                      key: "soundOnLoss",
                      title: "Sound on Trade Loss",
                      desc: "Alert tone when a trade settles Lost",
                    },
                    {
                      key: "soundOnLimitStop",
                      title: "Alert on TP / SL Hit",
                      desc: "Notify immediately when bot halts",
                    },
                    {
                      key: "browserAlerts",
                      title: "Browser Desktop Alerts",
                      desc: "Pop up notification if tab is in background",
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div>
                      <div className="font-bold">{item.title}</div>
                      <div className="text-[10px] text-[var(--ti-text-muted)]">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings[item.key]}
                      onChange={(e) => {
                        settings.updateSettings({ [item.key]: e.target.checked });
                        notifySaved("Alert setting saved.");
                      }}
                      className="h-4 w-4 accent-[#FF5416]"
                    />
                  </label>
                ))}
              </div>

              {/* Telegram Bot Hook */}
              <div
                className="space-y-2 rounded-xl border p-3.5 text-xs"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold">Telegram TP/SL Alerts</span>
                    <span className="ml-2 rounded bg-[#FF5416]/15 px-1.5 py-0.5 text-[9.5px] font-bold text-[#FF5416]">
                      Webhook Ready
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.telegramEnabled}
                    onChange={(e) => {
                      settings.updateSettings({ telegramEnabled: e.target.checked });
                      notifySaved("Telegram toggle saved.");
                    }}
                    className="h-4 w-4 accent-[#FF5416]"
                  />
                </div>
                <input
                  type="text"
                  disabled={!settings.telegramEnabled}
                  value={settings.telegramHandle}
                  onChange={(e) =>
                    settings.updateSettings({ telegramHandle: e.target.value })
                  }
                  placeholder="@your_telegram_username or Chat ID"
                  className="w-full rounded-xl border px-3 py-2 text-xs font-semibold outline-none disabled:opacity-45"
                  style={{
                    borderColor: "var(--ti-border-strong)",
                    backgroundColor: "var(--ti-bg-surface)",
                  }}
                />
              </div>
            </section>
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}
