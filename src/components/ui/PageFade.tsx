import type { ReactNode } from "react";

/*
  Soft fade-in used for page transitions.
  The template.tsx files re-export this. Next.js re-creates a template each
  time the visitor moves to another page, which replays the CSS animation
  (defined in globals.css). No JavaScript is involved.
*/
export function PageFade({ children }: { children: ReactNode }) {
  return <div className="page-fade">{children}</div>;
}
