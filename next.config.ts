import type { NextConfig } from "next";

/*
  Photographs an administrator uploads are kept in this project's own public
  storage bucket ("vehicle-images") and shown from its address. Only that
  host, and only its public files, are allowed. Nothing here is a secret:
  the address is the same one the browser already uses.
*/
function storagePattern() {
  try {
    const { hostname } = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return hostname.endsWith(".supabase.co")
      ? [
          {
            protocol: "https" as const,
            hostname,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [];
  } catch {
    return [];
  }
}

/*
  Headers sent with every page. They switch off a few things a browser does
  by default that this site never needs:
  - X-Content-Type-Options: do not guess a file's type (blocks a download
    from being run as a script).
  - X-Frame-Options: no other website may show AUTOVÉRA inside a frame
    (stops "clickjacking"). The site's own pages may.
  - Referrer-Policy: other sites only learn which site a visitor came from,
    never which page or its address details.
  - Permissions-Policy: the camera, microphone and location are never asked
    for (the site does not use them). Fullscreen is kept for the 3D viewers.

  There is no Content-Security-Policy yet. See docs/launch/README.md.
*/
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self)",
  },
];

const nextConfig: NextConfig = {
  // Do not announce which framework runs the site.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  logging: {
    // While developing, Next.js prints every server action with whatever was
    // sent to it. For the sign-in forms that means emails and passwords in
    // plain text in the terminal. Never useful, so it is off.
    serverFunctions: false,
  },
  experimental: {
    serverActions: {
      // Profile pictures may be up to 2 MB (checked again in the action and
      // by the storage bucket). The default limit for a form is 1 MB.
      bodySizeLimit: "3mb",
    },
  },
  images: {
    // Demo photography is loaded from Unsplash and resized by Next.js.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      ...storagePattern(),
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
