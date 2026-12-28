export function TradeInsightLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-cyan-500 shadow-[0_6px_18px_-4px_rgba(79,70,229,0.6)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" aria-hidden="true">
          <path
            d="M4 16.5L9.5 11L13.5 14.5L20 7.5"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 7.5H20V12"
            stroke="#67E8F9"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-extrabold tracking-tight text-white">
            Trade <span className="text-indigo-400">Insight</span>
          </span>
          <span className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            Trading Suite
          </span>
        </div>
      )}
    </div>
  );
}
