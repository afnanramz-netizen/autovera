import { FormStatus } from "@/components/forms/fields";

/** Says why an administrator page cannot show its data. */
export function ConnectionNotice({
  problem,
}: {
  problem: "unavailable" | "not-set-up" | "failed" | "needs-update";
}) {
  const text = {
    unavailable:
      "The account service could not be reached just now, so this page cannot be shown. The rest of the site works as usual. Please try again in a moment.",
    "not-set-up":
      "You are signed in, but the site's database has not been set up yet, so there is nothing to show here (docs/backend/README.md).",
    failed:
      "This page could not be loaded just now. Nothing has been changed. Please try again in a moment.",
    "needs-update":
      "This page needs the Admin Command Center database update (supabase/migrations/20261214100000_admin_command_center.sql), which has not been run on this project yet. See docs/backend/README.md, step 7. Nothing is lost: the page fills in once it has been run.",
  }[problem];
  return (
    <div className="max-w-2xl">
      <FormStatus tone={problem === "failed" ? "error" : "info"}>
        {text}
      </FormStatus>
    </div>
  );
}
