"use client";

import { useState } from "react";
import { Check, CircleX, RotateCcw, Flag } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useAdminAction } from "@/components/admin/useAdminAction";
import { updateBookingStatus } from "@/lib/actions/admin";
import type { BookingStatus } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

type Move = {
  to: BookingStatus;
  label: string;
  icon: typeof Check;
  /** Asks first, because the customer is told. */
  confirm?: { title: string; text: string };
  primary?: boolean;
};

const MOVES: Record<BookingStatus, Move[]> = {
  pending: [
    { to: "confirmed", label: "Approve", icon: Check, primary: true },
    {
      to: "cancelled",
      label: "Decline",
      icon: CircleX,
      confirm: {
        title: "Decline this test-drive request?",
        text: "The request is marked as cancelled and the customer is notified. You can reopen it later.",
      },
    },
  ],
  confirmed: [
    { to: "completed", label: "Mark completed", icon: Flag, primary: true },
    {
      to: "cancelled",
      label: "Cancel",
      icon: CircleX,
      confirm: {
        title: "Cancel this test drive?",
        text: "The request is marked as cancelled and the customer is notified. You can reopen it later.",
      },
    },
  ],
  completed: [{ to: "confirmed", label: "Reopen", icon: RotateCcw }],
  cancelled: [{ to: "pending", label: "Reopen", icon: RotateCcw }],
};

/*
  The buttons that move a test-drive request along: approve or decline a new
  one, complete or cancel a confirmed one, reopen a finished one. Each move is
  checked on the server again and written to the activity log, and the
  customer is told through their notifications.
*/
export function BookingActions({
  id,
  status,
  layout = "row",
}: {
  id: string;
  status: BookingStatus;
  layout?: "row" | "stack";
}) {
  const { busy, run } = useAdminAction();
  const [asking, setAsking] = useState<Move | null>(null);

  const go = (move: Move) =>
    run(move.to, () => updateBookingStatus({ id, status: move.to }));

  return (
    <div
      className={cn(
        "flex gap-2",
        layout === "stack" ? "flex-col" : "flex-wrap items-center",
      )}
    >
      {MOVES[status].map((move) => {
        const Icon = move.icon;
        return (
          <button
            key={move.to}
            type="button"
            disabled={busy !== null}
            aria-busy={busy === move.to || undefined}
            onClick={() => (move.confirm ? setAsking(move) : go(move))}
            className={cn(
              "flex h-10 items-center justify-center gap-2 border px-4 text-[0.65rem] font-semibold tracking-[0.16em] whitespace-nowrap uppercase transition-colors duration-300 disabled:pointer-events-none disabled:opacity-50",
              move.primary
                ? "border-gold bg-gold text-obsidian hover:bg-gold-soft"
                : "border-ivory/15 text-silver hover:border-gold hover:text-gold",
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.6} />
            {busy === move.to ? "Saving" : move.label}
          </button>
        );
      })}

      <ConfirmDialog
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={asking?.confirm?.title ?? ""}
        confirmLabel={asking?.label ?? "Confirm"}
        busy={busy !== null}
        onConfirm={async () => {
          if (!asking) return;
          const result = await go(asking);
          if (result.ok) setAsking(null);
        }}
      >
        <p>{asking?.confirm?.text}</p>
      </ConfirmDialog>
    </div>
  );
}
