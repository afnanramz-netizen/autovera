"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { FormStatus, TextField } from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { requestPasswordReset } from "@/lib/actions/auth";
import { emailOnlySchema, type EmailOnlyValues } from "@/lib/validation/auth";

export function ForgotPasswordForm() {
  const params = useSearchParams();
  const expired = params.get("notice") === "link-invalid";

  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmailOnlyValues>({ resolver: zodResolver(emailOnlySchema) });

  const onSubmit = async (values: EmailOnlyValues) => {
    setFailure(null);
    const result = await send(() => requestPasswordReset(values));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setFailure(result.message);
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div role="status" className="border-gold/40 border p-6">
        <MailCheck className="text-gold size-7" strokeWidth={1.2} />
        <p className="text-ivory mt-4 font-serif text-3xl font-light">
          Check your inbox
        </p>
        {/* The same words whether or not the address has an account, so
            this page cannot be used to find out who is registered. */}
        <p className="text-muted mt-3 text-sm leading-relaxed">
          If that address has an AUTOVÉRA account, a link for choosing a new
          password is on its way. It works once and runs out after a short time.
          Open it in this browser.
        </p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {expired && !failure && (
        <FormStatus tone="info">
          That reset link could not be used. It may have run out, been used
          already, or been opened in a different browser. Ask for a new one
          below.
        </FormStatus>
      )}
      {failure && <FormStatus>{failure}</FormStatus>}

      <TextField
        id="forgot-email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />

      <SubmitButton
        pending={isSubmitting}
        pendingLabel="Sending"
        className="w-full"
      >
        Send Reset Link
      </SubmitButton>
    </form>
  );
}
