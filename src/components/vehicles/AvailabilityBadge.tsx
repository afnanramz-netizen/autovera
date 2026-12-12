import { cn } from "@/lib/utils";
import type { Availability } from "@/types";

const dots: Record<Availability, string> = {
  Available: "bg-gold",
  Reserved: "bg-muted",
  "Arriving Soon": "bg-silver",
  Sold: "bg-muted/50",
};

// Small status label: a coloured dot and the availability in words.
export function AvailabilityBadge({
  status,
  className,
}: {
  status: Availability;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "tracking-luxe text-ivory inline-flex items-center gap-2.5 text-[0.65rem] font-semibold uppercase",
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", dots[status])} />
      {status}
    </span>
  );
}
