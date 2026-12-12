import type { MetadataRoute } from "next";
import { getVehicles } from "@/lib/catalogue";
import { hasTested3dModel } from "@/lib/data/vehicles";
import { absoluteUrl } from "@/lib/site";

/*
  Every public page a search engine should know about.

  Left out on purpose: About, Privacy and Terms while they are "coming soon"
  pages (add them to the list below once they are written), the account and
  admin pages, the sign-in forms, the
  wishlist and the comparison (they are personal or empty until used), and the
  3D pages of cars that have no tested 3D model yet.

  The car pages come from the same vehicle list the site shows, so a listing
  added in the admin pages appears here by itself, and a deleted one goes.
*/
const PAGES = [
  { path: "/", priority: 1 },
  { path: "/inventory", priority: 0.9 },
  { path: "/configurator", priority: 0.7 },
  { path: "/showroom", priority: 0.7 },
  { path: "/test-drive", priority: 0.6 },
  { path: "/contact", priority: 0.5 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const vehicles = await getVehicles();

  return [
    ...PAGES.map(({ path, priority }) => ({
      url: absoluteUrl(path),
      priority,
    })),
    ...vehicles.flatMap((vehicle) => [
      { url: absoluteUrl(`/inventory/${vehicle.slug}`), priority: 0.8 },
      ...(hasTested3dModel(vehicle)
        ? [
            {
              url: absoluteUrl(`/inventory/${vehicle.slug}/explore`),
              priority: 0.5,
            },
            {
              url: absoluteUrl(`/configurator/${vehicle.slug}`),
              priority: 0.5,
            },
          ]
        : []),
    ]),
  ];
}
