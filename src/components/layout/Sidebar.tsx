"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Grid3X3,
  LayoutDashboard,
  Moon,
  Radar,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import { TradeInsightLogo } from "@/components/brand/TradeInsightLogo";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

const PRIMARY_NAV = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, badge: null },
  { label: "AI Signals", href: "/signals", icon: Sparkles, badge: "LIVE" },
  { label: "Strategy Builder", href: "/bots/strategy-vault", icon: Bot, badge: null },
  { label: "Copy Trading", href: "/copy-trading", icon: Copy, badge: "FREE" },
  { label: "Bot Store", href: "/bot-store", icon: Store, badge: "FREE" },
];

const QUICK_BOTS = [
  { label: "Digit Pulse", href: "/bots/digit-pulse", icon: Radar },
  { label: "Matrix Grid", href: "/bots/matrix-grid", icon: Grid3X3 },
  { label: "Cloud Pilot", href: "/bots/cloud-pilot", icon: Cloud },
  { label: "Growth Engine", href: "/bots/growth-engine", icon: TrendingUp },
];

const SUPPORT_NAV = [
  { label: "Tick Radar", href: "/bots/tick-radar", icon: Activity },
  { label: "Academy", href: "/guides", icon: BookOpen },
  { label: "Risk & Legal", href: "/legal/disclaimer", icon: ShieldCheck },
];

export function Sidebar() {
  const pathname = usePathname();
  const {
    theme,
    toggleTheme,
    sidebarCollapsed,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
  } = useUiStore();
  const { user, activeBalance } = useAuthStore();
  const activeAcc = user?.active_account;
  const isReal = activeAcc?.account_type === "real";

  const renderLink = (
    item: {
      label: string;
      href: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: string | null;
    }
  ) => {
    const active = pathname === item.href;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileMenuOpen(false)}
        title={sidebarCollapsed ? item.label : undefined}
        className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
          active
            ? "bg-indigo-500/18 text-white shadow-[inset_3px_0_0_#6366F1]"
            : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
        } ${sidebarCollapsed ? "justify-center px-2" : ""}`}
      >
        <Icon
          className={`h-[17px] w-[17px] shrink-0 transition-colors ${
            active ? "text-indigo-400" : "text-slate-500 group-hover:text-indigo-300"
          }`}
        />
        {!sidebarCollapsed && (
          <>
            <span className="truncate">{item.label}</span>
            {item.badge && (
              <span
                className={`ml-auto rounded-md px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide ${
                  item.badge === "LIVE"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-indigo-500/25 text-indigo-300"
                }`}
              >
                {item.badge}
              </span>
            )}
          </>
        )}
      </Link>
    );
  };

  return (
    <>
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh shrink-0 flex-col border-r border-white/[0.06] transition-all duration-200 lg:sticky lg:top-0 lg:z-30 lg:h-dvh ${
          sidebarCollapsed ? "w-[74px]" : "w-[248px]"
        } ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        style={{ backgroundColor: "var(--ti-bg-sidebar)" }}
        aria-label="Primary navigation"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.06] px-4">
          <Link href="/" className="overflow-hidden" onClick={() => setMobileMenuOpen(false)}>
            <TradeInsightLogo collapsed={sidebarCollapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean Account Badge (when signed in) */}
        {!sidebarCollapsed && activeAcc && (
          <div
            className={`mx-3 mt-4 rounded-xl border p-3 ${
              isReal
                ? "border-amber-500/35 bg-amber-500/10"
                : "border-white/10 bg-white/[0.04]"
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>{activeAcc.login_id}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[9.5px] ${
                  isReal
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-indigo-500/25 text-indigo-300"
                }`}
              >
                {isReal ? "Real Live" : "Demo"}
              </span>
            </div>
            <p className="font-mono-num mt-1 text-sm font-bold text-white">
              {activeBalance !== null
                ? `${activeBalance.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} ${activeAcc.currency}`
                : `— ${activeAcc.currency}`}
            </p>
          </div>
        )}

        <nav className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Workspace
              </p>
            )}
            <div className="space-y-1">{PRIMARY_NAV.map(renderLink)}</div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Bot Suite
              </p>
            )}
            <div className="space-y-1">{QUICK_BOTS.map(renderLink)}</div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Resources
              </p>
            )}
            <div className="space-y-1">{SUPPORT_NAV.map(renderLink)}</div>
          </div>
        </nav>

        <div className="shrink-0 border-t border-white/[0.06] p-3 space-y-1">
          <button
            type="button"
            onClick={toggleTheme}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.05] hover:text-white transition ${
              sidebarCollapsed ? "justify-center px-2" : ""
            }`}
            title="Switch Light / Dark Theme"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4 text-indigo-400 shrink-0" />
            ) : (
              <Sun className="h-4 w-4 text-amber-400 shrink-0" />
            )}
            {!sidebarCollapsed && (
              <span>{theme === "light" ? "Dark Mode" : "Light Mode"}</span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleSidebar}
            className={`hidden lg:flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:bg-white/[0.05] hover:text-white transition ${
              sidebarCollapsed ? "justify-center px-2" : ""
            }`}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4 shrink-0" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
