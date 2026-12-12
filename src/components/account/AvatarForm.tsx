"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { removeAvatar, uploadAvatar } from "@/lib/actions/account";
import { send } from "@/components/forms/server";
import { AVATAR_ACCEPT, AVATAR_MAX_BYTES } from "@/lib/validation/account";
import { cn } from "@/lib/utils";

const link =
  "tracking-luxe text-gold hover:text-gold-soft text-[0.65rem] font-semibold uppercase transition-colors duration-300 disabled:opacity-50";

/*
  The visitor's profile picture.

  The picture is private: it is kept in a storage folder only its owner can
  read or write, and shown through a link that stops working after an hour.
  The size and type are checked here for a quick answer, and again on the
  server and by the storage service, which are the checks that count.
*/
export function AvatarForm({
  initialUrl,
  initials,
}: {
  /** A short-lived link to the current picture, or null when there is none. */
  initialUrl: string | null;
  initials: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ error: boolean; text: string } | null>(
    null,
  );

  async function choose(file: File | undefined) {
    if (!file) return;
    if (!AVATAR_ACCEPT.split(",").includes(file.type)) {
      setNote({
        error: true,
        text: "Please choose a JPEG, PNG or WebP picture.",
      });
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setNote({ error: true, text: "That picture is larger than 2 MB." });
      return;
    }
    setBusy(true);
    setNote(null);
    const formData = new FormData();
    formData.set("avatar", file);
    const result = await send(() => uploadAvatar(formData));
    setBusy(false);
    if (input.current) input.current.value = "";
    if (!result.ok) {
      setNote({ error: true, text: result.message });
      return;
    }
    setUrl(result.data.url);
    setNote({ error: false, text: "Your picture has been saved." });
    // The dashboard's sidebar shows the picture as well.
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    setNote(null);
    const result = await send(() => removeAvatar());
    setBusy(false);
    if (!result.ok) {
      setNote({ error: true, text: result.message });
      return;
    }
    setUrl(null);
    setNote({ error: false, text: "Your picture has been removed." });
    router.refresh();
  }

  return (
    <div className="flex items-center gap-6">
      <div
        className={cn(
          "border-gold/40 bg-charcoal relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border",
          busy && "animate-pulse",
        )}
      >
        {url ? (
          // A private, short-lived link: not something for the image
          // optimiser, which would keep its own copy.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt="Your profile picture"
            className="size-full object-cover"
          />
        ) : (
          <span aria-hidden className="text-gold font-serif text-3xl">
            {initials}
          </span>
        )}
      </div>

      <div className="min-w-0">
        <input
          ref={input}
          id="avatar-file"
          type="file"
          accept={AVATAR_ACCEPT}
          className="sr-only"
          disabled={busy}
          onChange={(event) => void choose(event.target.files?.[0])}
        />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <label
            htmlFor="avatar-file"
            className={cn(
              link,
              "focus-within:outline-gold cursor-pointer",
              busy && "pointer-events-none opacity-50",
            )}
          >
            {busy ? "Working" : url ? "Change picture" : "Add a picture"}
          </label>
          {url && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void remove()}
              className={cn(link, "text-muted hover:text-ivory")}
            >
              Remove
            </button>
          )}
        </div>
        <p
          aria-live="polite"
          className={cn(
            "mt-2.5 text-xs leading-relaxed",
            note?.error ? "text-red-300" : "text-muted/80",
          )}
        >
          {note?.text ?? "JPEG, PNG or WebP, up to 2 MB. Only you can see it."}
        </p>
      </div>
    </div>
  );
}
