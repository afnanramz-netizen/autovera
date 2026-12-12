import { ArrowUpRight, Download } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { vehicleName } from "@/lib/data/vehicles";
import { formatNumber, formatPrice } from "@/lib/format";
import type { Vehicle, VehicleModel3d } from "@/types";
import { ExplorerCarLinks } from "./ExplorerCarLinks";
import {
  accelerationFigure,
  powerFigure,
  topSpeedFigure,
} from "@/lib/vehicles/figures";

/*
  Everything under the 3D view: what the model shows and what it leaves out,
  the listing it belongs to, and the credit its licence requires. Used under
  the 3D Explorer and under the Configurator.

  The two are kept apart on purpose. The facts on the left come from the 3D
  model; the figures on the right belong to the listing. When the model is
  not the exact car in the listing, the page says which is which.
*/
export function ExplorerDetails({
  vehicle,
  model,
  others,
  page = "explorer",
  crossLink,
}: {
  vehicle: Vehicle;
  model: VehicleModel3d;
  /** The other cars that have this kind of 3D page. */
  others: Vehicle[];
  /** Which 3D page these details sit under. */
  page?: "explorer" | "configurator";
  /** A button to the car's other 3D page, when it has one. */
  crossLink?: { label: string; href: string };
}) {
  const listingName = vehicleName(vehicle);
  const megabytes = (model.fileBytes / 1048576).toFixed(1);
  const { credit, dimensions } = model;

  const facts: [label: string, value: string][] = [
    ["Length", `${dimensions.length.toFixed(2)} m`],
    ["Width", `${dimensions.width.toFixed(2)} m`],
    ["Height", `${dimensions.height.toFixed(2)} m`],
    ["Interior", model.interiorViewAvailable ? "Modelled" : "Not modelled"],
    ["Detail", `${formatNumber(model.triangles)} triangles`],
    ["Download", `${megabytes} MB`],
  ];

  const stats = [
    { label: "Power", ...powerFigure(vehicle) },
    { label: "0–100 km/h", ...accelerationFigure(vehicle) },
    { label: "Top speed", ...topSpeedFigure(vehicle) },
  ];

  return (
    <div id="explorer-details" className="scroll-mt-20">
      <Container className="grid gap-x-16 gap-y-16 py-20 md:py-28 lg:grid-cols-12">
        {/* What the 3D model is. */}
        <section className="lg:col-span-7">
          <Eyebrow>On show in 3D</Eyebrow>
          <h2 className="text-ivory mt-6 font-serif text-4xl leading-[1.05] font-light md:text-5xl">
            {model.name}
          </h2>
          <p className="text-silver/80 mt-6 max-w-xl text-sm leading-relaxed">
            {model.differenceFromListing ??
              `This 3D model shows the listed ${listingName}.`}
          </p>

          <dl className="border-ivory/10 mt-10 grid border-t sm:grid-cols-2 sm:gap-x-12">
            {facts.map(([label, value]) => (
              <div
                key={label}
                className="border-ivory/10 flex items-baseline justify-between gap-6 border-b py-4"
              >
                <dt className="text-muted shrink-0 text-xs tracking-[0.14em] uppercase">
                  {label}
                </dt>
                <dd className="text-ivory text-right text-sm">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted/80 mt-5 max-w-xl text-xs leading-relaxed">
            The dimensions are measured from the 3D model itself, with mirrors
            and aerodynamic parts included. They are not the manufacturer&apos;s
            figures.
          </p>

          <h3 className="text-ivory mt-12 text-xs font-semibold tracking-[0.18em] uppercase">
            Good to know
          </h3>
          <ul className="text-silver/80 mt-5 max-w-xl space-y-3 text-sm leading-relaxed">
            {model.visitorNotes.map((note) => (
              <li key={note} className="flex gap-4">
                <span
                  aria-hidden
                  className="bg-gold/70 mt-2.5 h-px w-4 shrink-0"
                />
                {note}
              </li>
            ))}
          </ul>

          {model.interiorViews.length > 0 && (
            <>
              <h3 className="text-ivory mt-12 text-xs font-semibold tracking-[0.18em] uppercase">
                Inside the cabin
              </h3>
              <dl className="mt-5 max-w-xl space-y-4">
                {model.interiorViews.map((view) => (
                  <div key={view.id} className="flex gap-4">
                    <dt className="text-ivory w-32 shrink-0 text-sm">
                      {view.label}
                    </dt>
                    <dd className="text-silver/80 text-sm leading-relaxed">
                      {view.description}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>

        {/* The listing this page belongs to. */}
        <aside className="lg:col-span-5">
          <div className="border-ivory/10 bg-card border p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                The listed vehicle
              </p>
              <p className="border-gold/40 text-gold border px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.18em] uppercase">
                Demonstration listing
              </p>
            </div>
            <h2 className="text-ivory mt-5 font-serif text-3xl font-light">
              {listingName}
            </h2>
            <p className="text-muted mt-1 text-xs">
              {[vehicle.year, vehicle.exteriorColor]
                .filter(Boolean)
                .join(" · ")}
            </p>

            <dl className="border-ivory/10 mt-6 grid grid-cols-3 gap-4 border-t pt-6">
              {stats.map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse">
                  <dt className="text-muted mt-1 text-[0.65rem] tracking-[0.16em] uppercase">
                    {stat.label}
                  </dt>
                  <dd className="text-ivory font-serif text-2xl">
                    {stat.value}
                    <span className="text-silver ml-1 font-sans text-[0.65rem]">
                      {stat.unit}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-muted/80 mt-5 text-xs leading-relaxed">
              {vehicle.specsVerified
                ? "Figures checked against the manufacturer's published data."
                : "Demonstration specifications, not verified against the manufacturer's data."}
              {!model.matchesListing &&
                ` They describe the listed ${vehicle.model}, not the ${model.label} shown in 3D.`}
            </p>

            <p className="text-muted mt-6 text-[0.65rem] tracking-[0.18em] uppercase">
              Demo price
            </p>
            <p className="text-ivory mt-1 font-serif text-4xl font-light">
              {formatPrice(vehicle.price)}
            </p>
            <p className="text-muted mt-2 text-xs leading-relaxed">
              Illustrative price for demonstration only. This is not an offer of
              sale.
            </p>

            <div className="mt-7 flex flex-col gap-3">
              <Button href={`/inventory/${vehicle.slug}`} className="h-12">
                View the Full Listing
              </Button>
              {crossLink && (
                <Button
                  href={crossLink.href}
                  variant="outline"
                  className="h-12"
                >
                  {crossLink.label}
                </Button>
              )}
              {vehicle.availability !== "Sold" && (
                <Button
                  href={`/test-drive?vehicle=${vehicle.slug}`}
                  variant="outline"
                  className="h-12"
                >
                  Book a Test Drive
                </Button>
              )}
            </div>
          </div>
        </aside>

        {/* Credit. The model's licence requires all of this. */}
        <section
          id="model-credit"
          className="border-ivory/10 scroll-mt-28 border-t pt-14 lg:col-span-12"
        >
          <div className="grid gap-x-16 gap-y-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <Eyebrow>Credit and licence</Eyebrow>
              <p className="text-ivory mt-6 font-serif text-3xl leading-tight font-light">
                “{credit.title}”
              </p>
              <p className="text-silver/80 mt-2 text-sm">by {credit.author}</p>
            </div>

            <div className="text-silver/80 max-w-2xl space-y-5 text-sm leading-relaxed lg:col-span-8">
              <p>
                This 3D model was made by {credit.author} and is used here under
                the {credit.license} licence. It was not made by AUTOVÉRA or by
                the vehicle&apos;s manufacturer.
              </p>
              <p>
                <span className="text-ivory">What we changed.</span>{" "}
                {credit.changes}
              </p>
              {credit.shareAlike && (
                <p>
                  <span className="text-ivory">Share-alike.</span> This licence
                  asks that changed versions are shared on the same terms. Our
                  web-ready version of the model is therefore offered under{" "}
                  {credit.license} as well, and you can download it below.
                </p>
              )}
              <ul className="flex flex-wrap gap-x-8 gap-y-3 pt-2">
                <CreditLink href={credit.sourceUrl} external>
                  Original model
                </CreditLink>
                <CreditLink href={credit.authorUrl} external>
                  {credit.author}
                </CreditLink>
                <CreditLink href={credit.licenseUrl} external>
                  {credit.license} licence
                </CreditLink>
                <CreditLink href={credit.creditsPath} external>
                  Full credit file
                </CreditLink>
                {credit.shareAlike && (
                  <li>
                    <a
                      href={model.path}
                      download
                      className="text-gold hover:text-gold-soft inline-flex items-center gap-2 text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300"
                    >
                      Our version (.glb, {megabytes} MB)
                      <Download className="size-3.5" strokeWidth={1.5} />
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </section>

        {others.length > 0 && (
          <section className="lg:col-span-12">
            <Eyebrow>
              {page === "configurator"
                ? "More cars to configure"
                : "More cars in 3D"}
            </Eyebrow>
            <ExplorerCarLinks vehicles={others} to={page} className="mt-8" />
          </section>
        )}
      </Container>
    </div>
  );
}

function CreditLink({
  href,
  external,
  children,
}: {
  href: string;
  external?: boolean;
  children: ReactNode;
}) {
  return (
    <li>
      <a
        href={href}
        {...(external && { target: "_blank", rel: "noopener noreferrer" })}
        className="text-gold hover:text-gold-soft inline-flex items-center gap-2 text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300"
      >
        {children}
        <ArrowUpRight className="size-3.5" strokeWidth={1.5} />
      </a>
    </li>
  );
}
