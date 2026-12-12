"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  Bell,
  CalendarClock,
  CarFront,
  Heart,
  LayoutDashboard,
  MessageSquare,
  Palette,
  Settings,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import {
  ACCOUNT_PAGES,
  type AccountPageKey,
} from "@/components/account/dashboard/nav";
import { cn } from "@/lib/utils";
import { useAccount } from "@/stores/account";

const ICONS: Record<AccountPageKey, LucideIcon> = {
  overview: LayoutDashboard,
  profile: UserRound,
  wishlist: Heart,
  vehicles: CarFront,
  configurations: Palette,
  bookings: CalendarClock,
  enquiries: MessageSquare,
  notifications: Bell,
  settings: Settings,
};

/*
  The dashboard's own navigation.

  One list, drawn two ways: down the side on a wide screen, and as a strip
  that scrolls sideways under the site's bar on a narrow one. It is the same
  links either way, so a keyboard or a screen reader meets them once.
*/
export function AccountNav({
  preview = false,
  initialUnread,
}: {
  /** True in the development preview, where the pages live elsewhere. */
  preview?: boolean;
  /** Unread notifications as the server counted them, if it could. */
  initialUnread?: number | null;
}) {
  const pathname = usePathname();
  const stored = useAccount((state) => state.unread);
  const unread = stored ?? initialUnread ?? 0;
  const current = useRef<HTMLAnchorElement>(null);

  const hrefOf = (page: (typeof ACCOUNT_PAGES)[number]) =>
    preview ? `/dev/account/${page.key}` : `/account${page.path}`;
  const isActive = (page: (typeof ACCOUNT_PAGES)[number]) => {
    const href = hrefOf(page);
    return page.key === "overview" && !preview
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  };

  // On a narrow screen the strip scrolls: keep the current page in view.
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  return (
    <nav
      aria-label="Your account"
      className="border-ivory/10 bg-obsidian sticky top-20 z-30 -mx-6 mt-6 border-y md:-mx-10 lg:static lg:z-auto lg:mx-0 lg:mt-8 lg:border-0 lg:bg-transparent"
    >
      <ul className="flex [scrollbar-width:none] overflow-x-auto px-3 md:px-7 lg:flex-col lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {ACCOUNT_PAGES.map((page) => {
          const Icon = ICONS[page.key];
          const active = isActive(page);
          const count = page.key === "notifications" ? unread : 0;
          return (
            <li key={page.key} className="relative shrink-0">
              <Link
                ref={active ? current : undefined}
                href={hrefOf(page)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-13 items-center gap-3 border-b-2 px-3.5 text-[0.66rem] font-semibold tracking-[0.18em] whitespace-nowrap uppercase transition-colors duration-300 lg:h-12 lg:border-b-0 lg:border-l-2 lg:px-5",
                  active
                    ? "border-gold text-gold lg:bg-gold/[0.06]"
                    : "text-silver hover:text-ivory lg:border-ivory/10 lg:hover:border-ivory/40 border-transparent",
                )}
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.4} />
                <span>{page.label}</span>
                {count > 0 && (
                  <span className="bg-gold text-obsidian flex h-4 min-w-4 items-center justify-center px-1 text-[0.65rem] leading-none font-bold tracking-normal lg:ml-auto">
                    <span aria-hidden>{count > 99 ? "99+" : count}</span>
                    <span className="sr-only">{count} unread</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Hands the server's count of unread notifications to the rest of the site
 * (the mark beside "Account" in the site's bar reads the same number).
 */
export function UnreadSync({ count }: { count: number | null }) {
  useEffect(() => {
    if (count !== null) useAccount.getState().setUnread(count);
  }, [count]);
  return null;
}
