import { loadAccount } from "@/lib/actions/account";
import { useAccount } from "@/stores/account";
import { useConfigurator } from "@/stores/configurator";
import { useWishlist } from "@/stores/wishlist";

/*
  Keeps the browser's wishlist and saved configurations in step with the
  signed-in visitor's account. Browser only.

  The rules:
  - Signing in adds what the browser saved as a guest to the account, then
    shows the account's lists.
  - While signed in, the account is the real list. The browser keeps a copy
    so pages open instantly and still work if the account is unreachable.
  - Signing out empties that copy, so nothing of one person's account is
    left behind on a shared computer.
  - If the account cannot be reached, nothing is thrown away. The browser's
    lists stay as they are and the load is tried again later.
*/

let running: Promise<void> | null = null;
let lastAttempt = 0;
/** After a failed load, wait this long before trying again. */
const RETRY_AFTER_MS = 30_000;

function storesReady() {
  return (
    useWishlist.persist.hasHydrated() && useConfigurator.persist.hasHydrated()
  );
}

/** Loads the account into the browser. Safe to call often. */
export function syncAccount(userId: string) {
  if (running) return running;
  if (useAccount.getState().synced) return Promise.resolve();
  if (Date.now() - lastAttempt < RETRY_AFTER_MS) return Promise.resolve();
  if (!storesReady()) return Promise.resolve();

  lastAttempt = Date.now();
  running = load(userId).finally(() => {
    running = null;
  });
  return running;
}

async function load(userId: string) {
  const wishlist = useWishlist.getState();
  const configurator = useConfigurator.getState();

  // A list left by a different account is not this visitor's to merge.
  if (wishlist.owner && wishlist.owner !== userId) wishlist.replace([], null);
  if (configurator.savedOwner && configurator.savedOwner !== userId) {
    configurator.replaceSaved([], null);
  }

  // Only a guest's lists are handed over. A copy of the account is not:
  // the account already has it, and may have changed on another device.
  const idsAtStart = useWishlist.getState().ids;
  const guestWishlist = useWishlist.getState().owner ? [] : idsAtStart;
  const guestSaved = useConfigurator.getState().savedOwner
    ? []
    : useConfigurator.getState().saved;

  const result = await loadAccount({
    wishlist: guestWishlist.slice(0, 200),
    configurations: guestSaved.slice(0, 50).map((item) => ({
      vehicleSlug: item.vehicleSlug,
      name: item.name.trim().slice(0, 60) || "Configuration",
      selection: item.selection,
    })),
  }).catch(() => null);

  // The visitor may have signed out, or changed account, while it loaded.
  if (useAccount.getState().userId !== userId) return;
  // Not reachable, or the database is not set up: keep the browser's lists.
  if (!result?.ok) return;

  // Anything the visitor saved while the account was loading is kept.
  const addedMeanwhile = useWishlist
    .getState()
    .ids.filter(
      (id) => !idsAtStart.includes(id) && !result.data.wishlist.includes(id),
    );

  useWishlist.getState().replace(result.data.wishlist, userId);
  useConfigurator.getState().replaceSaved(result.data.configurations, userId);
  useAccount.getState().setProfile(result.data.profile);
  // The dashboard's own count, when it is on screen, is the fresher one.
  if (useAccount.getState().unread === null) {
    useAccount.getState().setUnread(result.data.unread);
  }
  useAccount.getState().setSynced(true);

  for (const id of addedMeanwhile) useWishlist.getState().toggle(id);
}

/** Empties the copies of an account. Called when the visitor signs out. */
export function clearAccountCopies() {
  lastAttempt = 0;
  if (!storesReady()) return;
  if (useWishlist.getState().owner) useWishlist.getState().replace([], null);
  if (useConfigurator.getState().savedOwner) {
    useConfigurator.getState().replaceSaved([], null);
  }
}
