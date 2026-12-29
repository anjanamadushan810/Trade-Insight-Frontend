"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Store } from "lucide-react";
import { FALLBACK_BOOTSTRAP, fetchBootstrap } from "@/lib/catalogFallback";
import type { BotCatalogItem } from "@/types/platform";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { ToolsCatalog } from "@/components/dashboard/ToolsCatalog";

export default function BotStorePage() {
  const [tools, setTools] = useState<BotCatalogItem[]>(FALLBACK_BOOTSTRAP.tools);

  useEffect(() => {
    void fetchBootstrap()
      .then((data) => {
        if (data.tools && data.tools.length > 0) {
          setTools(data.tools);
        }
      })
      .catch(() => null);
  }, []);

  return (
    <WorkspaceShell>
      {() => (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition hover:border-[var(--ti-accent-primary)]"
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
                  <Store className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                  <h1 className="text-xl font-extrabold tracking-tight">Bot Preset Store</h1>
                  <span
                    className="rounded-full px-2.5 py-0.5 font-mono-num text-[11px] font-bold"
                    style={{
                      backgroundColor: "var(--ti-accent-glow)",
                      color: "var(--ti-accent-primary)",
                    }}
                  >
                    {tools.length} Bots
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  All Deriv Trading Bots &amp; Analysis Tools — zero downloads, instant execution.
                </p>
              </div>
            </div>
          </div>

          <ToolsCatalog tools={tools} hideTitle />
        </div>
      )}
    </WorkspaceShell>
  );
}
