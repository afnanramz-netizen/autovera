"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authLink } from "@/components/auth/AuthShell";
import { FormStatus, TextField } from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { resendConfirmation, signIn } from "@/lib/actions/auth";
import { signInSchema, type SignInValues } from "@/lib/validation/auth";
import { safeNextPath } from "@/lib/validation/fields";

/** Messages another page can ask this one to show, by "?notice=". */
const NOTICES: Record<string, string> = {
  "link-invalid":
    "That link could not be used here. It may have run out or been used already. If you have just confirmed your email address, you can sign in now.",
  unavailable:
    "Accounts are not available on this copy of the site at the moment.",
};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  // Only ever a page on this site: see safeNextPath.
  const next = safeNextPath(params.get("next"), "/account");
  const notice = NOTICES[params.get("notice") ?? ""];

  const [failure, setFailure] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resent, setResent] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({ resolver: zodResolver(signInSchema) });

  const onSubmit = async (values: SignInValues) => {
    setFailure(null);
    setResent(null);
    setUnconfirmed(false);
    const result = await send(() => signIn(values));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setFailure(result.message);
      setUnconfirmed(/confirm your email/i.test(result.message));
      return;
    }
    setLeaving(true);
    // Signing in changed the session's cookies, which already makes Next.js
    // forget the pages it had kept from before. No refresh is needed.
    router.replace(next);
  };

  const resend = async () => {
    setResent(null);
    const result = await send(() =>
      resendConfirmation({ email: getValues("email") }),
    );
    setResent(
      result.ok
        ? "If that address is waiting to be confirmed, a new link is on its way."
        : result.message,
    );
  };

  const busy = isSubmitting || leaving;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {notice && !failure && <FormStatus tone="info">{notice}</FormStatus>}
      {failure && <FormStatus>{failure}</FormStatus>}
      {unconfirmed && (
        <p className="text-muted text-sm">
          <button type="button" onClick={resend} className={authLink}>
            Send the confirmation email again
          </button>
          {resent && <span className="mt-2 block">{resent}</span>}
        </p>
      )}

      <TextField
        id="login-email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextField
        id="login-password"
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        aside={
          <Link
            href="/forgot-password"
            className={`${authLink} inline-flex min-h-6 items-center`}
          >
            Forgotten it?
          </Link>
        }
        {...register("password")}
      />

      <SubmitButton pending={busy} pendingLabel="Signing in" className="w-full">
        Sign In
      </SubmitButton>
    </form>
  );
}
