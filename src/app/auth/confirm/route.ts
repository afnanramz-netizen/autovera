import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/validation/fields";

/*
  Where the links in Supabase's emails land.

  "Confirm your email" and "Reset your password" both bring the visitor
  here with a one-time code. This exchanges the code for a signed-in session
  and sends the visitor on: to their account, or to the page for choosing a
  new password.

  Two kinds of link are understood:
  - "?code=...": Supabase's standard emails. The code only works in the
    browser that asked for the email.
  - "?token_hash=...&type=...": the email templates recommended in
    docs/backend/README.md. These work in any browser.
*/

const OTP_TYPES: EmailOtpType[] = [
  "signup",
  "email",
  "recovery",
  "invite",
  "magiclink",
  "email_change",
];

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"), "/account");
  const recovering = next.startsWith("/reset-password");
  const failed = recovering
    ? "/forgot-password?notice=link-invalid"
    : "/login?notice=link-invalid";

  const supabase = await createServerSupabase();
  if (!supabase) redirect("/login?notice=unavailable");

  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  let signedIn = false;
  try {
    if (tokenHash && type && OTP_TYPES.includes(type)) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      signedIn = !error;
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      signedIn = !error;
    }
  } catch {
    signedIn = false;
  }

  // `redirect` works by throwing, so it stays outside the try block.
  redirect(signedIn ? next : failed);
}
