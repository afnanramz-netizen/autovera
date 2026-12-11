import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Keeps page content centred with consistent side padding.
export function Container({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-7xl px-6 md:px-10", className)}>
      {children}
    </div>
  );
}
