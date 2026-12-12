"use client";

import { useState } from "react";
import { FormStatus } from "@/components/forms/fields";
import { send } from "@/components/forms/server";
import { Button } from "@/components/ui/Button";
import { requestPasswordReset } from "@/lib/actions/auth";

/**
 * "I have forgotten my password": sends the reset link to the signed-in
 * administrator's own address. The address is never typed here, so this
 * cannot be used to send a link to anyone else. The link opens the site's
 * ordinary /reset-password page, the same one customers use.
 */
export function ForgotPasswordButton({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{
    tone: "error" | "success";
    text: string;
  } | null>(null);

  async function sendLink() {
    setBusy(true);
    setStatus(null);
    const result = await send(() => requestPasswordReset({ email }));
    setBusy(false);
    setStatus(
      result.ok
        ? {
            tone: "success",
            text: "A link to choose a new password is on its way to your email address. It works once and runs out after a while.",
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
        onClick={() => void sendLink()}
      >
        {busy ? "Sending" : "Email Me a Reset Link"}
      </Button>
      {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}
    </div>
  );
}
