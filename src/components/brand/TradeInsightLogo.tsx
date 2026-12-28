export function TradeInsightLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/20 via-emerald-500/10 to-amber-500/15 shadow-[0_0_20px_-6px_rgba(16,185,129,0.55)]">
        <svg
          viewBox="0 0 28 28"
          className="h-5 w-5 text-emerald-400"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 18.5L10.2 12.3L14.6 16.2L23.5 7.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18.2 7.5H23.5V12.8"
            stroke="#F59E0B"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="10.2" cy="12.3" r="1.8" fill="currentColor" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-extrabold tracking-tight text-white">
            Trade <span className="text-emerald-400">Insight</span>
          </span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Quant Terminal
          </span>
        </div>
      )}
    </div>
  );
}
