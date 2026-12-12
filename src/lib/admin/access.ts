import "server-only";
import {
  type AccountProblem,
  type ReadyAccount,
  requireAccount,
} from "@/lib/account/dashboard";
import type { ActionFailure } from "@/lib/actions/result";
import { databaseFailure, fail, requireUser } from "@/lib/actions/shared";

/*
  Who may use the administrator's pages and actions.

  The rule is one line: the account's profile says "admin". It is read from
  the database on the server, for every page and every action, and never
  from anything the browser sends. A role cannot be changed through the web
  API at all (migration 2), so a customer has no way to give it to themselves.

  This is the courtesy, not the lock. Every query an administrator page makes
  is also checked by the database's own row level security, which lets only
  an administrator read or change this data whatever the site's code asks.
*/

/** A signed-in administrator, with the database client acting as them. */
export type ReadyAdmin = ReadyAccount;

/** Why an admin page cannot be shown. */
export type AdminProblem = AccountProblem | { state: "forbidden" };

/**
 * The administrator for an admin page.
 *
 * Signed-out visitors are sent to sign in and brought back to `path`. A
 * signed-in customer gets "forbidden", which the page draws as the ordinary
 * "Page not found": it does not say that an administrator area is there.
 * If the account service cannot be reached, the problem is returned for the
 * page to explain.
 */
export async function requireAdmin(
  path: string,
): Promise<ReadyAdmin | AdminProblem> {
  const account = await requireAccount(path);
  if (account.state !== "ready") return account;
  if (account.profile.role !== "admin") return { state: "forbidden" };
  return account;
}

/**
 * The administrator behind a server action, or the failure to send back.
 * The role is read again from the database on every call.
 */
export async function requireAdminUser(): Promise<
  | { failure: ActionFailure }
  | {
      failure?: undefined;
      supabase: ReadyAccount["supabase"];
      user: ReadyAccount["user"];
    }
> {
  const session = await requireUser();
  if (session.failure) return { failure: session.failure };

  const { data, error } = await session.supabase
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();
  if (error) return { failure: databaseFailure("check administrator", error) };
  if (data?.role !== "admin") {
    return {
      failure: fail("signed-out", "You do not have permission to do that."),
    };
  }
  return { supabase: session.supabase, user: session.user };
}
