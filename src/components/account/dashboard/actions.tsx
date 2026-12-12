"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { send } from "@/components/forms/server";
import {
  cancelBooking,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/actions/dashboard";
import { useAccount } from "@/stores/account";

/*
  The dashboard's small buttons that change something: cancelling a
  test-drive request, and marking notifications as read.

  Each one waits for the server's answer before the page says anything has
  changed, and says so plainly when it has not.
*/

const quiet =
  "flex h-10 items-center text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300 disabled:opacity-50";

/** Cancels a pending test-drive request, after asking once more. */
export function CancelBookingButton({
  id,
  what,
}: {
  id: string;
  /** What is being cancelled, for screen readers: "Porsche 911, 9 March". */
  what: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // The question replaces the button, so a keyboard would be left nowhere:
  // put it on "Keep it" when the question opens, and back when it closes.
  const openButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (confirming) {
      asked.current = true;
      keepButton.current?.focus();
    } else if (asked.current) {
      asked.current = false;
      openButton.current?.focus();
    }
  }, [confirming]);

  async function cancel() {
    setBusy(true);
    setFailure(null);
    const result = await send(() => cancelBooking({ id }));
    setBusy(false);
    setConfirming(false);
    if (!result.ok) {
      setFailure(result.message);
      return;
    }
    useAccount.getState().say("Your test-drive request has been cancelled.");
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6">
        {confirming ? (
          <>
            <span className="text-silver text-xs">Cancel this request?</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void cancel()}
              className={`${quiet} text-red-200 hover:text-red-100`}
            >
              {busy ? "Cancelling" : "Yes, cancel it"}
            </button>
            <button
              ref={keepButton}
              type="button"
              disabled={busy}
              onClick={() => setConfirming(false)}
              className={`${quiet} text-silver hover:text-ivory`}
            >
              Keep it
            </button>
          </>
        ) : (
          <button
            ref={openButton}
            type="button"
            aria-label={`Cancel the test-drive request: ${what}`}
            onClick={() => {
              setFailure(null);
              setConfirming(true);
            }}
            className={`${quiet} text-silver hover:text-gold`}
          >
            Cancel request
          </button>
        )}
      </div>
      <p aria-live="polite" className="text-xs leading-relaxed text-red-300">
        {failure}
      </p>
    </div>
  );
}

export function MarkReadButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function mark() {
    setBusy(true);
    const result = await send(() => markNotificationRead({ id }));
    setBusy(false);
    if (!result.ok) {
      useAccount.getState().say(result.message, "error");
      return;
    }
    useAccount.getState().setUnread(result.data.unread);
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={busy}
      aria-label={`Mark as read: ${title}`}
      onClick={() => void mark()}
      className={`${quiet} text-silver hover:text-gold`}
    >
      {busy ? "Saving" : "Mark as read"}
    </button>
  );
}

export function MarkAllReadButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function markAll() {
    setBusy(true);
    const result = await send(() => markAllNotificationsRead());
    setBusy(false);
    if (!result.ok) {
      useAccount.getState().say(result.message, "error");
      return;
    }
    useAccount.getState().setUnread(result.data.unread);
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void markAll()}
      className="border-gold/60 text-gold hover:bg-gold hover:text-obsidian tracking-luxe flex h-11 items-center border px-6 text-[0.7rem] font-semibold whitespace-nowrap uppercase transition-colors duration-300 disabled:opacity-50"
    >
      {busy ? "Saving" : "Mark All as Read"}
    </button>
  );
}
