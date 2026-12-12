"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, X } from "lucide-react";
import { useHydrated } from "@/hooks/useHydrated";
import { MAX_COMPARE, useCompare } from "@/stores/compare";

/*
  Small bar at the bottom of the screen that appears once a vehicle has been
  added to the comparison. It follows the visitor around the site so the
  selection is never lost, and hides on the compare page itself.
*/
/** What the bar needs to know about a listing: its id and its first photograph. */
export type TrayVehicle = { id: string; image: string };

export function CompareTray({ vehicles }: { vehicles: TrayVehicle[] }) {
  const pathname = usePathname();
  const hydrated = useHydrated(useCompare);
  const ids = useCompare((state) => state.ids);
  const clear = useCompare((state) => state.clear);

  const selected = ids
    .map((id) => vehicles.find((vehicle) => vehicle.id === id))
    .filter((vehicle) => vehicle !== undefined);

  const visible = hydrated && selected.length > 0 && pathname !== "/compare";

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          aria-label="Vehicle comparison"
          initial={{ y: 32, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 32, opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="border-gold/40 bg-charcoal/95 fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-xl items-center gap-4 border p-3 pl-4 shadow-2xl shadow-black/60 backdrop-blur-xl"
        >
          <div className="hidden gap-2 sm:flex">
            {selected.map((vehicle) => (
              <div
                key={vehicle.id}
                className="relative size-11 overflow-hidden"
              >
                <Image
                  src={vehicle.image}
                  alt=""
                  fill
                  sizes="44px"
                  className="object-cover"
                />
              </div>
            ))}
          </div>

          <p className="text-silver min-w-0 flex-1 text-xs leading-snug">
            <span className="text-ivory font-semibold">
              {selected.length} of {MAX_COMPARE}
            </span>{" "}
            selected to compare
          </p>

          <Link
            href="/compare"
            className="tracking-luxe bg-gold text-obsidian hover:bg-gold-soft flex h-10 shrink-0 items-center gap-2 px-4 text-[0.65rem] font-semibold uppercase transition-colors duration-300"
          >
            Compare
            <ArrowRight className="size-4" strokeWidth={1.5} />
          </Link>
          <button
            type="button"
            onClick={clear}
            aria-label="Clear comparison"
            title="Clear comparison"
            className="text-muted hover:text-ivory flex size-10 shrink-0 items-center justify-center transition-colors duration-300"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
