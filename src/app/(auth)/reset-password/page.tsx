import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AccountsUnavailable,
  authLink,
  AuthShell,
} from "@/components/auth/AuthShell";
import { FormSkeleton } from "@/components/auth/FormSkeleton";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { FormStatus } from "@/components/forms/fields";
import { Button } from "@/components/ui/Button";
import { supabaseConfigured } from "@/lib/supabase/config";
import { getSessionUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Choose a New Password",
  robots: { index: false },
};

/*
  A visitor arrives here from the link in a "reset your password" email.
  By then /auth/confirm has swapped the link's one-time code for a session,
  so being signed in is the proof that they own the address. Without a
  session there is nothing to reset, and the page says so.
*/
async function ResetPassword() {
  const { user, reachable } = await getSessionUser();

  if (!user) {
    return (
      <div className="space-y-6">
        <FormStatus tone="info">
          {reachable
            ? "This page only works from the link in a reset email, and that link has run out, was used already, or was opened in a different browser."
            : "We could not reach the account service just now. Please try the link from your email again in a moment."}
        </FormStatus>
        <Button href="/forgot-password" variant="outline">
          Ask for a new link
        </Button>
      </div>
    );
  }

  return (
    <>
      <p className="text-muted mb-7 text-sm leading-relaxed">
        Choosing a new password for{" "}
        <span className="text-ivory break-all">{user.email}</span>.
      </p>
      <ResetPasswordForm />
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      eyebrow="Your account"
      title={
        <>
          Choose a new <em className="text-gold">password</em>
        </>
      }
      footer={
        <Link
          href="/login"
          className={`${authLink} inline-flex min-h-6 items-center`}
        >
          Back to sign in
        </Link>
      }
    >
      {supabaseConfigured ? (
        <Suspense fallback={<FormSkeleton />}>
          <ResetPassword />
        </Suspense>
      ) : (
        <AccountsUnavailable />
      )}
    </AuthShell>
  );
}
