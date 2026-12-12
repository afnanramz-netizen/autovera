import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/constants";

/*
  The picture shown when a link to the site is shared (chat apps, social
  networks). Drawn here from the site's own colours, so there is no image
  file to keep up to date and no photograph whose licence needs checking.
*/
export const alt = `${siteConfig.name}: ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background:
          "radial-gradient(ellipse at 20% 0%, #2a2216 0%, #08090b 60%)",
        color: "#f5f5f2",
      }}
    >
      <div
        style={{
          width: 96,
          height: 2,
          background: "#c6a66b",
          marginBottom: 44,
        }}
      />
      <div
        style={{
          fontSize: 116,
          letterSpacing: 28,
          paddingLeft: 28,
          color: "#f5f5f2",
        }}
      >
        AUTOVÉRA
      </div>
      <div
        style={{
          marginTop: 36,
          fontSize: 34,
          letterSpacing: 12,
          paddingLeft: 12,
          textTransform: "uppercase",
          color: "#c6a66b",
        }}
      >
        {siteConfig.tagline}
      </div>
      <div style={{ marginTop: 56, fontSize: 26, color: "#9299a3" }}>
        A curated marketplace for the world&apos;s finest automobiles
      </div>
    </div>,
    size,
  );
}
