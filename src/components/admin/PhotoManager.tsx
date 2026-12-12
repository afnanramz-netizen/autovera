"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useAdminAction } from "@/components/admin/useAdminAction";
import { Button } from "@/components/ui/Button";
import {
  addVehicleImage,
  removeVehicleImage,
  reorderVehicleImages,
  updateImageAlt,
} from "@/lib/actions/admin";
import { send } from "@/components/forms/server";
import type { AdminImage } from "@/lib/admin/types";
import { getBrowserSupabase } from "@/lib/supabase/client";
import {
  VEHICLE_IMAGE_ACCEPT,
  VEHICLE_IMAGE_LIMIT,
  VEHICLE_IMAGE_MAX_BYTES,
} from "@/lib/validation/admin";
import { cn } from "@/lib/utils";
import { useAccount } from "@/stores/account";

const EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type Upload = {
  name: string;
  state: "sending" | "done" | "failed";
  note?: string;
};

const small =
  "text-silver hover:border-gold hover:text-gold border-ivory/15 flex size-9 items-center justify-center border transition-colors duration-300 disabled:pointer-events-none disabled:opacity-30";

/*
  A listing's photographs: upload, put in order, choose the cover, describe,
  remove.

  A photograph goes from the browser straight to the "vehicle-images" storage
  bucket, which only administrators may write to (a serverless function could
  not take a file this size). Once it has arrived the server is told, checks
  that the file is really there, and adds it to the listing.

  The first photograph is the cover. The site's own demo photography (the
  built-in listings) is shown but never deleted from storage, because it is
  not kept there.
*/
export function PhotoManager({
  vehicleId,
  vehicleName,
  images,
}: {
  vehicleId: string;
  vehicleName: string;
  images: AdminImage[];
}) {
  const router = useRouter();
  const { busy, run } = useAdminAction();
  const input = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [removing, setRemoving] = useState<AdminImage | null>(null);
  const [alts, setAlts] = useState<Record<string, string>>({});
  const sending = uploads.some((upload) => upload.state === "sending");
  const room = VEHICLE_IMAGE_LIMIT - images.length;

  const move = (index: number, to: number) => {
    const ids = images.map((image) => image.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(to, 0, moved);
    return run("order", () => reorderVehicleImages({ vehicleId, ids }));
  };

  async function choose(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > list.length) {
      useAccount
        .getState()
        .say(
          `A listing can have at most ${VEHICLE_IMAGE_LIMIT} photographs, so only ${list.length} were taken.`,
          "info",
        );
    }
    const supabase = getBrowserSupabase();
    if (!supabase) {
      useAccount
        .getState()
        .say(
          "Photographs cannot be uploaded: the site is not connected to its storage.",
          "error",
        );
      return;
    }

    setUploads(list.map((file) => ({ name: file.name, state: "sending" })));
    const update = (index: number, change: Partial<Upload>) =>
      setUploads((current) =>
        current.map((item, i) => (i === index ? { ...item, ...change } : item)),
      );

    let added = 0;
    for (const [index, file] of list.entries()) {
      const extension = EXTENSION[file.type];
      if (!extension) {
        update(index, {
          state: "failed",
          note: "Use a JPEG, PNG or WebP photograph.",
        });
        continue;
      }
      if (file.size > VEHICLE_IMAGE_MAX_BYTES) {
        update(index, { state: "failed", note: "Larger than 5 MB." });
        continue;
      }
      const path = `${vehicleId}/${crypto.randomUUID()}.${extension}`;
      const stored = await supabase.storage
        .from("vehicle-images")
        .upload(path, file, { contentType: file.type, upsert: false })
        .catch(() => ({ error: { message: "network" } }));
      if (stored.error) {
        update(index, { state: "failed", note: "It could not be uploaded." });
        continue;
      }
      const result = await send(() =>
        addVehicleImage({ vehicleId, path, alt: vehicleName }),
      );
      if (!result.ok) {
        update(index, { state: "failed", note: result.message });
        continue;
      }
      added += 1;
      update(index, { state: "done" });
    }
    if (input.current) input.current.value = "";
    if (added > 0) {
      useAccount
        .getState()
        .say(
          added === 1
            ? "The photograph was added."
            : `${added} photographs were added.`,
          "info",
        );
      // Redraws the page with the new pictures.
      router.refresh();
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-muted max-w-xl text-xs leading-relaxed">
          The first photograph is the cover. JPEG, PNG or WebP, up to 5 MB each;{" "}
          {room} more can be added.
        </p>
        <div>
          <input
            ref={input}
            type="file"
            accept={VEHICLE_IMAGE_ACCEPT}
            multiple
            hidden
            onChange={(event) => choose(event.target.files)}
          />
          <Button
            type="button"
            variant="outline"
            disabled={sending || room <= 0}
            onClick={() => input.current?.click()}
          >
            <ImagePlus className="size-4" strokeWidth={1.5} />
            {sending ? "Uploading" : "Add Photographs"}
          </Button>
        </div>
      </div>

      {uploads.length > 0 && (
        <ul className="mt-4 space-y-1.5" aria-live="polite">
          {uploads.map((upload, index) => (
            <li
              key={`${upload.name}-${index}`}
              className="flex items-center justify-between gap-4 text-xs"
            >
              <span className="text-silver truncate">{upload.name}</span>
              <span
                className={cn(
                  "shrink-0",
                  upload.state === "failed"
                    ? "text-red-300"
                    : upload.state === "done"
                      ? "text-gold"
                      : "text-muted",
                )}
              >
                {upload.state === "sending"
                  ? "Uploading…"
                  : upload.state === "done"
                    ? "Added"
                    : (upload.note ?? "Failed")}
              </span>
            </li>
          ))}
        </ul>
      )}

      {images.length === 0 ? (
        <p className="border-ivory/15 text-muted mt-6 border border-dashed p-8 text-center text-sm">
          This listing has no photographs yet.
        </p>
      ) : (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((image, index) => {
            const alt = alts[image.id] ?? image.alt;
            return (
              <li
                key={image.id}
                className="border-ivory/10 border bg-white/[0.025]"
              >
                <div className="bg-charcoal relative aspect-[16/10]">
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes="(min-width: 1280px) 20rem, 90vw"
                    className="object-cover"
                  />
                  {index === 0 && (
                    <span className="bg-gold text-obsidian absolute top-3 left-3 px-2.5 py-1 text-[0.56rem] font-bold tracking-[0.16em] uppercase">
                      Cover
                    </span>
                  )}
                </div>
                <div className="space-y-3 p-4">
                  <div>
                    <label
                      htmlFor={`alt-${image.id}`}
                      className="tracking-luxe text-muted text-[0.54rem] font-semibold uppercase"
                    >
                      Description (for screen readers)
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        id={`alt-${image.id}`}
                        value={alt}
                        maxLength={300}
                        onChange={(event) =>
                          setAlts((current) => ({
                            ...current,
                            [image.id]: event.target.value,
                          }))
                        }
                        className="bg-obsidian/40 text-ivory border-ivory/15 focus:border-gold h-9 min-w-0 flex-1 border px-3 text-xs outline-none"
                      />
                      <Button
                        type="button"
                        size="md"
                        variant="outline"
                        className="h-9 px-3"
                        disabled={busy !== null || alt === image.alt}
                        onClick={() =>
                          run(`alt-${image.id}`, () =>
                            updateImageAlt({ id: image.id, alt }),
                          )
                        }
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className={small}
                      aria-label="Move earlier"
                      title="Move earlier"
                      disabled={busy !== null || index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowLeft className="size-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      className={small}
                      aria-label="Move later"
                      title="Move later"
                      disabled={busy !== null || index === images.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowRight className="size-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      className={small}
                      aria-label="Make this the cover"
                      title="Make this the cover"
                      disabled={busy !== null || index === 0}
                      onClick={() => move(index, 0)}
                    >
                      <Star className="size-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      className={cn(
                        small,
                        "ml-auto hover:border-red-300 hover:text-red-200",
                      )}
                      aria-label="Remove this photograph"
                      title={
                        images.length <= 1
                          ? "A listing needs at least one photograph"
                          : "Remove this photograph"
                      }
                      disabled={busy !== null || images.length <= 1}
                      onClick={() => setRemoving(image)}
                    >
                      <Trash2 className="size-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove this photograph?"
        confirmLabel="Remove"
        danger
        busy={busy === "remove"}
        onConfirm={async () => {
          if (!removing) return;
          const result = await run("remove", () =>
            removeVehicleImage({ id: removing.id }),
          );
          if (result.ok) setRemoving(null);
        }}
      >
        <p>
          It is taken off this listing
          {removing?.uploaded ? " and its file is deleted from storage" : ""}.
          The built-in demo photography is never deleted from the project.
        </p>
      </ConfirmDialog>
    </div>
  );
}
