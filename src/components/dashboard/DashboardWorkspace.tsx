"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck, X } from "lucide-react";
import type { PlatformBootstrap } from "@/types/platform";
import { Sidebar } from "@/components/layout/Sidebar";
import { SecurityNoticePill, Topbar } from "@/components/layout/Topbar";
import { MobileDock } from "@/components/layout/MobileDock";
import { CommandDeck } from "@/components/dashboard/CommandDeck";
import { ToolsCatalog } from "@/components/dashboard/ToolsCatalog";

export function DashboardWorkspace({ bootstrap }: { bootstrap: PlatformBootstrap }) {
  const [connectModalOpen, setConnectModalOpen] = useState(false);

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
            onLaunchClick={() => setConnectModalOpen(true)}
          />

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
                Phase 0 Foundation &bull; Obsidian Emerald Quant
              </span>
            </div>
            <p className="mt-2.5 leading-relaxed">
              Risk Warning: Trading synthetic indices and options contracts carries substantial risk
              and may result in loss of capital. Trade Insight is independent and not affiliated with Deriv.
            </p>
          </footer>
        </main>
      </div>

      <MobileDock onTradeClick={() => setConnectModalOpen(true)} />

      {/* Phase 1 OAuth Preview Modal */}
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

            <h3 className="mt-4 text-lg font-extrabold">Connect Your Deriv Account</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ti-text-secondary)]">
              Phase 0 UI shell is ready. In <strong>Phase 1</strong>, this button triggers the
              backend-custody Deriv OAuth2 PKCE flow (<code className="text-emerald-500">/api/v1/deriv/oauth/client</code> &rarr;{" "}
              <code className="text-emerald-500">/deriv/callback</code>) so Deriv tokens never touch browser storage.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConnectModalOpen(false)}
                className="rounded-xl border px-4 py-2 text-xs font-semibold"
                style={{ borderColor: "var(--ti-border-strong)" }}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
