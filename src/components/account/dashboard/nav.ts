/*
  The dashboard's pages, in the order the sidebar lists them.

  `key` is also the page's name in the development preview
  (/dev/account/<key>), which draws the same pages with sample data.
*/
export const ACCOUNT_PAGES = [
  { key: "overview", label: "Overview", path: "" },
  { key: "profile", label: "Profile", path: "/profile" },
  { key: "wishlist", label: "Wishlist", path: "/wishlist" },
  { key: "vehicles", label: "My Vehicles", path: "/vehicles" },
  { key: "configurations", label: "Configurations", path: "/configurations" },
  { key: "bookings", label: "Test Drives", path: "/bookings" },
  { key: "enquiries", label: "Enquiries", path: "/enquiries" },
  { key: "notifications", label: "Notifications", path: "/notifications" },
  { key: "settings", label: "Settings", path: "/settings" },
] as const;

export type AccountPageKey = (typeof ACCOUNT_PAGES)[number]["key"];
