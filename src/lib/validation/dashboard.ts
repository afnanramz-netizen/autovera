import { z } from "zod";
import { configurationNameField } from "@/lib/validation/account";
import {
  currentPasswordField,
  newPasswordField,
} from "@/lib/validation/fields";

/*
  The rules for the forms and buttons of the customer dashboard.

  As everywhere else, they run in the browser for a quick answer and again
  on the server, which is the check that counts.
*/

/** One of the visitor's own rows, named by its id. */
export const rowIdSchema = z.object({ id: z.uuid() });

export const renameConfigurationSchema = z.object({
  id: z.uuid(),
  name: configurationNameField,
});
export type RenameConfigurationValues = z.infer<
  typeof renameConfigurationSchema
>;

/** Changing a password while signed in: the current one is asked for. */
export const changePasswordSchema = z
  .object({
    currentPassword: currentPasswordField,
    password: newPasswordField,
    confirmPassword: z.string().min(1, "Please type the new password again."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "The two passwords are not the same.",
  })
  .refine((values) => values.password !== values.currentPassword, {
    path: ["password"],
    message: "This is your current password. Choose a different one.",
  });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

/** Asking for the account to be deleted. */
export const deletionRequestSchema = z.object({
  password: currentPasswordField,
  reason: z.string().trim().max(500, "Please use at most 500 characters."),
  // The tick box: it must be ticked.
  confirm: z
    .boolean()
    .refine((ticked) => ticked, "Please tick the box to confirm."),
});
export type DeletionRequestValues = z.infer<typeof deletionRequestSchema>;

/** How many requests, enquiries or notifications one page shows. */
export const PAGE_SIZE = 8;

/**
 * The page asked for in "?page=", as a whole number from 1.
 *
 * The address bar can hold anything, so whatever is not a sensible page
 * number becomes page 1.
 */
export function pageNumber(value: unknown) {
  const text = Array.isArray(value) ? value[0] : value;
  if (typeof text !== "string" || !/^[0-9]{1,4}$/.test(text)) return 1;
  return Math.max(1, Number(text));
}
