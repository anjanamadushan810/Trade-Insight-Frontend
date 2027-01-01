"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Bell,
  Check,
  ChevronDown,
  FlaskConical,
  Globe,
  LogIn,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  UserCircle,
  Wallet,
} from "lucide-react";
import type { PlatformAnnouncement } from "@/types/platform";
import { logoutSession, switchDerivAccount } from "@/services/derivOAuth";
import { useShallow } from "zustand/react/shallow";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { useUiStore } from "@/stores/uiStore";

interface TopbarProps {
  announcements: PlatformAnnouncement[];
  onConnectClick: () => void;
}

export function Topbar({ announcements, onConnectClick }: TopbarProps) {
  const { theme, toggleTheme, setMobileMenuOpen } = useUiStore();
  const { user, activeBalance, isSandbox } = useAuthStore();
  const { symbol, spot, pipSize, lastDigit, wsStatus } = useTickStore(
    useShallow((s) => ({
      symbol: s.symbol,
      spot: s.spot,
      pipSize: s.pipSize,
      lastDigit: s.lastDigit,
      wsStatus: s.wsStatus,
    }))
  );
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  const activeAccount = user?.active_account ?? null;
  const isReal = activeAccount?.account_type === "real";
  const marketLabel =
    SUPPORTED_MARKETS.find((m) => m.symbol === symbol)?.label ?? symbol;

  async function handleSwitch(loginId: string) {
    if (switching || loginId === activeAccount?.login_id) return;
    setSwitching(loginId);
    try {
      const updated = await switchDerivAccount(loginId);
      addConsoleEntry({
        level: "info",
        category: "system",
        message: `Switched to ${updated.active_account?.login_id} (${updated.active_account?.account_type.toUpperCase()})`,
      });
      setAccountOpen(false);
    } catch (err) {
      addConsoleEntry({
        level: "error",
        category: "system",
        message: err instanceof Error ? err.message : "Account switch failed",
      });
    } finally {
      setSwitching(null);
    }
  }

  async function handleLogout() {
    await logoutSession();
    setAccountOpen(false);
    addConsoleEntry({
      level: "warn",
      category: "system",
      message: "Signed out of Trade Insight session.",
    });
  }

  return (
    <header
      className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur-md lg:px-6"
      style={{
        backgroundColor: "var(--ti-bg-topbar)",
        borderColor: "var(--ti-border-subtle)",
      }}
    >
      {/* Left: Mobile menu + Account Pill + Live Ticker */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border lg:hidden"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Account Switcher Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => (user ? setAccountOpen((v) => !v) : onConnectClick())}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition ${
              isReal
                ? "border-[#FF5416]/50 bg-[#FF5416]/12"
                : "hover:border-[#FF5416]/45"
            }`}
            style={
              isReal
                ? undefined
                : {
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-surface)",
                  }
            }
          >
            {activeAccount ? (
              <>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    isReal
                      ? "bg-[#FF5416]/20 text-[#FF6B35]"
                      : "bg-[#22C55E]/15 text-[#22C55E]"
                  }`}
                >
                  {isReal ? "Real Live" : "Demo"}
                </span>
                <span className="hidden sm:inline font-mono-num text-[11px] text-[var(--ti-text-secondary)]">
                  {activeAccount.login_id}
                </span>
                <span className="font-mono-num font-bold">
                  {activeBalance !== null
                    ? `${activeBalance.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} ${activeAccount.currency}`
                    : `— ${activeAccount.currency}`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--ti-text-muted)]" />
              </>
            ) : (
              <>
                <span className="rounded-md bg-[#FF5416]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#FF6B35]">
                  Guest
                </span>
                <span className="font-semibold text-[var(--ti-text-secondary)]">Preview Mode</span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--ti-text-muted)]" />
              </>
            )}
          </button>

          {accountOpen && user && (
            <div
              className="absolute left-0 mt-2 w-72 rounded-2xl border p-3 shadow-2xl z-50"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-strong)",
              }}
            >
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                  My Accounts {isSandbox ? "· Sandbox" : ""}
                </span>
                <button
                  type="button"
                  onClick={() => setAccountOpen(false)}
                  className="text-xs text-[var(--ti-text-muted)] hover:text-[var(--ti-text-primary)]"
                >
                  Close
                </button>
              </div>

              {user.needs_reconnect && (
                <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-2 text-[11px] text-[#F59E0B]">
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  <span>Session expired (~1h). Reconnect Deriv to resume live trades.</span>
                </div>
              )}

              <div className="space-y-1.5">
                {user.accounts.map((acc) => {
                  const real = acc.account_type === "real";
                  return (
                    <button
                      key={acc.login_id}
                      type="button"
                      disabled={switching === acc.login_id}
                      onClick={() => void handleSwitch(acc.login_id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                        acc.is_active
                          ? "border-[#FF5416]/55 bg-[#FF5416]/12"
                          : "hover:border-[#FF5416]/35"
                      }`}
                      style={
                        acc.is_active
                          ? undefined
                          : {
                              borderColor: "var(--ti-border-subtle)",
                              backgroundColor: "var(--ti-bg-elevated)",
                            }
                      }
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                            real
                              ? "bg-[#FF5416]/15 text-[#FF6B35]"
                              : "bg-[#22C55E]/15 text-[#22C55E]"
                          }`}
                        >
                          {real ? (
                            <Wallet className="h-3.5 w-3.5" />
                          ) : (
                            <FlaskConical className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div>
                          <div className="font-mono-num font-bold">{acc.login_id}</div>
                          <div className="text-[10px] uppercase text-[var(--ti-text-muted)]">
                            {real ? "Real Account" : "Demo Account"} &bull; {acc.currency}
                          </div>
                        </div>
                      </div>
                      {acc.is_active && <Check className="h-4 w-4 text-[#FF6B35]" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 space-y-1.5 border-t pt-2.5" style={{ borderColor: "var(--ti-border-subtle)" }}>
                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    href="/account"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition hover:border-[#FF5416]/50"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <UserCircle className="h-3.5 w-3.5 text-[#FF6B35]" />
                    <span>Account</span>
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition hover:border-[#FF5416]/50"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <Settings className="h-3.5 w-3.5 text-[#FF6B35]" />
                    <span>Settings</span>
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 py-2 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/20"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log out</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Market Ticker Pill */}
        <div
          className="hidden md:flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <span className="relative flex h-2 w-2">
            {wsStatus === "live" && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-75" />
            )}
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                wsStatus === "live"
                  ? "bg-[#22C55E]"
                  : wsStatus === "offline"
                  ? "bg-[#EF4444]"
                  : "bg-[#FF5416]"
              }`}
            />
          </span>
          <Activity className="h-3.5 w-3.5 text-[#FF6B35]" />
          <span className="font-semibold">{marketLabel.replace("Volatility ", "V")}</span>
          <span className="font-mono-num font-bold text-[var(--ti-text-primary)]">
            {spot !== null ? spot.toFixed(pipSize) : "Syncing..."}
          </span>
          {lastDigit !== null && (
            <span className="rounded bg-[#FF5416]/18 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#FF6B35]">
              D:{lastDigit}
            </span>
          )}
        </div>
      </div>

      {/* Right: Language, Theme, Alerts, Crisp White Login/Connect CTA */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition hover:border-[#FF5416]/45"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
          title="Language"
        >
          <Globe className="h-3.5 w-3.5 text-[var(--ti-text-secondary)]" />
          <span>EN</span>
        </button>

        <Link
          href="/settings"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:border-[#FF5416]/45"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
          aria-label="Platform settings"
          title="Settings & Risk Limits"
        >
          <Settings className="h-4 w-4 text-[var(--ti-text-secondary)]" />
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:border-[#FF5416]/45"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
          aria-label="Toggle theme"
          title="Switch Dark / Light theme"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-[#FF6B35]" />
          ) : (
            <Moon className="h-4 w-4 text-[#EA4C1D]" />
          )}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setAlertsOpen((v) => !v)}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:border-[#FF5416]/45"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-surface)",
            }}
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {announcements.length > 0 && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#FF5416]" />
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
                  What&apos;s New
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
                    className="block rounded-xl border p-2.5 transition hover:border-[#FF5416]/45"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{item.title}</span>
                      <span className="rounded bg-[#FF5416]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#FF6B35]">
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

        {!user ? (
          <button
            type="button"
            onClick={onConnectClick}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:opacity-90 active:scale-[0.98]"
            style={{
              backgroundColor: "var(--ti-cta-primary-bg)",
              color: "var(--ti-cta-primary-text)",
              boxShadow: "var(--ti-cta-primary-shadow)",
            }}
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Connect Deriv</span>
          </button>
        ) : user.needs_reconnect ? (
          <button
            type="button"
            onClick={onConnectClick}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5416] px-3.5 py-2 text-xs font-extrabold text-white"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Reconnect</span>
          </button>
        ) : null}
      </div>
    </header>
  );
}

export function SecurityNoticePill() {
  const user = useAuthStore((s) => s.user);
  const isReal = user?.active_account?.account_type === "real";

  if (!isReal) return null;

  return (
    <div className="flex items-center gap-2 rounded-xl border border-[#FF5416]/45 bg-[#FF5416]/10 px-3.5 py-2 text-xs text-[#FF6B35]">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        <strong>REAL ACCOUNT ACTIVE ({user?.active_account?.login_id}):</strong> Trades executed on
        this account use live funds. Verify Stake and Stop-Loss limits before launching bots.
      </span>
    </div>
  );
}
