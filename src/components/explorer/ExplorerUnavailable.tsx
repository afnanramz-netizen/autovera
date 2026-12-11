import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { vehicleName } from "@/lib/data/vehicles";
import type { Vehicle } from "@/types";
import { ExplorerCarLinks } from "./ExplorerCarLinks";

/**
 * Shown at /inventory/<car>/explore for a car that has no 3D model.
 * It says so plainly and points to the cars that do have one.
 */
export function ExplorerUnavailable({
  vehicle,
  available,
}: {
  vehicle: Vehicle;
  /** The cars that can be opened in the Explorer. */
  available: Vehicle[];
}) {
  const name = vehicleName(vehicle);

  return (
    <section className="pt-32 pb-24 md:pt-44 md:pb-32">
      <Container>
        <div className="max-w-2xl">
          <Eyebrow>3D Explorer</Eyebrow>
          <h1 className="text-ivory mt-6 font-serif text-5xl leading-[1.05] font-light md:text-6xl">
            No 3D model of this car yet
          </h1>
          <p className="text-silver/80 mt-6 text-sm leading-relaxed">
            We do not have a 3D model of the {name}, so there is nothing to
            explore here. Its photographs and details are on the listing page.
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
            <Eyebrow>Cars you can explore in 3D</Eyebrow>
            <ExplorerCarLinks vehicles={available} className="mt-8" />
          </div>
        )}
      </Container>
    </section>
  );
}
