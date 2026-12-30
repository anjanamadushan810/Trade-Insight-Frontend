import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { FALLBACK_BOOTSTRAP } from "@/lib/catalogFallback";
import { DigitPulseWorkspace } from "@/components/bots/DigitPulseWorkspace";
import { DigitPulseProWorkspace } from "@/components/bots/DigitPulseProWorkspace";
import { TickRadarWorkspace } from "@/components/bots/TickRadarWorkspace";
import { MultiMarketSuiteWorkspace } from "@/components/bots/MultiMarketSuiteWorkspace";
import { TwinExecutionWorkspace } from "@/components/bots/TwinExecutionWorkspace";
import { StrategyBotWorkspace } from "@/components/bots/StrategyBotWorkspace";
import { GrowthEngineWorkspace } from "@/components/bots/GrowthEngineWorkspace";
import { CloudPilotWorkspace } from "@/components/bots/CloudPilotWorkspace";
import { QuickDigitPadWorkspace } from "@/components/bots/QuickDigitPadWorkspace";
import { PrecisionStrikeWorkspace } from "@/components/bots/PrecisionStrikeWorkspace";

export default async function BotWorkspacePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (slug === "digit-pulse") return <DigitPulseWorkspace />;
  if (slug === "digit-pulse-pro") return <DigitPulseProWorkspace />;
  if (slug === "tick-radar") return <TickRadarWorkspace />;
  if (slug === "multi-strike") return <MultiMarketSuiteWorkspace mode="multi-strike" />;
  if (slug === "matrix-grid") return <MultiMarketSuiteWorkspace mode="matrix-grid" />;
  if (slug === "digit-pad") return <QuickDigitPadWorkspace />;
  if (slug === "twin-execution") return <TwinExecutionWorkspace />;
  if (slug === "strategy-vault") return <StrategyBotWorkspace mode="strategy-vault" />;
  if (slug === "precision-strike") return <PrecisionStrikeWorkspace />;
  if (slug === "precision-classic") return <StrategyBotWorkspace mode="precision-classic" />;
  if (slug === "growth-engine") return <GrowthEngineWorkspace />;
  if (slug === "cloud-pilot") return <CloudPilotWorkspace />;

  const tool = FALLBACK_BOOTSTRAP.tools.find((t) => t.slug === slug);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      <div
        className="w-full max-w-lg rounded-2xl border p-7"
        style={{
          backgroundColor: "var(--ti-bg-surface)",
          borderColor: "var(--ti-border-subtle)",
        }}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-500">
          <Layers className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold">
          {tool ? tool.name : slug} Workspace
        </h1>
        <p className="mt-2 text-sm text-[var(--ti-text-secondary)]">
          {tool
            ? tool.tagline
            : "This server-side bot workspace is scheduled for Phase 5."}
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
