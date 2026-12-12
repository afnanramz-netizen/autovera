import type { Metadata } from "next";
import { Suspense } from "react";
import {
  SettingsHeader,
  SettingsView,
} from "@/components/account/dashboard/SettingsView";
import {
  AccountProblemNotice,
  PanelsSkeleton,
} from "@/components/account/dashboard/ui";
import { loadSettings, requireAccount } from "@/lib/account/dashboard";

export const metadata: Metadata = { title: "Settings" };

async function Settings() {
  const account = await requireAccount("/account/settings");
  if (account.state !== "ready") {
    return <AccountProblemNotice problem={account.state} />;
  }
  return <SettingsView data={await loadSettings(account)} />;
}

export default function AccountSettingsPage() {
  return (
    <>
      <SettingsHeader />
      <Suspense fallback={<PanelsSkeleton />}>
        <Settings />
      </Suspense>
    </>
  );
}
