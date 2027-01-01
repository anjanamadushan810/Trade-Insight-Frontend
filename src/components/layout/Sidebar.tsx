"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  Copy,
  Grid3X3,
  LayoutDashboard,
  Moon,
  Radar,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  UserCircle,
  X,
} from "lucide-react";
import { TradeInsightLogo } from "@/components/brand/TradeInsightLogo";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

const PRIMARY_NAV = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, badge: null, iconColor: "text-[#FF5416]" },
  { label: "AI Signals", href: "/signals", icon: Sparkles, badge: "LIVE", iconColor: "text-[#10B981]" },
  { label: "Strategy Builder", href: "/bots/strategy-vault", icon: Bot, badge: null, iconColor: "text-[#6366F1]" },
  { label: "Copy Trading", href: "/copy-trading", icon: Copy, badge: "FREE", iconColor: "text-[#0EA5E9]" },
  { label: "Bot Store", href: "/bot-store", icon: Store, badge: "FREE", iconColor: "text-[#F43F5E]" },
];

const QUICK_BOTS = [
  { label: "Digit Pulse", href: "/bots/digit-pulse", icon: Radar, iconColor: "text-[#FF5416]" },
  { label: "Matrix Grid", href: "/bots/matrix-grid", icon: Grid3X3, iconColor: "text-[#EC4899]" },
  { label: "Growth Engine", href: "/bots/growth-engine", icon: TrendingUp, iconColor: "text-[#F59E0B]" },
];

const SUPPORT_NAV = [
  { label: "Academy", href: "/guides", icon: BookOpen, iconColor: "text-[#3B82F6]" },
  { label: "My Account", href: "/account", icon: UserCircle, iconColor: "text-[#8B5CF6]" },
  { label: "Settings", href: "/settings", icon: Settings, iconColor: "text-[#14B8A6]" },
  { label: "Risk & Legal", href: "/legal/disclaimer", icon: ShieldCheck, iconColor: "text-[#D97706]" },
];

const SIDEBAR_SCROLL_KEY = "ti-sidebar-scroll-top";
let cachedSidebarScrollTop: number | null = null;

function readSavedSidebarScroll(): number | null {
  if (cachedSidebarScrollTop !== null) return cachedSidebarScrollTop;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SIDEBAR_SCROLL_KEY);
    if (raw === null) return null;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      cachedSidebarScrollTop = parsed;
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeSavedSidebarScroll(top: number) {
  cachedSidebarScrollTop = top;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(top));
  } catch {
    // ignore storage errors
  }
}

