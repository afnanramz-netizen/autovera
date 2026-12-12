"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useIsClient } from "@/hooks/useHydrated";
import { useScrollLock } from "@/hooks/useScrollLock";
import { cn } from "@/lib/utils";

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

const variants = {
  // Slides in from the right (mobile filters).
  drawer: {
    panel:
      "ml-auto h-full w-full max-w-md border-l border-ivory/10 bg-charcoal",
    initial: { x: "100%" },
    animate: { x: 0 },
  },
  // Slides in from the left (the administrator's menu on a narrow screen).
  drawerLeft: {
    panel:
      "mr-auto h-full w-full max-w-[18rem] border-r border-ivory/10 bg-charcoal",
    initial: { x: "-100%" },
    animate: { x: 0 },
  },
  // Centred box (vehicle picker).
  modal: {
    panel:
      "m-auto max-h-[86dvh] w-[calc(100%-2rem)] max-w-2xl border border-ivory/10 bg-charcoal",
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
  },
  // Covers the whole screen (photo lightbox).
  fullscreen: {
    panel: "h-full w-full bg-obsidian",
    initial: { opacity: 0 },
    animate: { opacity: 1 },
  },
} as const;

/*
  Shared base for anything that opens on top of the page.
  It handles the things every overlay needs:
  - rendered at the end of <body> (a "portal") so nothing can clip it,
  - page behind stops scrolling,
  - Escape closes it, Tab stays inside it, focus returns afterwards.
*/
export function Overlay({
  open,
  onClose,
  label,
  variant = "modal",
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Read by screen readers as the dialog's name. */
  label: string;
  variant?: keyof typeof variants;
  className?: string;
  children: ReactNode;
}) {
  const isClient = useIsClient();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);

  useScrollLock(open);

  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close.current();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;

      const items = panel.current.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panel.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [open]);

  if (!isClient) return null;

  const style = variants[variant];

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div
            aria-hidden
            onClick={onClose}
            className="bg-obsidian/80 absolute inset-0 backdrop-blur-sm"
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            data-lenis-prevent
            initial={style.initial}
            animate={style.animate}
            exit={style.initial}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "relative flex flex-col outline-none",
              style.panel,
              className,
            )}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
