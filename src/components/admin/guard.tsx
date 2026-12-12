import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ConnectionNotice } from "@/components/admin/notice";
import { requireAdmin, type ReadyAdmin } from "@/lib/admin/access";
import type { Loaded } from "@/lib/admin/data";

/*
  The first thing every administrator page does, before it reads anything.

  Returns the signed-in administrator, or the page to show instead:
  - a signed-out visitor is sent to sign in (and brought back afterwards),
  - a customer gets the ordinary "page not found",
  - a problem with the account service is explained in a sentence.

  Usage, at the top of a page's async body:

      const gate = await adminGate("/admin/vehicles");
      if (!gate.ok) return gate.view;
      const { admin } = gate;
*/
export async function adminGate(
  path: string,
): Promise<{ ok: true; admin: ReadyAdmin } | { ok: false; view: ReactNode }> {
  const admin = await requireAdmin(path);
  if (admin.state === "ready") return { ok: true, admin };
  if (admin.state === "forbidden") notFound();
  return {
    ok: false,
    view: (
      <ConnectionNotice
        problem={
          admin.state === "not-set-up"
            ? "not-set-up"
            : admin.state === "failed"
              ? "failed"
              : "unavailable"
        }
      />
    ),
  };
}

/** The notice for a loader that could not give its data, or null when it did. */
export function loadedProblem<T>(loaded: Loaded<T>): ReactNode | null {
  if (loaded.state === "ready") return null;
  return <ConnectionNotice problem={loaded.state} />;
}
