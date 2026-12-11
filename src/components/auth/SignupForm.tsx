"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { authLink } from "@/components/auth/AuthShell";
import { FormStatus, TextField } from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { resendConfirmation, signUp } from "@/lib/actions/auth";
import { signUpSchema, type SignUpValues } from "@/lib/validation/auth";

export function SignupForm() {
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);
  /** The address a confirmation email was sent to, once it has been. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({ resolver: zodResolver(signUpSchema) });

  const onSubmit = async (values: SignUpValues) => {
    setFailure(null);
    const result = await send(() => signUp(values));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setFailure(result.message);
      return;
    }
    if (result.data.signedIn) {
      setLeaving(true);
      router.replace("/account");
      return;
    }
    setSentTo(values.email.trim());
  };

  const resend = async () => {
    if (!sentTo) return;
    setResent("Sending…");
    const result = await send(() => resendConfirmation({ email: sentTo }));
    setResent(
      result.ok ? "Sent again. Please check your inbox." : result.message,
    );
  };

  if (sentTo) {
    return (
      <div role="status" className="border-gold/40 border p-6">
        <MailCheck className="text-gold size-7" strokeWidth={1.2} />
        <p className="text-ivory mt-4 font-serif text-3xl font-light">
          Check your inbox
        </p>
        <p className="text-muted mt-3 text-sm leading-relaxed">
          We have sent a confirmation link to{" "}
          <span className="text-ivory break-all">{sentTo}</span>. Open it to
          finish creating your account. Until then you cannot sign in.
        </p>
        <p className="text-muted mt-3 text-sm leading-relaxed">
          Nothing after a few minutes? Look in your spam folder. If you already
          have an account with this address, no new email is sent:{" "}
          <Link href="/login" className={authLink}>
            sign in
          </Link>{" "}
          or{" "}
          <Link href="/forgot-password" className={authLink}>
            reset your password
          </Link>{" "}
          instead.
        </p>
        <p className="text-muted mt-5 text-sm">
          <button type="button" onClick={resend} className={authLink}>
            Send the email again
          </button>
          {resent && <span className="mt-2 block">{resent}</span>}
        </p>
      </div>
    );
  }

  const busy = isSubmitting || leaving;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {failure && <FormStatus>{failure}</FormStatus>}

      <TextField
        id="signup-name"
        label="Full name"
        autoComplete="name"
        error={errors.fullName?.message}
        {...register("fullName")}
      />
      <TextField
        id="signup-email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextField
        id="signup-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        hint="At least 8 characters, with a letter and a number."
        {...register("password")}
      />
      <TextField
        id="signup-confirm"
        label="Password again"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />

      <SubmitButton
        pending={busy}
        pendingLabel="Creating your account"
        className="w-full"
      >
        Create Account
      </SubmitButton>

      <p className="text-muted/80 text-xs leading-relaxed">
        AUTOVÉRA is a demonstration project: no vehicle here is for sale. Your
        account is real. It stores your name and email address and, if you add
        them, a telephone number and a picture, with Supabase, the database
        service this site uses. Only you and the site&apos;s administrators can
        see them.
      </p>
    </form>
  );
}
