"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";

const LEGAL_COPY: Record<string, { title: string; paragraphs: string[] }> = {
  privacy: {
    title: "Privacy Policy",
    paragraphs: [
      "Trade Insight encrypts all Deriv OAuth credentials server-side using AES-256-GCM and never stores Deriv OAuth tokens in browser cookies or localStorage.",
      "Session telemetry, trade journal records, and strategy preferences are stored solely to operate your account, display analytics, and enforce server-side Stop-Loss and Take-Profit guardrails.",
    ],
  },
  terms: {
    title: "Terms of Service",
    paragraphs: [
      "Trade Insight provides market analysis tools, automated bot execution interfaces, and strategy presets for Deriv accounts. You remain solely responsible for your account parameters, stake sizing, and risk limits.",
      "Automated strategies, including Martingale recovery and Cloud Pilot execution, can incur rapid losses during unfavorable market streaks. Always validate new presets on a Demo account before enabling Real-account execution.",
    ],
  },
  disclaimer: {
    title: "Risk Disclaimer",
    paragraphs: [
      "Trading synthetic indices, options, and accumulators carries substantial financial risk and may result in the loss of your entire capital. Past performance of any bot preset, signal, or copy-trading strategy does not guarantee future results.",
      "Trade Insight is an independent quantitative trading platform and is not affiliated with, endorsed by, or owned by Deriv.",
    ],
  },
};

export default function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const doc = LEGAL_COPY[slug] ?? LEGAL_COPY.disclaimer;

  return (
    <WorkspaceShell>
      {() => (
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border hover:border-emerald-500/40"
              style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-500" />
              <h1 className="text-xl font-extrabold">{doc.title}</h1>
            </div>
          </div>

          <div
            className="space-y-4 rounded-2xl border p-6 text-sm leading-relaxed text-[var(--ti-text-secondary)]"
            style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
          >
            {doc.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}
