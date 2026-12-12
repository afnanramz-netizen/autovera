import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { VehicleCard } from "@/components/vehicles/VehicleCard";
import { getVehicles } from "@/lib/catalogue";
import { getRelatedVehicles } from "@/lib/data/vehicles";
import type { Vehicle } from "@/types";

// "You may also like": similar vehicles shown at the end of a vehicle page.
export async function RelatedVehicles({ vehicle }: { vehicle: Vehicle }) {
  const related = getRelatedVehicles(vehicle, 3, await getVehicles());

  return (
    <section className="bg-charcoal mt-24 py-24 md:mt-32 md:py-32">
      <Container>
        <Reveal className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            eyebrow="Continue exploring"
            title="You may also like"
          />
          <Button
            href="/inventory"
            variant="outline"
            className="self-start md:self-auto"
          >
            View All Cars
          </Button>
        </Reveal>
        <Reveal
          stagger={0.1}
          className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {related.map((item) => (
            <VehicleCard
              key={item.id}
              vehicle={item}
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            />
          ))}
        </Reveal>
      </Container>
    </section>
  );
}
