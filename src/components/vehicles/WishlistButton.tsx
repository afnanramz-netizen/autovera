"use client";

import { Heart } from "lucide-react";
import { motion } from "motion/react";
import { useWishlist } from "@/stores/wishlist";
import { cn } from "@/lib/utils";

/*
  Adds or removes a vehicle from the wishlist.
  variant "icon": small square for vehicle cards.
  variant "full": wide labelled button for the detail page.
*/
export function WishlistButton({
  id,
  name,
  variant = "icon",
  className,
}: {
  id: string;
  name: string;
  variant?: "icon" | "full";
  className?: string;
}) {
  const saved = useWishlist((state) => state.ids.includes(id));
  const toggle = useWishlist((state) => state.toggle);

  const label = saved
    ? `Remove ${name} from wishlist`
    : `Add ${name} to wishlist`;

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={() => toggle(id)}
        aria-pressed={saved}
        aria-label={label}
        className={cn(
          "flex h-12 items-center justify-center gap-2.5 border px-2 text-[0.65rem] font-semibold tracking-[0.14em] whitespace-nowrap uppercase transition-colors duration-300",
          saved
            ? "border-gold bg-gold/10 text-gold"
            : "border-ivory/20 text-ivory hover:border-gold hover:text-gold",
          className,
        )}
      >
        <Heart
          className={cn("size-4", saved && "fill-gold")}
          strokeWidth={1.5}
        />
        {saved ? "In Wishlist" : "Add to Wishlist"}
      </button>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={() => toggle(id)}
      whileTap={{ scale: 0.85 }}
      aria-pressed={saved}
      aria-label={label}
      title={saved ? "Remove from wishlist" : "Add to wishlist"}
      className={cn(
        "bg-obsidian/55 flex size-10 items-center justify-center border backdrop-blur-md transition-colors duration-300",
        saved
          ? "border-gold text-gold"
          : "border-ivory/20 text-ivory hover:border-gold hover:text-gold",
        className,
      )}
    >
      <Heart className={cn("size-4", saved && "fill-gold")} strokeWidth={1.5} />
    </motion.button>
  );
}
