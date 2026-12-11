import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * How much the showroom asks of the device.
 * - "auto":     the showroom picks, and steps down if movement is not smooth.
 * - "high":     sharpest picture, a mirror-like floor, a spotlight per car.
 * - "balanced": a softer picture and a smaller floor reflection.
 * - "low":      no floor mirror and no spotlights, for phones and older laptops.
 */
export type QualityChoice = "auto" | "high" | "balanced" | "low";
/** What "auto" resolves to. */
export type QualityLevel = Exclude<QualityChoice, "auto">;

export const SENSITIVITY_RANGE = { min: 0.4, max: 2, step: 0.1 } as const;

type ShowroomState = {
  quality: QualityChoice;
  /** Multiplier on how far the view turns for a given hand movement. */
  sensitivity: number;
  /** True once the visitor has read the controls and pressed "Begin". */
  guideSeen: boolean;
  setQuality: (quality: QualityChoice) => void;
  setSensitivity: (sensitivity: number) => void;
  markGuideSeen: () => void;
};

/*
  The visitor's showroom preferences, kept in the browser (localStorage)
  like the wishlist. Nothing is sent anywhere.
*/
export const useShowroom = create<ShowroomState>()(
  persist(
    (set) => ({
      quality: "auto",
      sensitivity: 1,
      guideSeen: false,
      setQuality: (quality) => set({ quality }),
      setSensitivity: (sensitivity) =>
        set({
          sensitivity: Math.min(
            SENSITIVITY_RANGE.max,
            Math.max(SENSITIVITY_RANGE.min, sensitivity),
          ),
        }),
      markGuideSeen: () => set({ guideSeen: true }),
    }),
    {
      name: "autovera-showroom",
      version: 1,
      // skipHydration: saved data is loaded after the page appears (see
      // ClientEffects), so the server and browser HTML always match.
      skipHydration: true,
      partialize: (state) => ({
        quality: state.quality,
        sensitivity: state.sensitivity,
        guideSeen: state.guideSeen,
      }),
    },
  ),
);
