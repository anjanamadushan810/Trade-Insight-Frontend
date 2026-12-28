"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid3X3, Home, Menu, Play, Terminal } from "lucide-react";
import { useUiStore } from "@/stores/uiStore";

export function MobileDock({ onTradeClick }: { onTradeClick: () => void }) {
  const pathname = usePathname();
  const { setMobileMenuOpen } = useUiStore();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t px-2 py-2 backdrop-blur-md lg:hidden"
      style={{
        backgroundColor: "var(--ti-bg-topbar)",
        borderColor: "var(--ti-border-subtle)",
      }}
      aria-label="Mobile quick navigation"
    >
      <Link
        href="/"
        className={`flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-semibold ${
          pathname === "/" ? "text-[#F0B90B]" : "text-[var(--ti-text-secondary)]"
        }`}
      >
        <Home className="h-4 w-4" />
        <span>Home</span>
      </Link>

      <a
        href="#tools-catalog"
        className="flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-semibold text-[var(--ti-text-secondary)]"
      >
        <Grid3X3 className="h-4 w-4" />
        <span>Bots</span>
      </a>

      <button
        type="button"
        onClick={onTradeClick}
        className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F0B90B] to-[#D99B06] text-[#0B0E11] shadow-[0_8px_24px_-4px_rgba(240,185,11,0.65)]"
        aria-label="Start trading"
      >
        <Play className="h-5 w-5 fill-current" />
      </button>

      <a
        href="#execution-console"
        className="flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-semibold text-[var(--ti-text-secondary)]"
      >
        <Terminal className="h-4 w-4" />
        <span>Console</span>
      </a>

      <button
        type="button"
        onClick={() => setMobileMenuOpen(true)}
        className="flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-semibold text-[var(--ti-text-secondary)]"
      >
        <Menu className="h-4 w-4" />
        <span>Menu</span>
      </button>
    </nav>
  );
}
