"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Heart, Menu, ShieldCheck, User, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/layout/Logo";
import { useHydrated } from "@/hooks/useHydrated";
import { useScrollLock } from "@/hooks/useScrollLock";
import { mainNav } from "@/lib/constants";
import { useAccount } from "@/stores/account";
import { useWishlist } from "@/stores/wishlist";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  // Transparent at the top of the page, solid once the visitor scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Stop the page behind the mobile menu from scrolling.
  useScrollLock(open);

  // Number of saved vehicles, shown once the browser has loaded the wishlist.
  const wishlistReady = useHydrated(useWishlist);
  const wishlistCount = useWishlist((state) => state.ids.length);

  // "Account" for a signed-in visitor, "Login" for everyone else. This only
  // chooses a label: the account page checks the visitor itself.
  const signedIn = useAccount((state) => state.status === "signed-in");
  // Unread notifications, once the account has been read. Never a guess.
  const unread = useAccount((state) =>
    state.status === "signed-in" ? (state.unread ?? 0) : 0,
  );
  // An administrator gets a shortcut to the Admin Command Center, which opens
  // in its own tab so the site and the admin pages can stay open side by side.
  // Like the label above, this only decides what to draw: /admin checks the
  // visitor itself, and anyone else who types the address sees "not found".
  const isAdmin = useAccount(
    (state) => state.status === "signed-in" && state.profile?.role === "admin",
  );
  const inAccount = pathname === "/account" || pathname.startsWith("/account/");
  const accountHref = signedIn ? "/account" : "/login";

  return (
    <header
      className={cn(
        "ease-luxe fixed inset-x-0 top-0 z-50 border-b transition-colors duration-500",
        scrolled || open
          ? "border-ivory/10 bg-obsidian/85 backdrop-blur-xl"
          : "border-transparent bg-transparent",
      )}
    >
      {/* From 2xl the row is wider than the page: eight links and the
          "Book a Viewing" button do not fit in the page's own width. */}
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-6 md:px-10 2xl:max-w-[100rem]">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-5 xl:flex">
          {mainNav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "tracking-luxe inline-flex min-h-6 items-center text-[0.7rem] font-medium whitespace-nowrap uppercase transition-colors duration-300",
                  active ? "text-gold" : "text-silver hover:text-ivory",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-4">
          <Link
            href="/wishlist"
            aria-label={
              wishlistReady && wishlistCount > 0
                ? `Wishlist, ${wishlistCount} saved`
                : "Wishlist"
            }
            title="Wishlist"
            onClick={() => setOpen(false)}
            className={cn(
              "relative flex size-10 items-center justify-center transition-colors duration-300",
              pathname === "/wishlist"
                ? "text-gold"
                : "text-silver hover:text-gold",
            )}
          >
            <Heart className="size-[1.15rem]" strokeWidth={1.4} />
            {wishlistReady && wishlistCount > 0 && (
              <span
                aria-hidden
                className="bg-gold text-obsidian absolute top-0.5 right-0 flex h-4 min-w-4 items-center justify-center px-1 text-[0.65rem] leading-none font-bold"
              >
                {wishlistCount}
              </span>
            )}
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              target="_blank"
              rel="noopener"
              title="Open the Admin Command Center in a new tab"
              className="tracking-luxe text-gold hover:text-gold-soft hidden min-h-6 items-center gap-2 text-[0.7rem] font-medium uppercase transition-colors sm:flex"
            >
              <ShieldCheck className="size-4" strokeWidth={1.4} />
              {/* The word is kept for screen readers; it is drawn only on
                  very wide screens, where the row has room for it. */}
              <span className="max-[1799px]:sr-only">Admin</span>
              <span className="sr-only">(opens in a new tab)</span>
            </Link>
          )}
          <Link
            href={accountHref}
            aria-current={inAccount ? "page" : undefined}
            className={cn(
              "tracking-luxe hidden min-h-6 items-center gap-2.5 text-[0.7rem] font-medium uppercase transition-colors sm:flex",
              inAccount ? "text-gold" : "text-silver hover:text-gold",
            )}
          >
            <span className="relative">
              <User className="size-4" strokeWidth={1.4} />
              {unread > 0 && (
                <span
                  aria-hidden
                  className="bg-gold absolute -top-1 -right-1 size-1.5 rounded-full"
                />
              )}
            </span>
            {signedIn ? "Account" : "Login"}
            {unread > 0 && (
              <span className="sr-only">
                , {unread} unread{" "}
                {unread === 1 ? "notification" : "notifications"}
              </span>
            )}
          </Link>
          <Button
            href="/test-drive"
            variant="outline"
            className="hidden md:inline-flex xl:hidden 2xl:inline-flex"
          >
            Book a Viewing
          </Button>
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="text-ivory xl:hidden"
          >
            {open ? (
              <X className="size-6" strokeWidth={1.4} />
            ) : (
              <Menu className="size-6" strokeWidth={1.4} />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Mobile"
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="bg-obsidian absolute inset-x-0 top-20 flex h-[calc(100dvh-5rem)] flex-col justify-between overflow-y-auto px-6 pt-10 pb-10 xl:hidden"
          >
            <ul className="flex flex-col gap-5">
              {mainNav.map((item, index) => (
                <motion.li
                  key={item.href}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * index + 0.1, duration: 0.5 }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="text-ivory hover:text-gold font-serif text-4xl font-light transition-colors"
                  >
                    {item.label}
                  </Link>
                </motion.li>
              ))}
            </ul>
            <div className="mt-10 flex flex-col gap-3">
              <Button
                href="/test-drive"
                size="lg"
                onClick={() => setOpen(false)}
              >
                Book a Viewing
              </Button>
              {isAdmin && (
                <Button
                  href="/admin"
                  target="_blank"
                  rel="noopener"
                  variant="outline"
                  size="lg"
                  onClick={() => setOpen(false)}
                >
                  <ShieldCheck className="size-4" strokeWidth={1.4} />
                  Admin (new tab)
                </Button>
              )}
              <Button
                href={accountHref}
                variant="outline"
                size="lg"
                onClick={() => setOpen(false)}
              >
                {signedIn
                  ? unread > 0
                    ? `Your Account · ${unread} New`
                    : "Your Account"
                  : "Login / Create Account"}
              </Button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
