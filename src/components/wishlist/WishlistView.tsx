"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import {
  VehicleCard,
  VehicleCardSkeleton,
} from "@/components/vehicles/VehicleCard";
import { useHydrated } from "@/hooks/useHydrated";
import { useWishlist } from "@/stores/wishlist";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/types";

const pageGrid = "grid gap-6 sm:grid-cols-2 lg:grid-cols-3";
// Inside the dashboard the list has a sidebar beside it, so fewer columns.
const embeddedGrid = "grid gap-6 sm:grid-cols-2 2xl:grid-cols-3";

/** The page's own margins, or none when the dashboard provides them. */
function Frame({
  embedded,
  className,
  children,
}: {
  embedded: boolean;
  className: string;
  children: ReactNode;
}) {
  return embedded ? (
    <div className="mt-8">{children}</div>
  ) : (
    <Container className={className}>{children}</Container>
  );
}

/*
  Shows the vehicles saved with the heart button.
  The list is kept in the browser (and, for a signed-in visitor, with their
  account: see src/stores/wishlist.ts). The browser's copy only exists in
  the browser, so the page first shows a skeleton, then the real list once
  it has been read. That avoids a "hydration error" (server and browser
  disagreeing about what the page should contain).
*/
export function WishlistView({
  vehicles,
  embedded = false,
  pageSize,
  extras,
}: {
  /** The catalogue the saved ids are looked up in. */
  vehicles: Vehicle[];
  /** True inside the dashboard, which has its own margins and heading. */
  embedded?: boolean;
  /** Show this many to begin with, and a "Show more" button for the rest. */
  pageSize?: number;
  /** Something drawn under each card, e.g. links to the 3D pages. */
  extras?: (vehicle: Vehicle) => ReactNode;
}) {
  const gridClass = embedded ? embeddedGrid : pageGrid;
  const [shown, setShown] = useState(pageSize ?? Infinity);
  const hydrated = useHydrated(useWishlist);
  const ids = useWishlist((state) => state.ids);
  const clear = useWishlist((state) => state.clear);
  // True when the list is kept with a signed-in account.
  const inAccount = useWishlist((state) => state.owner !== null);

  if (!hydrated) {
    return (
      <Frame embedded={embedded} className="py-12 md:py-16">
        <div aria-busy="true" aria-label="Loading wishlist">
          <div className="bg-ivory/10 h-8 w-48 animate-pulse" />
          <div className={`${gridClass} mt-10`}>
            {Array.from({ length: embedded ? 2 : 3 }, (_, index) => (
              <VehicleCardSkeleton key={index} />
            ))}
          </div>
        </div>
      </Frame>
    );
  }

  const saved = ids
    .map((id) => vehicles.find((vehicle) => vehicle.id === id))
    .filter((vehicle) => vehicle !== undefined);

  if (saved.length === 0) {
    return (
      <Frame embedded={embedded} className="py-20 md:py-28">
        <div
          className={cn(
            "border-ivory/10 relative flex flex-col items-center overflow-hidden border px-6 text-center",
            embedded ? "py-16 md:py-20" : "py-20 md:py-28",
          )}
        >
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_45%_55%_at_50%_0%,rgba(198,166,107,0.12),transparent_70%)]"
          />
          <Heart className="text-gold relative size-10" strokeWidth={1} />
          <h2 className="text-ivory relative mt-7 font-serif text-3xl font-light md:text-5xl">
            Your wishlist is empty
          </h2>
          <p className="text-muted relative mt-5 max-w-md text-sm leading-relaxed">
            Tap the heart on any vehicle to keep it here.{" "}
            {inAccount
              ? "Saved vehicles are kept with your account."
              : "Saved vehicles stay in this browser, ready for when you return."}
          </p>
          <Button href="/inventory" className="relative mt-10">
            Explore Cars
          </Button>
        </div>
      </Frame>
    );
  }

  return (
    <Frame embedded={embedded} className="py-12 md:py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p aria-live="polite" className="text-muted text-sm">
          <span className="text-ivory font-serif text-2xl">{saved.length}</span>{" "}
          saved {saved.length === 1 ? "vehicle" : "vehicles"}
        </p>
        <button
          type="button"
          onClick={clear}
          className="tracking-luxe text-muted hover:text-gold inline-flex min-h-6 items-center text-[0.65rem] font-semibold uppercase transition-colors duration-300"
        >
          Clear wishlist
        </button>
      </div>

      <div className={`${gridClass} mt-10`}>
        <AnimatePresence mode="popLayout" initial={false}>
          {saved.slice(0, shown).map((vehicle) => (
            <motion.div
              key={vehicle.id}
              layout
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col"
            >
              <VehicleCard
                vehicle={vehicle}
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="w-full flex-1"
              />
              {extras?.(vehicle)}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {saved.length > shown && (
        <div className="mt-10 flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShown((count) => count + (pageSize ?? 12))}
          >
            Show More ({saved.length - shown} left)
          </Button>
        </div>
      )}

      <p className="text-muted/80 mt-12 text-xs leading-relaxed">
        {inAccount ? (
          <>
            Your wishlist is kept with your AUTOVÉRA account, so it is here
            wherever you sign in.
            {!embedded && (
              <>
                {" "}
                <Link
                  href="/account/wishlist"
                  className="text-silver hover:text-gold underline underline-offset-2 transition-colors"
                >
                  Open it in your account
                </Link>
                .
              </>
            )}
          </>
        ) : (
          <>
            Your wishlist is stored in this browser only.{" "}
            <Link
              href="/login?next=/wishlist"
              className="text-silver hover:text-gold underline underline-offset-2 transition-colors"
            >
              Sign in
            </Link>{" "}
            to keep it with your account instead.
          </>
        )}
      </p>
    </Frame>
  );
}
