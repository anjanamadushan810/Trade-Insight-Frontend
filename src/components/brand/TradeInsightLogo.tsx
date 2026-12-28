export function TradeInsightLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F0B90B] to-[#D99B06] shadow-[0_6px_18px_-4px_rgba(240,185,11,0.5)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#0B0E11]" fill="none" aria-hidden="true">
          <path
            d="M4 16.5L9.5 11L13.5 14.5L20 7.5"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 7.5H20V12"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-extrabold tracking-tight text-[#EAECEF]">
            Trade <span className="text-[#F0B90B]">Insight</span>
          </span>
          <span className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#848E9C]">
            Pro Exchange
          </span>
        </div>
      )}
    </div>
  );
}
