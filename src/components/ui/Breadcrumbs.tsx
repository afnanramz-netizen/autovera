import Link from "next/link";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; href?: string };

// Trail of links showing where the visitor is. The last item is the current page.
export function Breadcrumbs({
  items,
  className,
}: {
  items: Crumb[];
  className?: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="text-muted flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.65rem] tracking-[0.18em] uppercase">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={item.label} className="flex items-center gap-3">
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="hover:text-gold inline-flex min-h-6 items-center transition-colors duration-300"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? "page" : undefined}
                  className={cn(last && "text-ivory")}
                >
                  {item.label}
                </span>
              )}
              {!last && (
                <span aria-hidden className="text-gold/70">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
