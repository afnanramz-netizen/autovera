import { cn } from "@/lib/utils";

/*
  What photo mode shows on the 3D view: a white flash when the picture is
  taken (left out for visitors who asked for less motion), and a short
  message afterwards, which a screen reader announces.
*/
export function PhotoStatus({
  flash,
  note,
  className,
}: {
  flash: boolean;
  note: string | null;
  className?: string;
}) {
  return (
    <>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 z-50 bg-white",
          flash
            ? "opacity-70"
            : "opacity-0 transition-opacity duration-300 motion-reduce:transition-none",
        )}
      />
      <p
        role="status"
        className={cn(
          "bg-obsidian/80 text-ivory pointer-events-none absolute left-1/2 z-40 max-w-[min(32rem,90%)] -translate-x-1/2 px-4 py-2.5 text-center text-xs leading-relaxed backdrop-blur-md",
          !note && "hidden",
          className,
        )}
      >
        {note}
      </p>
    </>
  );
}
