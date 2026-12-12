import type { NextRequest } from "next/server";
import { ImageResponse } from "next/og";
import { shareCardFor, type PaintFinish } from "@/lib/share/configuration";

/*
  The picture a chat app or social network shows when a link to a configured
  car is shared: /configurator/<car>/card?paint=midnight-blue&finish=matte

  It is drawn from the link's own choices, with no photograph and no image
  file, so there is nothing whose licence needs checking. The 3D model itself
  cannot be drawn here (the server has no graphics card), so the card shows
  the choices: the paint as a disc, and a line for each option. Because it
  does not show the model, it names the model's author and licence in small
  print all the same, which is what the licence asks wherever the model is
  mentioned.

  A car that has no Configurator answers 404. A link with choices the car does
  not have is drawn with those choices left out, as the Configurator does.
*/

const size = { width: 1200, height: 630 };

/** How much of a highlight and of shade the disc gets, per paint finish. */
const SHINE: Record<
  PaintFinish | "none",
  { highlight: number; shade: number }
> = {
  gloss: { highlight: 0.55, shade: 0.4 },
  metallic: { highlight: 0.38, shade: 0.55 },
  matte: { highlight: 0.1, shade: 0.3 },
  none: { highlight: 0.3, shade: 0.4 },
};

export async function GET(
  request: NextRequest,
  context: RouteContext<"/configurator/[slug]/card">,
) {
  const { slug } = await context.params;
  const card = shareCardFor(slug, request.nextUrl.search);
  if (!card) return new Response("No such car", { status: 404 });

  const shine = SHINE[card.paint.finish ?? "none"];
  const subtitle = card.changed
    ? `Configured in ${card.paint.label}`
    : "The original configuration";

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        padding: 56,
        background: "#08090b",
        color: "#f5f5f2",
        position: "relative",
      }}
    >
      {/* A pool of light in the paint colour behind the disc. */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 640,
          height: 630,
          display: "flex",
          background: `radial-gradient(circle at 48% 50%, ${card.paint.hex}55 0%, rgba(8,9,11,0) 62%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 640,
          height: 630,
          display: "flex",
          background:
            "radial-gradient(circle at 48% 50%, rgba(255,255,255,0.07) 0%, rgba(8,9,11,0) 55%)",
        }}
      />

      {/* The paint colour, as a disc with the shine of its finish. */}
      <div
        style={{
          width: 400,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 330,
            height: 330,
            borderRadius: 165,
            display: "flex",
            position: "relative",
            overflow: "hidden",
            background: card.paint.hex,
            border: "2px solid rgba(245,245,242,0.25)",
            boxShadow: `0 30px 90px ${card.paint.hex}88`,
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 330,
              height: 330,
              display: "flex",
              background: `linear-gradient(160deg, rgba(0,0,0,0) 30%, rgba(0,0,0,${shine.shade}) 100%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 330,
              height: 330,
              display: "flex",
              background: `radial-gradient(circle at 30% 24%, rgba(255,255,255,${shine.highlight}) 0%, rgba(255,255,255,0) 42%)`,
            }}
          />
        </div>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          paddingLeft: 36,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 20,
              letterSpacing: 6,
              color: "#c6a66b",
            }}
          >
            <div
              style={{
                width: 48,
                height: 2,
                background: "#c6a66b",
                marginRight: 20,
              }}
            />
            AUTOVÉRA · 3D CONFIGURATOR
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 28,
              fontSize: card.modelName.length > 26 ? 50 : 60,
              lineHeight: 1.08,
            }}
          >
            {card.modelName}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 12,
              fontSize: 26,
              color: "#9299a3",
            }}
          >
            {subtitle}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {card.lines.slice(0, 7).map((line) => (
            <div
              key={line.label}
              style={{
                display: "flex",
                alignItems: "center",
                marginTop: 10,
                fontSize: 26,
              }}
            >
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  marginRight: 18,
                  background: line.swatch,
                  border: "2px solid rgba(245,245,242,0.35)",
                }}
              />
              <div
                style={{
                  display: "flex",
                  width: 230,
                  fontSize: 17,
                  letterSpacing: 3,
                  color: "#9299a3",
                  textTransform: "uppercase",
                }}
              >
                {line.label}
              </div>
              <div style={{ display: "flex" }}>{line.value}</div>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 16,
            color: "#9299a3",
          }}
        >
          <div style={{ display: "flex" }}>
            Demonstration colours, not manufacturer paint codes.
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 6,
              maxWidth: 700,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {`3D model “${card.credit.title}” by ${card.credit.author}, ${card.credit.license}.`}
          </div>
        </div>
      </div>
    </div>,
    {
      ...size,
      headers: {
        // The address holds every choice, so a picture never goes out of date
        // for its address. Short for the browser, long for a shared cache.
        "Cache-Control":
          "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    },
  );
}
