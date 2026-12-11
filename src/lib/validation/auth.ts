import { z } from "zod";
import {
  currentPasswordField,
  emailField,
  nameField,
  newPasswordField,
} from "@/lib/validation/fields";

export const signInSchema = z.object({
  email: emailField,
  password: currentPasswordField,
});
export type SignInValues = z.infer<typeof signInSchema>;

export const signUpSchema = z
  .object({
    fullName: nameField,
    email: emailField,
    password: newPasswordField,
    confirmPassword: z.string().min(1, "Please type the password again."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "The two passwords are not the same.",
  });
export type SignUpValues = z.infer<typeof signUpSchema>;

export const emailOnlySchema = z.object({ email: emailField });
export type EmailOnlyValues = z.infer<typeof emailOnlySchema>;

export const newPasswordSchema = z
  .object({
    password: newPasswordField,
    confirmPassword: z.string().min(1, "Please type the password again."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "The two passwords are not the same.",
  });
export type NewPasswordValues = z.infer<typeof newPasswordSchema>;
