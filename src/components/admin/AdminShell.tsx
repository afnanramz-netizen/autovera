"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  CalendarClock,
  CarFront,
  ChartColumn,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Store,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { SignOutButton } from "@/components/account/SignOutButton";
import {
  ADMIN_PAGES,
  adminHref,
  type AdminPageKey,
} from "@/components/admin/nav";
import { Overlay } from "@/components/ui/Overlay";
import { cn } from "@/lib/utils";
import { useAdminWaiting } from "@/stores/admin";

const ICONS: Record<AdminPageKey, LucideIcon> = {
  overview: LayoutDashboard,
  vehicles: CarFront,
  customers: Users,
  enquiries: MessageSquare,
  bookings: CalendarClock,
  analytics: ChartColumn,
  activity: History,
  settings: Settings,
};

/* ---------- The collapsed / open choice, kept in this browser ---------- */

const KEY = "autovera-admin-sidebar";
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}
function readCollapsed() {
  try {
    return window.localStorage.getItem(KEY) === "collapsed";
  } catch {
    return false;
  }
}
function writeCollapsed(value: boolean) {
  try {
    window.localStorage.setItem(KEY, value ? "collapsed" : "open");
  } catch {
    // Private browsing: the choice just lasts until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

/* ---------- The links ---------- */

function NavList({
  preview,
  collapsed,
  onNavigate,
}: {
  preview: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const waiting = useAdminWaiting();
  const groups = ["Menu", "System"] as const;

  const isActive = (page: (typeof ADMIN_PAGES)[number]) => {
    const href = adminHref(page, preview);
    return page.key === "overview"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="Admin Command Center"
      className="flex-1 overflow-y-auto px-3 py-2"
    >
      {groups.map((group) => (
        <div key={group} className="mb-6">
          <p
            className={cn(
              "tracking-luxe text-muted/70 mb-2 px-3 text-[0.65rem] font-semibold uppercase",
              collapsed && "sr-only",
            )}
          >
            {group}
          </p>
          <ul className="space-y-0.5">
            {ADMIN_PAGES.filter((page) => page.group === group).map((page) => {
              const Icon = ICONS[page.key];
              const active = isActive(page);
              const badge =
                page.key === "enquiries"
                  ? waiting.enquiries
                  : page.key === "bookings"
                    ? waiting.bookings
                    : null;
              return (
                <li key={page.key}>
                  <Link
                    href={adminHref(page, preview)}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? page.label : undefined}
                    className={cn(
                      "group relative flex h-11 items-center gap-3.5 px-3 text-[0.66rem] font-semibold tracking-[0.18em] whitespace-nowrap uppercase transition-colors duration-300",
                      collapsed && "justify-center px-0",
                      active
                        ? "bg-gold/[0.09] text-gold"
                        : "text-silver hover:bg-ivory/[0.04] hover:text-ivory",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "bg-gold absolute inset-y-2 left-0 w-0.5 transition-opacity duration-300",
                        active ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <Icon
                      className="size-[1.1rem] shrink-0"
                      strokeWidth={1.4}
                    />
                    <span className={cn(collapsed && "sr-only")}>
                      {page.label}
                    </span>
                    {badge !== null && badge > 0 && (
                      <span
                        className={cn(
                          "bg-gold text-obsidian flex h-4 min-w-4 items-center justify-center px-1 text-[0.65rem] leading-none font-bold tracking-normal",
                          collapsed ? "absolute top-1.5 right-2" : "ml-auto",
                        )}
                      >
                        <span aria-hidden>{badge > 99 ? "99+" : badge}</span>
                        <span className="sr-only">{badge} waiting</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarFoot({ collapsed }: { collapsed: boolean }) {
  const row =
    "text-silver hover:bg-ivory/[0.04] hover:text-ivory flex h-11 w-full items-center gap-3.5 px-3 text-[0.66rem] font-semibold tracking-[0.18em] whitespace-nowrap uppercase transition-colors duration-300 disabled:opacity-50";
  return (
    <div className="border-ivory/10 space-y-0.5 border-t p-3">
      <Link
        href="/"
        title={collapsed ? "Back to Marketplace" : undefined}
        className={cn(row, collapsed && "justify-center px-0")}
      >
        <Store className="size-[1.1rem] shrink-0" strokeWidth={1.4} />
        <span className={cn(collapsed && "sr-only")}>Back to Marketplace</span>
      </Link>
      <SignOutButton>
        {({ leaving, leave }) => (
          <button
            type="button"
            onClick={leave}
            disabled={leaving}
            title={collapsed ? "Sign Out" : undefined}
            className={cn(row, collapsed && "justify-center px-0")}
          >
            <LogOut className="size-[1.1rem] shrink-0" strokeWidth={1.4} />
            <span className={cn(collapsed && "sr-only")}>
              {leaving ? "Signing out" : "Sign Out"}
            </span>
          </button>
        )}
      </SignOutButton>
    </div>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/admin"
      aria-label="AUTOVÉRA Admin Command Center"
      className={cn(
        "border-ivory/10 flex h-16 shrink-0 items-center border-b px-5",
        collapsed && "justify-center px-0",
      )}
    >
      {collapsed ? (
        <span className="text-ivory font-serif text-2xl">
          A<span className="text-gold">V</span>
        </span>
      ) : (
        <span className="min-w-0">
          <span className="text-ivory block font-serif text-xl font-medium tracking-[0.3em]">
            AUTOV<span className="text-gold">É</span>RA
          </span>
          <span className="tracking-luxe text-gold/80 mt-0.5 block text-[0.65rem] font-semibold uppercase">
            Command Center
          </span>
        </span>
      )}
    </Link>
  );
}

/*
  The frame around every administrator page.

  Wide screens: a sidebar down the left that can be folded to icons (the
  choice is remembered in this browser). Narrow screens: a bar on top with
  a menu button that opens the same links as a drawer.

  This frame is not what keeps customers out. Every page checks the signed-in
  account on the server, and the database refuses anyone who is not an
  administrator (see src/lib/admin/access.ts).
*/
export function AdminShell({
  identity,
  preview = false,
  banner,
  children,
}: {
  /** Who is signed in (filled in a moment after the frame appears). */
  identity: ReactNode;
  preview?: boolean;
  banner?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const [drawerFor, setDrawerFor] = useState<string | null>(null);
  const drawer = drawerFor === pathname;

  // The drawer remembers the page it was opened on, so it is closed on any
  // other page without needing to be told.

  const current = ADMIN_PAGES.find((page) => {
    const href = adminHref(page, preview);
    return page.key === "overview"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  });

  return (
    <div className="bg-obsidian text-ivory relative min-h-dvh">
      <a
        href="#admin-main"
        className="bg-gold text-obsidian fixed top-3 left-3 z-[90] -translate-y-20 px-4 py-2 text-xs font-semibold tracking-[0.16em] uppercase focus:translate-y-0"
      >
        Skip to content
      </a>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_55%_70%_at_20%_0%,rgba(198,166,107,0.10),transparent_70%)]"
      />

      {/* Wide screens: the sidebar. */}
      <aside
        className={cn(
          "border-ivory/10 bg-charcoal/95 fixed inset-y-0 left-0 z-40 hidden flex-col border-r backdrop-blur-xl transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex",
          collapsed ? "w-[4.75rem]" : "w-[17rem]",
        )}
      >
        <Brand collapsed={collapsed} />
        <NavList preview={preview} collapsed={collapsed} />
        <SidebarFoot collapsed={collapsed} />
      </aside>

      <div
        className={cn(
          "relative transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          collapsed ? "lg:pl-[4.75rem]" : "lg:pl-[17rem]",
        )}
      >
        <header className="border-ivory/10 bg-obsidian/85 sticky top-0 z-30 flex h-16 items-center gap-4 border-b px-4 backdrop-blur-xl md:px-8">
          <button
            type="button"
            onClick={() => setDrawerFor(pathname)}
            aria-label="Open the menu"
            className="text-silver hover:text-gold -ml-2 flex size-10 items-center justify-center transition-colors lg:hidden"
          >
            <Menu className="size-5" strokeWidth={1.4} />
          </button>
          <button
            type="button"
            onClick={() => writeCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand the sidebar" : "Fold the sidebar"}
            aria-pressed={collapsed}
            className="text-silver hover:text-gold hidden size-10 items-center justify-center transition-colors lg:flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-5" strokeWidth={1.4} />
            ) : (
              <PanelLeftClose className="size-5" strokeWidth={1.4} />
            )}
          </button>
          <p className="tracking-luxe text-muted min-w-0 flex-1 truncate text-[0.65rem] font-semibold uppercase">
            <span className="hidden sm:inline">Command Center · </span>
            <span className="text-ivory">{current?.label ?? "Admin"}</span>
          </p>
          {identity}
        </header>

        {/* The site's own <main> already wraps this page: a second one would
            be announced as a nested main landmark. */}
        <div
          id="admin-main"
          tabIndex={-1}
          className="relative px-4 py-8 outline-none md:px-8 md:py-10"
        >
          <div className="mx-auto w-full max-w-[88rem]">
            {banner}
            {children}
          </div>
        </div>
      </div>

      {/* Narrow screens: the same links in a drawer. */}
      <Overlay
        open={drawer}
        onClose={() => setDrawerFor(null)}
        label="Admin menu"
        variant="drawerLeft"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <Brand collapsed={false} />
            </div>
            <button
              type="button"
              onClick={() => setDrawerFor(null)}
              aria-label="Close the menu"
              className="text-silver hover:text-gold border-ivory/10 flex size-16 shrink-0 items-center justify-center border-b transition-colors"
            >
              <X className="size-5" strokeWidth={1.4} />
            </button>
          </div>
          <NavList
            preview={preview}
            collapsed={false}
            onNavigate={() => setDrawerFor(null)}
          />
          <SidebarFoot collapsed={false} />
        </div>
      </Overlay>
    </div>
  );
}

/** Hands the server's counts of waiting enquiries and requests to the sidebar. */
export function WaitingSync({
  enquiries,
  bookings,
}: {
  enquiries: number | null;
  bookings: number | null;
}) {
  useEffect(() => {
    useAdminWaiting.getState().set({ enquiries, bookings });
  }, [enquiries, bookings]);
  return null;
}

/** Who is signed in, for the top bar. */
export function AdminWho({
  name,
  email,
  avatarUrl,
  initials,
}: {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  initials: string;
}) {
  return (
    <Link
      href="/admin/settings"
      className="group flex items-center gap-3"
      aria-label="Your administrator settings"
    >
      <span className="hidden min-w-0 text-right sm:block">
        <span className="text-ivory block max-w-48 truncate text-sm leading-tight">
          {name?.trim() || "Administrator"}
        </span>
        {email && (
          <span className="text-muted block max-w-48 truncate text-[0.68rem] leading-tight">
            {email}
          </span>
        )}
      </span>
      <span className="border-gold/40 bg-charcoal group-hover:border-gold flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border transition-colors">
        {avatarUrl ? (
          // A private, short-lived link: not for the image optimiser.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="size-full object-cover" />
        ) : (
          <span aria-hidden className="text-gold font-serif text-base">
            {initials}
          </span>
        )}
      </span>
    </Link>
  );
}