export function Sidebar() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement | null>(null);
  const isRestoringScrollRef = useRef(false);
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

  const handleNavScroll = () => {
    if (isRestoringScrollRef.current || !navRef.current) return;
    writeSavedSidebarScroll(navRef.current.scrollTop);
  };

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const saved = readSavedSidebarScroll();
    if (saved !== null && saved > 0) {
      isRestoringScrollRef.current = true;
      nav.scrollTop = saved;
      const rafId = window.requestAnimationFrame(() => {
        if (navRef.current) {
          navRef.current.scrollTop = saved;
        }
        isRestoringScrollRef.current = false;
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    const activeLink = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (activeLink) {
      const navRect = nav.getBoundingClientRect();
      const itemRect = activeLink.getBoundingClientRect();
      if (itemRect.bottom > navRect.bottom || itemRect.top < navRect.top) {
        activeLink.scrollIntoView({ block: "nearest" });
      }
    }
  }, [pathname, activeAcc?.login_id, sidebarCollapsed]);

  const renderLink = (
    item: {
      label: string;
      href: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: string | null;
      iconColor?: string;
    }
  ) => {
    const active = pathname === item.href;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={() => {
          if (navRef.current) {
            writeSavedSidebarScroll(navRef.current.scrollTop);
          }
          setMobileMenuOpen(false);
        }}
        title={sidebarCollapsed ? item.label : undefined}
        className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
          active
            ? "text-[var(--ti-sidebar-active-text)] shadow-[inset_3px_0_0_#FF5416]"
            : "text-[var(--ti-sidebar-text-secondary)] hover:bg-[var(--ti-sidebar-hover)] hover:text-[var(--ti-sidebar-text-primary)]"
        } ${sidebarCollapsed ? "justify-center px-2" : ""}`}
        style={active ? { background: "var(--ti-sidebar-active-bg)" } : undefined}
      >
        <Icon
          className={`h-[17px] w-[17px] shrink-0 transition-transform duration-150 group-hover:scale-110 ${
            active
              ? "text-[#FF5416]"
              : item.iconColor ?? "text-[var(--ti-sidebar-text-muted)] group-hover:text-[#FF5416]"
          }`}
        />
        {!sidebarCollapsed && (
          <>
            <span className="truncate">{item.label}</span>
            {item.badge && (
              <span
                className={`ml-auto rounded-md px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide ${
                  item.badge === "LIVE"
                    ? "bg-[#16A34A] text-white shadow-[0_2px_8px_-2px_rgba(22,163,74,0.5)]"
                    : "bg-gradient-to-r from-[#FF5416] to-[#F97316] text-white shadow-[0_2px_8px_-2px_rgba(255,84,22,0.45)]"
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
          background: "var(--ti-bg-sidebar)",
          borderColor: "var(--ti-sidebar-border)",
        }}
        aria-label="Primary navigation"
      >
        <div
          className="relative flex h-16 shrink-0 items-center justify-between border-b px-4 overflow-hidden"
          style={{ borderColor: "var(--ti-sidebar-border)" }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none -left-8 -top-8 absolute h-24 w-24 rounded-full bg-[#FF5416]/18 blur-2xl"
          />
          <Link href="/" className="relative overflow-hidden" onClick={() => setMobileMenuOpen(false)}>
            <TradeInsightLogo collapsed={sidebarCollapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="relative rounded-lg p-1.5 text-[var(--ti-sidebar-text-secondary)] hover:bg-[var(--ti-sidebar-hover)] hover:text-[var(--ti-sidebar-text-primary)] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Account Badge (when signed in) */}
        {!sidebarCollapsed && activeAcc && (
          <div
            className={`mx-3 mt-4 rounded-xl border p-3 ${
              isReal ? "border-[#FF5416]/45 bg-[#FF5416]/12" : ""
            }`}
            style={
              isReal
                ? undefined
                : {
                    borderColor: "var(--ti-sidebar-border)",
                    backgroundColor: "var(--ti-sidebar-badge-bg)",
                  }
            }
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--ti-sidebar-text-secondary)]">
              <span>{activeAcc.login_id}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                  isReal
                    ? "bg-[#FF5416] text-white"
                    : "bg-[#16A34A] text-white"
                }`}
              >
                {isReal ? "Real Live" : "Demo"}
              </span>
            </div>
            <p className="font-mono-num mt-1 text-sm font-bold text-[var(--ti-sidebar-text-primary)]">
              {activeBalance !== null
                ? `${activeBalance.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} ${activeAcc.currency}`
                : `— ${activeAcc.currency}`}
            </p>
          </div>
        )}

        <nav
          ref={navRef}
          onScroll={handleNavScroll}
          className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4"
        >
          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ti-sidebar-text-muted)]">
                Workspace
              </p>
            )}
            <div className="space-y-1">{PRIMARY_NAV.map(renderLink)}</div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ti-sidebar-text-muted)]">
                Bot Suite
              </p>
            )}
            <div className="space-y-1">{QUICK_BOTS.map(renderLink)}</div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ti-sidebar-text-muted)]">
                Resources
              </p>
            )}
            <div className="space-y-1">{SUPPORT_NAV.map(renderLink)}</div>
          </div>
        </nav>

        <div
          className="shrink-0 border-t p-3 space-y-1"
          style={{ borderColor: "var(--ti-sidebar-border)" }}
        >
          <button
            type="button"
            onClick={toggleTheme}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-[var(--ti-sidebar-text-secondary)] hover:bg-[var(--ti-sidebar-hover)] hover:text-[var(--ti-sidebar-text-primary)] transition ${
              sidebarCollapsed ? "justify-center px-2" : ""
            }`}
            title="Switch Dark / Light Theme"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-[#FF6B35] shrink-0" />
            ) : (
              <Moon className="h-4 w-4 text-[#FF7A45] shrink-0" />
            )}
            {!sidebarCollapsed && (
              <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleSidebar}
            className={`hidden lg:flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-[var(--ti-sidebar-text-muted)] hover:bg-[var(--ti-sidebar-hover)] hover:text-[var(--ti-sidebar-text-primary)] transition ${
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
