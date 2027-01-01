export function TradeInsightLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF5416] to-[#B91C1C] shadow-[0_6px_20px_-4px_rgba(255,84,22,0.75)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" aria-hidden="true">
          <path
            d="M4.5 16.5L10.5 7.5M10 16.5L16 7.5M15.5 16.5L19.5 10.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-extrabold tracking-tight text-[var(--ti-sidebar-text-primary)]">
            Trade <span className="text-[#FF5416]">Insight</span>
          </span>
          <span className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[var(--ti-sidebar-text-muted)]">
            Pro Terminal
          </span>
        </div>
      )}
    </div>
  );
}
