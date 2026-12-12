"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Overlay } from "@/components/ui/Overlay";
import { cn } from "@/lib/utils";

/*
  Asks "are you sure?" before something that cannot be undone. Built on the
  site's own overlay, so Escape closes it, Tab stays inside it and focus
  returns to the button that opened it.
*/
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  confirmLabel,
  busy = false,
  danger = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  confirmLabel: string;
  busy?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <Overlay
      open={open}
      onClose={busy ? () => {} : onClose}
      label={title}
      className="max-w-md"
    >
      <div className="p-7 md:p-8">
        <p
          className={cn(
            "tracking-luxe text-[0.62rem] font-semibold uppercase",
            danger ? "text-red-300" : "text-gold",
          )}
        >
          {danger ? "This cannot be undone" : "Please confirm"}
        </p>
        <h2 className="text-ivory mt-4 font-serif text-3xl leading-tight font-light">
          {title}
        </h2>
        <div className="text-silver mt-4 space-y-3 text-sm leading-relaxed">
          {children}
        </div>
        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={busy}
            type="button"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy || undefined}
            className={
              danger ? "text-obsidian bg-red-300 hover:bg-red-200" : undefined
            }
          >
            {busy ? "One moment" : confirmLabel}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
