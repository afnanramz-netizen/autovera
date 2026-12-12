import type { Metadata } from "next";
import Link from "next/link";
import {
  AccountsUnavailable,
  authLink,
  AuthShell,
} from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { supabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create an AUTOVÉRA account.",
  robots: { index: false },
};

export default function SignupPage() {
  return (
    <AuthShell
      eyebrow="Your account"
      title={
        <>
          Create an <em className="text-gold">account</em>
        </>
      }
      description="Keep your wishlist and saved configurations with you, on any device."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className={authLink}>
            Sign in
          </Link>
          .
        </>
      }
    >
      {supabaseConfigured ? <SignupForm /> : <AccountsUnavailable />}
    </AuthShell>
  );
}
