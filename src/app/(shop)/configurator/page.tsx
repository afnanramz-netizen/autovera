import type { Metadata } from "next";
import { SavedOverview } from "@/components/configurator/SavedConfigurations";
import { ExplorerCarLinks } from "@/components/explorer/ExplorerCarLinks";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { buildCatalogue } from "@/lib/configurator/options";
import { getConfiguratorVehicles } from "@/lib/data/vehicles";

export const metadata: Metadata = {
  title: "3D Configurator",
  description:
    "Change the paint, finish, wheels, brake calipers and interior colours of a 3D car model and see every change at once.",
};

/*
  The Configurator's front page: /configurator

  Lists the cars that can be configured (those with a tested 3D model) and
  the configurations saved in this browser.
*/
export default function ConfiguratorPage() {
  const vehicles = getConfiguratorVehicles();

  // What the saved list needs to describe a configuration and link to it.
  const cars = Object.fromEntries(
    vehicles.flatMap((vehicle) =>
      vehicle.model3d
        ? [
            [
              vehicle.slug,
              {
                name: vehicle.model3d.name,
                catalogue: buildCatalogue(vehicle.model3d),
              },
            ],
          ]
        : [],
    ),
  );

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Configurator" }]}
        eyebrow="3D Configurator"
        title="Make it yours"
        description="Choose a car, then change its paint, finish, wheels, brake calipers and interior colours on a 3D model. Every change shows on the car at once."
      />

      <Container className="py-16 md:py-24">
        <section>
          <Eyebrow>Choose a car</Eyebrow>
          {vehicles.length > 0 ? (
            <ExplorerCarLinks
              vehicles={vehicles}
              to="configurator"
              photos
              className="mt-8"
            />
          ) : (
            <p className="text-muted mt-8 text-sm">
              No car has a 3D model to configure yet.
            </p>
          )}
          <p className="text-muted/80 mt-6 max-w-2xl text-xs leading-relaxed">
            Only cars with a tested 3D model can be configured, and each one
            offers only what its model can really show: a model without an
            interior has no interior options. The colours are AUTOVÉRA
            demonstration colours, not manufacturer paint codes. Each photograph
            is of the listed car, which can differ from the 3D model named
            beside it.
          </p>
        </section>

        <section className="mt-20">
          <Eyebrow>Your saved configurations</Eyebrow>
          <div className="mt-8">
            <SavedOverview cars={cars} />
          </div>
          <p className="text-muted/80 mt-6 max-w-2xl text-xs leading-relaxed">
            Saved in this browser, on this device only. AUTOVÉRA has no customer
            accounts yet, so nothing is uploaded or synced to other devices.
          </p>
        </section>
      </Container>
    </>
  );
}
