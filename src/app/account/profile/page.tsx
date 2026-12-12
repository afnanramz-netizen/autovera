import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ProfileHeader,
  ProfileView,
} from "@/components/account/dashboard/ProfileView";
import {
  AccountProblemNotice,
  PanelsSkeleton,
} from "@/components/account/dashboard/ui";
import { loadProfile, requireAccount } from "@/lib/account/dashboard";

export const metadata: Metadata = { title: "Profile" };

async function Profile() {
  const account = await requireAccount("/account/profile");
  if (account.state !== "ready") {
    return <AccountProblemNotice problem={account.state} />;
  }
  return <ProfileView data={await loadProfile(account)} />;
}

export default function ProfilePage() {
  return (
    <>
      <ProfileHeader />
      <Suspense fallback={<PanelsSkeleton />}>
        <Profile />
      </Suspense>
    </>
  );
}
