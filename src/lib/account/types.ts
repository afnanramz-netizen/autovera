import type { UserRole } from "@/lib/supabase/database.types";
import type { SavedConfiguration } from "@/types";

/** The parts of a profile the site shows to its owner. */
export type AccountProfile = {
  fullName: string | null;
  phone: string | null;
  role: UserRole;
};

/** Everything a browser needs after its owner signs in, in one answer. */
export type AccountSnapshot = {
  profile: AccountProfile | null;
  /** Listing ids as the site's code writes them ("atv-001"), newest first. */
  wishlist: string[];
  configurations: SavedConfiguration[];
  /** Unread notifications; null when they could not be counted. */
  unread: number | null;
};
