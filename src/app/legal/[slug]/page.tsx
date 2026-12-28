import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default async function LegalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      <div
        className="w-full max-w-xl rounded-2xl border p-7"
        style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-500">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold capitalize">
          Trade Insight &mdash; {slug}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ti-text-secondary)]">
          Trading synthetic indices and options carries substantial risk of capital loss.
          Trade Insight is an independent analytics and automation platform and is not affiliated with Deriv.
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
