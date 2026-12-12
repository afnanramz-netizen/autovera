import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AccountsUnavailable,
  authLink,
  AuthShell,
} from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { FormSkeleton } from "@/components/auth/FormSkeleton";
import { supabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Ask for a link to choose a new AUTOVÉRA password.",
  robots: { index: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="Your account"
      title={
        <>
          Reset your <em className="text-gold">password</em>
        </>
      }
      description="Enter the email address of your account and we will send you a link for choosing a new password."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className={authLink}>
            Back to sign in
          </Link>
          .
        </>
      }
    >
      {supabaseConfigured ? (
        <Suspense fallback={<FormSkeleton fields={1} />}>
          <ForgotPasswordForm />
        </Suspense>
      ) : (
        <AccountsUnavailable />
      )}
    </AuthShell>
  );
}
