import { Suspense } from "react";
import { adminGate } from "@/components/admin/guard";
import { CardsSkeleton } from "@/components/admin/ui";
import { SettingsView } from "@/components/admin/views/SettingsView";
import { loadProfile } from "@/lib/account/dashboard";
import { loadAdmins, loadPreferences } from "@/lib/admin/data";

export const metadata = { title: "Settings" };

async function Settings() {
  const gate = await adminGate("/admin/settings");
  if (!gate.ok) return gate.view;
  const { admin } = gate;
  const [profile, preferences, admins] = await Promise.all([
    loadProfile(admin),
    loadPreferences(admin),
    loadAdmins(admin.supabase),
  ]);
  return (
    <SettingsView
      profile={profile}
      preferences={preferences}
      admins={admins}
      currentId={admin.user.id}
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<CardsSkeleton />}>
      <Settings />
    </Suspense>
  );
}
