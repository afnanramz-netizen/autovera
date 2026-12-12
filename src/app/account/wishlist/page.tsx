import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AccountWishlist,
  WishlistHeader,
} from "@/components/account/dashboard/AccountWishlist";
import {
  AccountProblemNotice,
  ListSkeleton,
} from "@/components/account/dashboard/ui";
import { requireAccount } from "@/lib/account/dashboard";
import { getVehicles } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Wishlist" };

/*
  The wishlist itself is the one the whole site shares (the hearts, the
  /wishlist page), kept in step with the account by src/lib/account/sync.ts.
  This page only makes sure a signed-in visitor is asking.
*/
async function Wishlist() {
  const account = await requireAccount("/account/wishlist");
  if (account.state !== "ready") {
    return <AccountProblemNotice problem={account.state} />;
  }
  return <AccountWishlist vehicles={await getVehicles()} />;
}

export default function AccountWishlistPage() {
  return (
    <>
      <WishlistHeader />
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <Wishlist />
      </Suspense>
    </>
  );
}
