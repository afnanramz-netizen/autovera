"use client";

import { useRef } from "react";
import type { PointerEvent } from "react";

/** How far the thumb can pull the knob from the centre, in pixels. */
const REACH = 44;
/** Pulls smaller than this share of the reach are ignored as a resting thumb. */
const DEAD_ZONE = 0.14;

/**
 * The on-screen stick for walking on a touch screen. Push it the way you
 * want to go: up is forward, sideways steps to the side.
 *
 * `onMove` receives x (right) and y (forward), each from -1 to 1, and
 * zeros when the thumb lifts.
 */
export function TouchStick({
  onMove,
}: {
  onMove: (x: number, y: number) => void;
}) {
  const knob = useRef<HTMLSpanElement>(null);
  const held = useRef<{ id: number; x: number; y: number } | null>(null);

  function place(x: number, y: number) {
    if (knob.current) {
      knob.current.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (held.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    held.current = {
      id: event.pointerId,
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    move(event);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const origin = held.current;
    if (!origin || origin.id !== event.pointerId) return;
    let x = event.clientX - origin.x;
    let y = event.clientY - origin.y;
    const pull = Math.hypot(x, y);
    if (pull > REACH) {
      x = (x / pull) * REACH;
      y = (y / pull) * REACH;
    }
    place(x, y);
    const strength = Math.min(1, pull / REACH);
    if (strength < DEAD_ZONE) {
      onMove(0, 0);
    } else {
      onMove(x / REACH, -y / REACH);
    }
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (held.current?.id !== event.pointerId) return;
    held.current = null;
    place(0, 0);
    onMove(0, 0);
  }

  return (
    <div
      role="group"
      aria-label="Walking stick: push the way you want to walk"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      className="border-ivory/20 bg-obsidian/45 pointer-events-auto relative flex size-32 touch-none items-center justify-center rounded-full border backdrop-blur-md select-none"
    >
      <span
        aria-hidden
        className="border-ivory/10 absolute inset-5 rounded-full border"
      />
      <span
        ref={knob}
        aria-hidden
        className="bg-gold/85 size-12 rounded-full shadow-[0_0_24px_rgba(198,166,107,0.45)] transition-transform duration-75 ease-out"
      />
    </div>
  );
}
