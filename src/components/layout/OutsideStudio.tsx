"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isStudioPath } from "@/lib/configurator/studio-route";

/** The administrator's pages, and their development preview. */
const isAdminPath = (pathname: string) =>
  pathname === "/admin" ||
  pathname.startsWith("/admin/") ||
  pathname.startsWith("/dev/admin/");

/**
 * Shows its content on every page except a car's Configurator studio and the
 * administrator's pages.
 *
 * The studio fills the screen and has its own header, and so does the
 * Admin Command Center, so the site's navigation bar, footer and comparison
 * bar are wrapped in this and step aside there. Everywhere else, including
 * the Configurator's own front page, they are shown as always.
 */
export function OutsideStudio({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isStudioPath(pathname) || isAdminPath(pathname) ? null : children;
}
