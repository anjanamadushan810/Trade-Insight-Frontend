"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, Radar, ShieldCheck, TrendingUp } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";

const GUIDES = [
  {
    icon: ShieldCheck,
    title: "Backend-Custody Deriv OAuth & Risk Guard",
    summary:
      "How Trade Insight keeps your Deriv OAuth tokens encrypted on FastAPI, isolates browser market feeds to Tier-A public sockets, and enforces Stop-Loss limits.",
    route: "/",
  },
  {
    icon: Radar,
    title: "Mastering Last-Digit Analysis (Digit Pulse & Matrix Grid)",
    summary:
      "Understanding 25–1000 tick windows, hot/cold digit variance, Even/Odd streaks, and choosing Digit Differs vs. Over/Under barriers.",
    route: "/bots/digit-pulse",
  },
  {
    icon: TrendingUp,
    title: "Accumulator Growth Rates (1%–5%) Explained",
    summary:
      "How Deriv Accumulator contracts compound tick-by-tick within range barriers and how to set realistic Take-Profit targets in Growth Engine.",
    route: "/bots/growth-engine",
  },
];

export default function GuidesPage() {
  return (
    <WorkspaceShell>
      {() => (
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
                <BookOpen className="h-5 w-5 text-emerald-500" />
                <h1 className="text-xl font-extrabold tracking-tight">Trade Insight Academy</h1>
              </div>
              <p className="text-xs text-[var(--ti-text-secondary)]">
                Practical risk management and quantitative strategy documentation for Deriv synthetic indices.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {GUIDES.map((g) => {
              const Icon = g.icon;
              return (
                <div
                  key={g.title}
                  className="flex flex-col justify-between gap-4 rounded-2xl border p-5"
                  style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
                >
                  <div className="space-y-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h2 className="text-sm font-extrabold">{g.title}</h2>
                    <p className="text-xs leading-relaxed text-[var(--ti-text-secondary)]">
                      {g.summary}
                    </p>
                  </div>
                  <Link
                    href={g.route}
                    className="inline-flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold text-emerald-500 hover:border-emerald-500/45"
                    style={{ borderColor: "var(--ti-border-strong)" }}
                  >
                    Open Tool Workspace &rarr;
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}
