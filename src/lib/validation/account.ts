import { z } from "zod";
import { nameField, optionalPhoneField } from "@/lib/validation/fields";

/** The parts of a profile its owner may change. Never the role or email. */
export const profileSchema = z.object({
  fullName: nameField,
  phone: optionalPhoneField,
});
export type ProfileValues = z.infer<typeof profileSchema>;

/* ---------- Profile pictures ---------- */

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_ACCEPT = "image/jpeg,image/png,image/webp";

type ImageKind = { extension: "jpg" | "png" | "webp"; mime: string };

/**
 * What kind of picture a file really is, read from its first bytes.
 *
 * A file's name and the type the browser reports can both be anything the
 * sender likes. The first bytes of a real JPEG, PNG or WebP cannot.
 */
export function sniffImage(bytes: Uint8Array): ImageKind | null {
  const starts = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);

  if (starts([0xff, 0xd8, 0xff])) {
    return { extension: "jpg", mime: "image/jpeg" };
  }
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { extension: "png", mime: "image/png" };
  }
  // "RIFF" .... "WEBP"
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) {
    return { extension: "webp", mime: "image/webp" };
  }
  return null;
}

/* ---------- Wishlist and saved configurations ---------- */

/** A listing's id as the site's code writes it, e.g. "atv-001". */
export const vehicleIdField = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(40);

export const vehicleSlugField = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(120);

/** The Configurator's choices: { option: choice }. */
export const selectionField = z
  .record(z.string().max(40), z.string().max(80))
  .refine((value) => Object.keys(value).length <= 40);

export const configurationNameField = z
  .string()
  .trim()
  .min(1, "Please give the configuration a name.")
  .max(60, "Please use at most 60 characters.");

export const wishlistItemSchema = z.object({
  vehicleId: vehicleIdField,
  saved: z.boolean(),
});

export const saveConfigurationSchema = z.object({
  vehicleSlug: vehicleSlugField,
  name: configurationNameField,
  selection: selectionField,
});

export const deleteConfigurationSchema = z.object({ id: z.uuid() });

/**
 * What a browser hands over when its owner signs in: the wishlist and the
 * configurations that were saved on the device before there was an account.
 */
export const accountSyncSchema = z.object({
  wishlist: z.array(vehicleIdField).max(200),
  configurations: z
    .array(
      z.object({
        vehicleSlug: vehicleSlugField,
        name: configurationNameField,
        selection: selectionField,
      }),
    )
    .max(50),
});
export type AccountSyncValues = z.infer<typeof accountSyncSchema>;
