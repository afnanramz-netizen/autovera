"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  FormStatus,
  TextAreaField,
  TextField,
} from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { Button } from "@/components/ui/Button";
import {
  changePassword,
  resendConfirmation,
  signOutOtherDevices,
} from "@/lib/actions/auth";
import {
  requestAccountDeletion,
  withdrawAccountDeletion,
} from "@/lib/actions/dashboard";
import {
  changePasswordSchema,
  deletionRequestSchema,
  type ChangePasswordValues,
  type DeletionRequestValues,
} from "@/lib/validation/dashboard";

/*
  The forms of the account settings page.

  Changing the password and asking for the account to be deleted both ask
  for the current password first. It is checked on the server by the sign-in
  service; this page never keeps it.
*/

type Status = { tone: "error" | "success"; text: string } | null;

/* ---------- Password ---------- */

export function ChangePasswordForm() {
  const [status, setStatus] = useState<Status>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    setStatus(null);
    const result = await send(() => changePassword(values));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setStatus({ tone: "error", text: result.message });
      return;
    }
    reset();
    setStatus({
      tone: "success",
      text:
        result.message ??
        "Your password has been changed. Any other device has been signed out.",
    });
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <TextField
        id="settings-current-password"
        label="Current password"
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register("currentPassword")}
      />
      <TextField
        id="settings-new-password"
        label="New password"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        hint="At least 8 characters, with a letter and a number."
        {...register("password")}
      />
      <TextField
        id="settings-confirm-password"
        label="New password again"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />

      {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}

      <SubmitButton pending={isSubmitting} pendingLabel="Saving">
        Change Password
      </SubmitButton>
    </form>
  );
}

/* ---------- Email confirmation ---------- */

/** Sends the confirmation email again, to the account's own address. */
export function ResendConfirmationButton({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function resend() {
    setBusy(true);
    setStatus(null);
    const result = await send(() => resendConfirmation({ email }));
    setBusy(false);
    setStatus(
      result.ok
        ? {
            tone: "success",
            text: "If this address is waiting to be confirmed, a new link is on its way.",
          }
        : { tone: "error", text: result.message },
    );
  }

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void resend()}
      >
        {busy ? "Sending" : "Send the Link Again"}
      </Button>
      {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}
    </div>
  );
}

/* ---------- Sessions ---------- */

export function SignOutOthersButton() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function signOutOthers() {
    setBusy(true);
    setStatus(null);
    const result = await send(() => signOutOtherDevices());
    setBusy(false);
    setStatus(
      result.ok
        ? {
            tone: "success",
            text: "Every other device has been signed out. This one stays signed in.",
          }
        : { tone: "error", text: result.message },
    );
  }

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void signOutOthers()}
      >
        {busy ? "Signing out" : "Sign Out Other Devices"}
      </Button>
      {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}
    </div>
  );
}

/* ---------- Deleting the account ---------- */

export function DeletionRequestForm() {
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DeletionRequestValues>({
    resolver: zodResolver(deletionRequestSchema),
    defaultValues: { password: "", reason: "", confirm: false },
  });

  const onSubmit = async (values: DeletionRequestValues) => {
    setFailure(null);
    const result = await send(() => requestAccountDeletion(values));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setFailure(result.message);
      return;
    }
    // The page now shows the open request instead of this form.
    router.refresh();
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <TextField
        id="deletion-password"
        label="Your current password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        hint="Asked for so that nobody else can do this from your browser."
        {...register("password")}
      />
      <TextAreaField
        id="deletion-reason"
        label="Why are you leaving?"
        aside="Optional"
        rows={3}
        maxLength={500}
        error={errors.reason?.message}
        {...register("reason")}
      />
      <div>
        <label className="text-silver flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            aria-invalid={errors.confirm ? true : undefined}
            aria-describedby="deletion-confirm-note"
            className="accent-gold mt-1 size-4 shrink-0"
            {...register("confirm")}
          />
          <span>
            I understand that deleting my account also deletes my wishlist, my
            saved configurations, my test-drive requests, my enquiries and my
            notifications, and that this cannot be undone.
          </span>
        </label>
        <p
          id="deletion-confirm-note"
          aria-live="polite"
          className="mt-2 min-h-4 text-xs leading-relaxed text-red-300"
        >
          {errors.confirm?.message}
        </p>
      </div>

      {failure && <FormStatus>{failure}</FormStatus>}

      <SubmitButton pending={isSubmitting} pendingLabel="Sending">
        Request Account Deletion
      </SubmitButton>
    </form>
  );
}

export function WithdrawDeletionButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function withdraw() {
    setBusy(true);
    setFailure(null);
    const result = await send(() => withdrawAccountDeletion());
    setBusy(false);
    if (!result.ok) {
      setFailure(result.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void withdraw()}
      >
        {busy ? "Withdrawing" : "Withdraw the Request"}
      </Button>
      {failure && <FormStatus>{failure}</FormStatus>}
    </div>
  );
}
