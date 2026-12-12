import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AccountsUnavailable,
  authLink,
  AuthShell,
} from "@/components/auth/AuthShell";
import { FormSkeleton } from "@/components/auth/FormSkeleton";
import { LoginForm } from "@/components/auth/LoginForm";
import { supabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your AUTOVÉRA account.",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Your account"
      title={
        <>
          Sign <em className="text-gold">in</em>
        </>
      }
      description="Your wishlist and saved configurations, kept with your account."
      footer={
        <>
          No account yet?{" "}
          <Link href="/signup" className={authLink}>
            Create one
          </Link>
          .
        </>
      }
    >
      {supabaseConfigured ? (
        // The form reads "?next=" from the address, which only the browser
        // knows, so the page shows a stand-in until it has.
        <Suspense fallback={<FormSkeleton />}>
          <LoginForm />
        </Suspense>
      ) : (
        <AccountsUnavailable />
      )}
    </AuthShell>
  );
}
