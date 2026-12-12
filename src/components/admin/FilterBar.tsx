"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/*
  The search box and filters above a list.

  They live in the address bar ("?q=porsche&status=new"), so a filtered list
  can be bookmarked, shared and reached with the back button, and the page is
  drawn by the server from those values. Changing any filter returns to the
  first page. The server checks every value again.
*/

export type FilterField =
  | {
      kind: "search";
      name: string;
      label: string;
      placeholder: string;
    }
  | {
      kind: "select";
      name: string;
      label: string;
      options: { value: string; label: string }[];
      /** What the empty choice says, e.g. "All brands". */
      any: string;
    }
  | {
      kind: "number";
      name: string;
      label: string;
      placeholder: string;
    };

const control =
  "bg-obsidian/40 text-ivory placeholder:text-muted/60 h-11 w-full min-w-0 border border-ivory/15 px-3.5 text-sm outline-none transition-colors duration-300 hover:border-ivory/30 focus:border-gold";

export function FilterBar({
  fields,
  /** Filters that count as "set" when they differ from this value. */
  defaults = {},
  className,
}: {
  fields: FilterField[];
  defaults?: Record<string, string>;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fromAddress = () =>
    Object.fromEntries(
      fields
        .filter((field) => field.kind !== "select")
        .map((field) => [field.name, params.get(field.name) ?? ""]),
    );
  const [typed, setTyped] = useState<Record<string, string>>(fromAddress);

  // Back and forward buttons change the address: keep the boxes in step. A
  // change that is only the debounced echo of what was just typed is left
  // alone, so a trailing space the visitor is still typing is not lost.
  const fingerprint = fields
    .map((field) => params.get(field.name) ?? "")
    .join("\u0001");
  const [syncedFor, setSyncedFor] = useState(fingerprint);
  if (syncedFor !== fingerprint) {
    setSyncedFor(fingerprint);
    const next = fromAddress();
    const same = Object.entries(next).every(
      ([name, value]) => (typed[name] ?? "").trim() === value,
    );
    if (!same) setTyped(next);
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function apply(name: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value && value !== (defaults[name] ?? "")) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    const query = next.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    });
  }

  function type(name: string, value: string) {
    setTyped((current) => ({ ...current, [name]: value }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => apply(name, value.trim()), 380);
  }

  const isSet = (field: FilterField) => {
    const value = params.get(field.name) ?? "";
    return value !== "" && value !== (defaults[field.name] ?? "");
  };
  const active = fields.some(isSet);
  // On a phone only the search box is shown; the rest open from "Filters".
  const [open, setOpen] = useState(false);
  const others = fields.filter((field) => field.kind !== "search");
  const othersSet = others.filter(isSet).length;

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (timer.current) clearTimeout(timer.current);
        for (const field of fields) {
          if (field.kind !== "select")
            apply(field.name, (typed[field.name] ?? "").trim());
        }
      }}
      aria-busy={pending || undefined}
      className={cn(
        "grid gap-3 sm:grid-cols-2 xl:flex xl:flex-wrap xl:items-end",
        pending && "opacity-70",
        className,
      )}
    >
      {fields.map((field) => (
        <div
          key={field.name}
          className={cn(
            "min-w-0",
            field.kind === "search"
              ? "order-1 sm:col-span-2 xl:min-w-64 xl:flex-1"
              : cn("order-3", !open && "hidden sm:block"),
            field.kind === "number" && "xl:w-32",
            field.kind === "select" && "xl:w-48",
          )}
        >
          <label
            htmlFor={`filter-${field.name}`}
            className="tracking-luxe text-muted mb-2 block text-[0.58rem] font-semibold uppercase"
          >
            {field.label}
          </label>
          {field.kind === "select" ? (
            <select
              id={`filter-${field.name}`}
              value={params.get(field.name) ?? defaults[field.name] ?? ""}
              onChange={(event) => apply(field.name, event.target.value)}
              className={cn(
                control,
                "appearance-none bg-[url('data:image/svg+xml;utf8,<svg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2212%22%20height=%228%22%20fill=%22none%22%20stroke=%22%239299a3%22%20stroke-width=%221.5%22><path%20d=%22M1%201.5l5%205%205-5%22/></svg>')] bg-[position:right_0.9rem_center] bg-no-repeat pr-9",
              )}
            >
              <option value="">{field.any}</option>
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <div className="relative">
              {field.kind === "search" && (
                <Search
                  aria-hidden
                  className="text-muted pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
                  strokeWidth={1.5}
                />
              )}
              <input
                id={`filter-${field.name}`}
                type={field.kind === "search" ? "search" : "text"}
                inputMode={field.kind === "number" ? "numeric" : undefined}
                value={typed[field.name] ?? ""}
                onChange={(event) => type(field.name, event.target.value)}
                placeholder={field.placeholder}
                maxLength={80}
                autoComplete="off"
                className={cn(
                  control,
                  field.kind === "search" &&
                    "pl-10 [&::-webkit-search-cancel-button]:hidden",
                )}
              />
            </div>
          )}
        </div>
      ))}
      {others.length > 0 && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="tracking-luxe border-ivory/15 text-silver hover:text-ivory order-2 flex h-11 items-center justify-between border px-4 text-[0.62rem] font-semibold uppercase transition-colors sm:hidden"
        >
          <span>Filters{othersSet > 0 ? ` (${othersSet})` : ""}</span>
          <ChevronDown
            className={cn("size-4 transition-transform", open && "rotate-180")}
            strokeWidth={1.5}
          />
        </button>
      )}
      {active && (
        <button
          type="button"
          onClick={() => {
            startTransition(() => router.replace(pathname, { scroll: false }));
          }}
          className="tracking-luxe text-silver hover:text-gold order-4 flex h-11 items-center gap-2 text-[0.62rem] font-semibold uppercase transition-colors"
        >
          <X className="size-3.5" strokeWidth={1.6} />
          Clear
        </button>
      )}
    </form>
  );
}
