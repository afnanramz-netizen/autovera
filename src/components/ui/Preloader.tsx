"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LOADED_EVENT } from "@/lib/gsap";

// Brand loading screen shown once when the site first opens.
export function Preloader() {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        setVisible(false);
        // Tell the hero it can start its entrance animation.
        document.documentElement.dataset.loaded = "true";
        window.dispatchEvent(new Event(LOADED_EVENT));
      },
      reduceMotion ? 200 : 1900,
    );
    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          id="preloader"
          role="status"
          aria-label="Loading AUTOVÉRA"
          initial={false}
          exit={reduceMotion ? { opacity: 0 } : { y: "-100%" }}
          transition={{
            duration: reduceMotion ? 0.2 : 1,
            ease: [0.76, 0, 0.24, 1],
          }}
          className="bg-obsidian fixed inset-0 z-[100] flex flex-col items-center justify-center"
        >
          <motion.p
            initial={{ opacity: 0, letterSpacing: "0.6em" }}
            animate={{ opacity: 1, letterSpacing: "0.36em" }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            className="text-ivory pl-[0.36em] font-serif text-3xl font-medium md:text-4xl"
          >
            AUTOV<span className="text-gold">É</span>RA
          </motion.p>
          <motion.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.6, ease: [0.65, 0, 0.35, 1] }}
            className="bg-gold mt-7 block h-px w-40 origin-left"
          />
          <p className="tracking-luxe text-muted mt-6 text-[0.65rem] font-medium uppercase">
            Beyond the Drive
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
