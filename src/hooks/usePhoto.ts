"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { ExplorerApi } from "@/lib/explorer/views";
import {
  composePhoto,
  photoFileName,
  saveBlob,
  type PhotoInfo,
} from "@/lib/photo/compose";

/** How long the message about the photo stays on screen. */
const NOTE_MS = 8000;
/** How long the white flash of the "shutter" lasts. */
const FLASH_MS = 160;

/**
 * Photo mode for a 3D view: takes a still of what is on screen, adds the
 * model's credit under it and hands the picture to the browser to save.
 *
 * `take` is given the page's own information each time it is pressed (the
 * car's name, the choices made), so it never works from stale text.
 */
export function usePhoto(
  api: RefObject<ExplorerApi | null>,
  reducedMotion: boolean,
) {
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((id) => window.clearTimeout(id));
  }, []);

  const say = useCallback((text: string) => {
    setNote(text);
    timers.current.push(window.setTimeout(() => setNote(null), NOTE_MS));
  }, []);

  const take = useCallback(
    async (info: PhotoInfo) => {
      if (busy) return;
      const still = api.current?.capture();
      if (!still) {
        say(
          "The photo could not be taken. Wait for the car to appear, then try again.",
        );
        return;
      }
      setBusy(true);
      if (!reducedMotion) {
        setFlash(true);
        timers.current.push(window.setTimeout(() => setFlash(false), FLASH_MS));
      }
      try {
        const picture = await composePhoto(still, info);
        const fileName = photoFileName(info.name);
        saveBlob(picture, fileName);
        say(`Photo saved as ${fileName}. The model credit is printed on it.`);
      } catch {
        say("The photo could not be made in this browser.");
      } finally {
        setBusy(false);
      }
    },
    [api, busy, reducedMotion, say],
  );

  return { take, busy, flash, note };
}
