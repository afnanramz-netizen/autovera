/*
  The administrator's pages, in the order the sidebar lists them.

  `key` is also the page's name in the development preview
  (/dev/admin/<key>), which draws the same pages with sample data.
*/
export const ADMIN_PAGES = [
  { key: "overview", label: "Overview", path: "", group: "Menu" },
  { key: "vehicles", label: "Vehicles", path: "/vehicles", group: "Menu" },
  { key: "customers", label: "Customers", path: "/customers", group: "Menu" },
  { key: "enquiries", label: "Enquiries", path: "/enquiries", group: "Menu" },
  { key: "bookings", label: "Bookings", path: "/bookings", group: "Menu" },
  { key: "analytics", label: "Analytics", path: "/analytics", group: "Menu" },
  {
    key: "activity",
    label: "Activity Logs",
    path: "/activity",
    group: "System",
  },
  { key: "settings", label: "Settings", path: "/settings", group: "System" },
] as const;

export type AdminPageKey = (typeof ADMIN_PAGES)[number]["key"];

/** Where a page lives: on the real site, or in the development preview. */
export const adminHref = (
  page: (typeof ADMIN_PAGES)[number],
  preview: boolean,
) => (preview ? `/dev/admin/${page.key}` : `/admin${page.path}`);
