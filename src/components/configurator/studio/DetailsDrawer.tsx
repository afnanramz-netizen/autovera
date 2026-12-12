"use client";

/*
  The details that used to sit under the Configurator: what the 3D model
  shows, the listing it belongs to, the other cars, and the full credit its
  licence asks for. The studio fills the screen, so they open on top of it
  instead, from the "Details and credit" buttons.

  The content itself is unchanged: it is the same block the 3D Explorer
  page shows under its picture.
*/

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Overlay } from "@/components/ui/Overlay";

export function DetailsDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Overlay
      open={open}
      onClose={onClose}
      label="Details and credit"
      variant="fullscreen"
    >
      <div className="border-ivory/10 flex h-16 shrink-0 items-center justify-between border-b px-6 md:px-10">
        <p className="text-muted text-[0.65rem] font-semibold tracking-[0.22em] uppercase">
          Details and credit
        </p>
        <button
          type="button"
          onClick={onClose}
          className="text-silver hover:text-gold -mr-2 flex h-10 items-center gap-2.5 px-2 text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300"
        >
          Close
          <X className="size-4" strokeWidth={1.5} />
        </button>
      </div>
      {/* A click on a link inside leaves the page: nothing else to close. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </div>
    </Overlay>
  );
}
