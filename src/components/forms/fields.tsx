import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
  The form controls every form on the site shares: one look, and the same
  care for people using a keyboard or a screen reader. Each control is
  tied to its label, and to its error message when there is one.
*/

const labelClass =
  "tracking-luxe text-muted text-[0.62rem] font-semibold uppercase";
const controlClass =
  "text-ivory placeholder:text-muted/50 bg-obsidian/40 w-full min-w-0 border px-4 text-sm transition-colors duration-300 outline-none focus:border-gold disabled:opacity-60";

const borderFor = (error?: string) =>
  error ? "border-red-400/80" : "border-ivory/15 hover:border-ivory/30";

type Shared = {
  label: string;
  /** What is wrong with the value, if anything. */
  error?: string;
  /** A line of help under the control. */
  hint?: ReactNode;
  /** Shown beside the label, e.g. "Optional". */
  aside?: ReactNode;
};

function Shell({
  id,
  label,
  error,
  hint,
  aside,
  children,
}: Shared & { id: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
        {aside && <span className="text-muted/70 text-[0.68rem]">{aside}</span>}
      </div>
      <div className="mt-2.5">{children}</div>
      <p
        id={`${id}-note`}
        // Announced when an error appears, without stealing the focus.
        aria-live="polite"
        className={cn(
          "mt-2 min-h-4 text-xs leading-relaxed",
          error ? "text-red-300" : "text-muted/80",
        )}
      >
        {error ?? hint}
      </p>
    </div>
  );
}

const describe = (id: string, error?: string, hint?: ReactNode) => ({
  "aria-invalid": error ? (true as const) : undefined,
  "aria-describedby": error || hint ? `${id}-note` : undefined,
});

export function TextField({
  id,
  label,
  error,
  hint,
  aside,
  className,
  ...props
}: Shared & { id: string } & Omit<ComponentProps<"input">, "id">) {
  return (
    <Shell id={id} label={label} error={error} hint={hint} aside={aside}>
      <input
        id={id}
        {...describe(id, error, hint)}
        {...props}
        className={cn(controlClass, "h-12", borderFor(error), className)}
      />
    </Shell>
  );
}

export function TextAreaField({
  id,
  label,
  error,
  hint,
  aside,
  className,
  ...props
}: Shared & { id: string } & Omit<ComponentProps<"textarea">, "id">) {
  return (
    <Shell id={id} label={label} error={error} hint={hint} aside={aside}>
      <textarea
        id={id}
        rows={6}
        {...describe(id, error, hint)}
        {...props}
        className={cn(
          controlClass,
          "block resize-y py-3 leading-relaxed",
          borderFor(error),
          className,
        )}
      />
    </Shell>
  );
}

export function SelectField({
  id,
  label,
  error,
  hint,
  aside,
  className,
  children,
  ...props
}: Shared & { id: string } & Omit<ComponentProps<"select">, "id">) {
  return (
    <Shell id={id} label={label} error={error} hint={hint} aside={aside}>
      <select
        id={id}
        {...describe(id, error, hint)}
        {...props}
        className={cn(
          controlClass,
          "h-12 appearance-none bg-[url('data:image/svg+xml;utf8,<svg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2212%22%20height=%228%22%20fill=%22none%22%20stroke=%22%239299a3%22%20stroke-width=%221.5%22><path%20d=%22M1%201.5l5%205%205-5%22/></svg>')] bg-[position:right_1rem_center] bg-no-repeat pr-10",
          borderFor(error),
          className,
        )}
      >
        {children}
      </select>
    </Shell>
  );
}

/** The message a form shows about itself: a failure, or a quiet note. */
export function FormStatus({
  tone = "error",
  children,
}: {
  tone?: "error" | "success" | "info";
  children: ReactNode;
}) {
  if (!children) return null;
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "border px-4 py-3 text-sm leading-relaxed",
        tone === "error" && "border-red-400/50 text-red-200",
        tone === "success" && "border-gold/50 text-ivory",
        tone === "info" && "border-ivory/15 text-silver",
      )}
    >
      {children}
    </p>
  );
}
