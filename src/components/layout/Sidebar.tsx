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
            ? "text-[var(--ti-sidebar-active-text)] shadow-[inset_3px_0_0_#FF5416]"
            : "text-[var(--ti-text-secondary)] hover:bg-[var(--ti-sidebar-hover)] hover:text-[var(--ti-text-primary)]"
        } ${sidebarCollapsed ? "justify-center px-2" : ""}`}
        style={active ? { background: "var(--ti-sidebar-active-bg)" } : undefined}
      >
        <Icon
          className={`h-[17px] w-[17px] shrink-0 transition-colors ${
            active
              ? "text-[#FF5416]"
              : "text-[var(--ti-text-muted)] group-hover:text-[#FF5416]"
          }`}
        />
        {!sidebarCollapsed && (
          <>
            <span className="truncate">{item.label}</span>
            {item.badge && (
              <span
                className={`ml-auto rounded-md px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide ${
                  item.badge === "LIVE"
                    ? "bg-[#22C55E]/15 text-[#22C55E]"
                    : "bg-[#FF5416]/20 text-[#FF6B35]"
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
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh shrink-0 flex-col border-r transition-all duration-200 lg:sticky lg:top-0 lg:z-30 lg:h-dvh ${
          sidebarCollapsed ? "w-[74px]" : "w-[248px]"
        } ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        style={{
          backgroundColor: "var(--ti-bg-sidebar)",
          borderColor: "var(--ti-border-subtle)",
        }}
        aria-label="Primary navigation"
      >
        <div
          className="flex h-16 shrink-0 items-center justify-between border-b px-4"
          style={{ borderColor: "var(--ti-border-subtle)" }}
        >
          <Link href="/" className="overflow-hidden" onClick={() => setMobileMenuOpen(false)}>
            <TradeInsightLogo collapsed={sidebarCollapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-[var(--ti-text-secondary)] hover:bg-[var(--ti-sidebar-hover)] hover:text-[var(--ti-text-primary)] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Account Badge (when signed in) */}
        {!sidebarCollapsed && activeAcc && (
          <div
            className={`mx-3 mt-4 rounded-xl border p-3 ${
              isReal ? "border-[#FF5416]/45 bg-[#FF5416]/10" : ""
            }`}
            style={
              isReal
                ? undefined
                : {
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-sidebar-badge-bg)",
                  }
            }
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--ti-text-secondary)]">
              <span>{activeAcc.login_id}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[9.5px] ${
                  isReal
                    ? "bg-[#FF5416]/20 text-[#FF5416]"
                    : "bg-[#22C55E]/15 text-[var(--ti-profit)]"
                }`}
              >
                {isReal ? "Real Live" : "Demo"}
              </span>
            </div>
            <p className="font-mono-num mt-1 text-sm font-bold text-[var(--ti-text-primary)]">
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
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ti-text-muted)]">
                Workspace
              </p>
            )}
            <div className="space-y-1">{PRIMARY_NAV.map(renderLink)}</div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ti-text-muted)]">
                Bot Suite
              </p>
            )}
            <div className="space-y-1">{QUICK_BOTS.map(renderLink)}</div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ti-text-muted)]">
                Resources
              </p>
            )}
            <div className="space-y-1">{SUPPORT_NAV.map(renderLink)}</div>
          </div>
        </nav>

        <div
          className="shrink-0 border-t p-3 space-y-1"
          style={{ borderColor: "var(--ti-border-subtle)" }}
        >
          <button
            type="button"
            onClick={toggleTheme}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-[var(--ti-text-secondary)] hover:bg-[var(--ti-sidebar-hover)] hover:text-[var(--ti-text-primary)] transition ${
              sidebarCollapsed ? "justify-center px-2" : ""
            }`}
            title="Switch Dark / Light Theme"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-[#FF6B35] shrink-0" />
            ) : (
              <Moon className="h-4 w-4 text-[#EA4C1D] shrink-0" />
            )}
            {!sidebarCollapsed && (
              <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleSidebar}
            className={`hidden lg:flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-[var(--ti-text-muted)] hover:bg-[var(--ti-sidebar-hover)] hover:text-[var(--ti-text-primary)] transition ${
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
