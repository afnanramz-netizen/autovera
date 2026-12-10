import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="AUTOVÉRA home"
      className={cn(
        "text-ivory font-serif text-2xl font-medium tracking-[0.32em]",
        className,
      )}
    >
      AUTOV<span className="text-gold">É</span>RA
    </Link>
  );
}
