import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-[0.7rem] font-semibold uppercase tracking-luxe transition-colors duration-300 ease-luxe disabled:pointer-events-none disabled:opacity-50";

const variants = {
  primary: "bg-gold text-obsidian hover:bg-gold-soft",
  outline: "border border-gold/60 text-gold hover:bg-gold hover:text-obsidian",
  ghost: "text-ivory/80 hover:text-gold",
} as const;

const sizes = {
  md: "h-11 px-6",
  lg: "h-13 px-9",
} as const;

type StyleProps = {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  className?: string;
  children: ReactNode;
};

type ButtonProps = StyleProps &
  (
    | ({ href: string } & Omit<
        ComponentProps<typeof Link>,
        "href" | "className"
      >)
    | ({ href?: undefined } & Omit<ComponentProps<"button">, "className">)
  );

// Renders a <Link> when given an href, otherwise a <button>.
export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(base, variants[variant], sizes[size], className);

  if (props.href !== undefined) {
    return (
      <Link {...props} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button {...props} className={classes}>
      {children}
    </button>
  );
}
