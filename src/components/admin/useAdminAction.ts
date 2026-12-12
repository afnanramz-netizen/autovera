"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/components/forms/server";
import type { ActionResult } from "@/lib/actions/result";
import { useAccount } from "@/stores/account";

/*
  Runs a server action from a button: marks the button busy, shows the
  result as a message at the bottom of the screen, and redraws the page so
  it matches what was saved.
*/
export function useAdminAction() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function run<T>(
    key: string,
    action: () => Promise<ActionResult<T>>,
    options: { refresh?: boolean; quiet?: boolean } = {},
  ) {
    setBusy(key);
    const result = await send(action);
    setBusy(null);
    if (result.ok) {
      if (!options.quiet) {
        useAccount.getState().say(result.message ?? "Saved.", "info");
      }
      if (options.refresh !== false) router.refresh();
    } else {
      useAccount.getState().say(result.message, "error");
    }
    return result;
  }

  return { busy, run };
}
