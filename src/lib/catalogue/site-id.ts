/*
  The id the pages and the browser use for a listing, its "site id".

  A built-in listing is known by the short id it has always had ("atv-001"),
  which wishlists and saved lists in browsers already hold. A listing added
  in the admin pages has no short id, so its database id is used, which is
  just as stable. Plain data, no server parts, so the tests can read it.
*/

/** The site id of a listing's database row. */
export const siteIdOf = (row: { id: string; legacy_id: string | null }) =>
  row.legacy_id ?? row.id;

/** True when `value` is written like a database id. */
export const isDatabaseId = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
