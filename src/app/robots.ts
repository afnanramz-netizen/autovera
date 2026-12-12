import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/*
  What search engines may look at. The private areas are kept out here and
  also carry a "noindex" tag of their own, so they stay out even if someone
  links to them. (Pages such as the sign-in form are left crawlable on
  purpose, so a crawler can read their "noindex" tag.)
*/
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/account", "/auth/", "/dev/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
