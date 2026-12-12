import { create } from "zustand";
import type { AccountProfile } from "@/lib/account/types";

/*
  Who is using the site right now, as the browser knows it.

  This is for drawing the page only: showing "Account" instead of "Login",
  or a form instead of a sign-in prompt. It is not a security check and
  nothing is protected by it. Every request is checked again on the server,
  and the database's own rules decide what anyone may read or change.
*/

export type AccountStatus =
  /** Not known yet: the browser has not looked at the session. */
  | "loading"
  /** This copy of the site has no account service configured. */
  | "unavailable"
  | "signed-out"
  | "signed-in";

export type Notice = { id: number; tone: "info" | "error"; text: string };

type AccountState = {
  status: AccountStatus;
  userId: string | null;
  email: string | null;
  /** The visitor's profile, once it has been loaded from the account. */
  profile: AccountProfile | null;
  /** True once the wishlist and configurations mirror the account. */
  synced: boolean;
  /** Unread notifications; null while that is not known. */
  unread: number | null;
  /** A short message shown at the bottom of the screen. */
  notice: Notice | null;
  setSession: (
    session: { userId: string; email: string | null } | null,
  ) => void;
  setUnavailable: () => void;
  setProfile: (profile: AccountProfile | null) => void;
  setSynced: (synced: boolean) => void;
  setUnread: (unread: number | null) => void;
  say: (text: string, tone?: Notice["tone"]) => void;
  dismiss: () => void;
};

let noticeId = 0;

export const useAccount = create<AccountState>()((set, get) => ({
  status: "loading",
  userId: null,
  email: null,
  profile: null,
  synced: false,
  unread: null,
  notice: null,
  setSession: (session) => {
    if (!session) {
      if (get().status === "signed-out") return;
      set({
        status: "signed-out",
        userId: null,
        email: null,
        profile: null,
        synced: false,
        unread: null,
      });
      return;
    }
    const sameUser = get().userId === session.userId;
    if (
      sameUser &&
      get().status === "signed-in" &&
      get().email === session.email
    ) {
      return;
    }
    set({
      status: "signed-in",
      userId: session.userId,
      email: session.email,
      // Another account's details must never linger.
      ...(sameUser ? {} : { profile: null, synced: false, unread: null }),
    });
  },
  setUnavailable: () => set({ status: "unavailable" }),
  setProfile: (profile) => set({ profile }),
  setSynced: (synced) => set({ synced }),
  setUnread: (unread) => set({ unread }),
  say: (text, tone = "info") =>
    set({ notice: { id: (noticeId += 1), tone, text } }),
  dismiss: () => set({ notice: null }),
}));
