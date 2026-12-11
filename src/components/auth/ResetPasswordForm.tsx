"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormStatus, TextField } from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { updatePassword } from "@/lib/actions/auth";
import {
  newPasswordSchema,
  type NewPasswordValues,
} from "@/lib/validation/auth";
import { useAccount } from "@/stores/account";

export function ResetPasswordForm() {
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordValues>({ resolver: zodResolver(newPasswordSchema) });

  const onSubmit = async (values: NewPasswordValues) => {
    setFailure(null);
    const result = await send(() => updatePassword(values));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setFailure(result.message);
      return;
    }
    setLeaving(true);
    useAccount.getState().say("Your password has been changed.");
    router.replace("/account");
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {failure && <FormStatus>{failure}</FormStatus>}

      <TextField
        id="reset-password"
        label="New password"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        hint="At least 8 characters, with a letter and a number."
        {...register("password")}
      />
      <TextField
        id="reset-confirm"
        label="New password again"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />

      <SubmitButton
        pending={isSubmitting || leaving}
        pendingLabel="Saving"
        className="w-full"
      >
        Save New Password
      </SubmitButton>
    </form>
  );
}
