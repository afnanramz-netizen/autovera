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

const nextConfig: NextConfig = {
  /* config options here */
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
