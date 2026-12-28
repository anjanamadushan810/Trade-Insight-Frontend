import Link from "next/link";
import { ArrowLeft, Copy } from "lucide-react";

export default function CopyTradingPlaceholderPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      <div
        className="w-full max-w-lg rounded-2xl border p-7"
        style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-500">
          <Copy className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold">Copy Trading Marketplace</h1>
        <p className="mt-2 text-sm text-[var(--ti-text-secondary)]">
          Strategy leaderboard and server-side follower execution will be built in Phase 5.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </Link>
      </div>
    </div>
  );
}
