"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

// Register GSAP plugins once, then import gsap from this file everywhere.
gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Animations only run for visitors who have not asked for reduced motion. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/** The loading screen fires this event when it starts to lift. */
export const LOADED_EVENT = "autovera:loaded";

export { gsap, ScrollTrigger, useGSAP };
