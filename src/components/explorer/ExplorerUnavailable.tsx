import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { vehicleName } from "@/lib/data/vehicles";
import type { Vehicle } from "@/types";
import { ExplorerCarLinks } from "./ExplorerCarLinks";

/**
 * Shown at /inventory/<car>/explore and at /configurator/<car> for a car
 * that has no 3D model for that page. It says so plainly and points to the
 * cars that do have one.
 */
export function ExplorerUnavailable({
  vehicle,
  available,
  page = "explorer",
}: {
  vehicle: Vehicle;
  /** The cars that do have this kind of 3D page. */
  available: Vehicle[];
  page?: "explorer" | "configurator";
}) {
  const name = vehicleName(vehicle);
  const configuring = page === "configurator";

  return (
    <section className="pt-32 pb-24 md:pt-44 md:pb-32">
      <Container>
        <div className="max-w-2xl">
          <Eyebrow>{configuring ? "3D Configurator" : "3D Explorer"}</Eyebrow>
          <h1 className="text-ivory mt-6 font-serif text-5xl leading-[1.05] font-light md:text-6xl">
            {configuring
              ? "This car cannot be configured yet"
              : "No 3D model of this car yet"}
          </h1>
          <p className="text-silver/80 mt-6 text-sm leading-relaxed">
            {configuring
              ? `We do not have a 3D model of the ${name}, so its colours cannot be changed and previewed here. Its photographs and details are on the listing page.`
              : `We do not have a 3D model of the ${name}, so there is nothing to explore here. Its photographs and details are on the listing page.`}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button href={`/inventory/${vehicle.slug}`}>
              Back to the {vehicle.model}
            </Button>
            <Button href="/inventory" variant="outline">
              Explore All Cars
            </Button>
          </div>
        </div>

        {available.length > 0 && (
          <div className="mt-20">
            <Eyebrow>
              {configuring
                ? "Cars you can configure in 3D"
                : "Cars you can explore in 3D"}
            </Eyebrow>
            <ExplorerCarLinks vehicles={available} to={page} className="mt-8" />
          </div>
        )}
      </Container>
    </section>
  );
}
