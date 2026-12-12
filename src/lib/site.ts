/*
  The site's own public address, for the places that need a complete one:
  the sitemap, canonical links, sharing cards and structured data.

  In order of preference:
  1. NEXT_PUBLIC_SITE_URL, if it is set (see .env.example). Use this when the
     site gets its own domain.
  2. VERCEL_PROJECT_PRODUCTION_URL, which Vercel fills in by itself with the
     project's main address. It is also set on preview builds, so a preview's
     canonical links point at the real site, not at the preview.
  3. The address the site was first published at, when it is built for
     production somewhere else (for example on a computer, to test the
     build).
  4. Your own computer, while developing.

  Never has a trailing slash.
*/
export const PUBLISHED_URL = "https://autovera-murex.vercel.app";

function asOrigin(value: string | undefined) {
  const text = value?.trim();
  if (!text) return null;
  try {
    const url = new URL(text.includes("://") ? text : `https://${text}`);
    return url.origin;
  } catch {
    return null;
  }
}

export function siteUrl(): string {
  return (
    asOrigin(process.env.NEXT_PUBLIC_SITE_URL) ??
    asOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
    (process.env.NODE_ENV === "production"
      ? PUBLISHED_URL
      : "http://localhost:3100")
  );
}

/** A path on this site as a complete address, e.g. "/inventory" . */
export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}
