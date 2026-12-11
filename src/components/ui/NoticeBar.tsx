"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect } from "react";
import { useAccount } from "@/stores/account";
import { cn } from "@/lib/utils";

/*
  A short message at the bottom of the screen, for things that happen away
  from any form: a wishlist change that could not be saved, a sign-out.
  It reads itself to screen readers and leaves after a few seconds.
*/
export function NoticeBar() {
  const notice = useAccount((state) => state.notice);
  const dismiss = useAccount((state) => state.dismiss);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, notice.tone === "error" ? 9000 : 5000);
    return () => clearTimeout(timer);
  }, [notice, dismiss]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex justify-center p-4"
    >
      <AnimatePresence>
        {notice && (
          <motion.div
            key={notice.id}
            role={notice.tone === "error" ? "alert" : "status"}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.35 }}
            className={cn(
              "bg-charcoal text-ivory pointer-events-auto flex max-w-lg items-start gap-4 border px-5 py-4 text-sm leading-relaxed shadow-2xl",
              notice.tone === "error" ? "border-red-400/60" : "border-gold/50",
            )}
          >
            <p>{notice.text}</p>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={dismiss}
              className="text-muted hover:text-ivory -mt-0.5 -mr-1.5 flex size-7 shrink-0 items-center justify-center transition-colors"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
