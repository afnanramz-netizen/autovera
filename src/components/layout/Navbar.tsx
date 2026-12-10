"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, User, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/layout/Logo";
import { mainNav } from "@/lib/constants";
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
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "ease-luxe fixed inset-x-0 top-0 z-50 border-b transition-colors duration-500",
        scrolled || open
          ? "border-ivory/10 bg-obsidian/85 backdrop-blur-xl"
          : "border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-6 md:px-10">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-9 xl:flex">
          {mainNav.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "tracking-luxe text-[0.7rem] font-medium uppercase transition-colors duration-300",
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
            href="/login"
            aria-label="Account"
            className="text-silver hover:text-gold hidden transition-colors sm:block"
          >
            <User className="size-5" strokeWidth={1.4} />
          </Link>
          <Button
            href="/test-drive"
            variant="outline"
            className="hidden sm:inline-flex"
          >
            Book a Test Drive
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
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="bg-obsidian absolute inset-x-0 top-20 flex h-[calc(100dvh-5rem)] flex-col justify-between overflow-y-auto px-6 pt-10 pb-10 xl:hidden"
          >
            <ul className="flex flex-col gap-6">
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
                Book a Test Drive
              </Button>
              <Button
                href="/login"
                variant="outline"
                size="lg"
                onClick={() => setOpen(false)}
              >
                Sign In
              </Button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
