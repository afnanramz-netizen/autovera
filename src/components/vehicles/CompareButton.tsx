"use client";

import { Check, GitCompareArrows } from "lucide-react";
import { MAX_COMPARE, useCompare } from "@/stores/compare";
import { cn } from "@/lib/utils";

/*
  Adds or removes a vehicle from the comparison (up to three).
  variant "card": compact text button for vehicle cards.
  variant "full": wide labelled button for the detail page.
*/
export function CompareButton({
  id,
  name,
  variant = "card",
  className,
}: {
  id: string;
  name: string;
  variant?: "card" | "full";
  className?: string;
}) {
  const selected = useCompare((state) => state.ids.includes(id));
  const full = useCompare((state) => state.ids.length >= MAX_COMPARE);
  const toggle = useCompare((state) => state.toggle);

  // The list is full and this car is not in it: nothing can be added.
  const blocked = full && !selected;
  const Icon = selected ? Check : GitCompareArrows;

  const text = selected
    ? variant === "full"
      ? "In Comparison"
      : "Comparing"
    : blocked
      ? "Compare Full"
      : variant === "full"
        ? "Add to Compare"
        : "Compare";

  return (
    <button
      type="button"
      onClick={() => toggle(id)}
      disabled={blocked}
      aria-pressed={selected}
      aria-label={
        selected
          ? `Remove ${name} from comparison`
          : `Add ${name} to comparison`
      }
      title={
        blocked
          ? `You can compare up to ${MAX_COMPARE} vehicles. Remove one first.`
          : undefined
      }
      className={cn(
        "flex items-center justify-center gap-2.5 font-semibold whitespace-nowrap uppercase transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-40",
        variant === "full"
          ? "h-12 border px-2 text-[0.65rem] tracking-[0.14em]"
          : // "relative z-10" keeps it clickable above the card's stretched link.
            "tracking-luxe relative z-10 -my-2 py-2 text-[0.65rem]",
        selected
          ? cn("text-gold", variant === "full" && "border-gold bg-gold/10")
          : cn(
              "text-silver hover:text-gold",
              variant === "full" && "border-ivory/20 hover:border-gold",
            ),
        className,
      )}
    >
      <Icon className="size-4" strokeWidth={1.5} />
      {text}
    </button>
  );
}
