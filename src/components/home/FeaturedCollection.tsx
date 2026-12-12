import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { VehicleCard } from "@/components/vehicles/VehicleCard";
import { getFeaturedVehicles } from "@/lib/catalogue";

const COUNT_WORDS = ["No", "One", "Two", "Three", "Four", "Five"];
/** The most cars the home page's editorial grid shows. */
const MOST_SHOWN = 5;

// Reads the same catalogue as the inventory, so a card here and the matching
// inventory card can never disagree. Which cars are featured is chosen in the
// Admin Command Center; the grid shows the first five of them.
export async function FeaturedCollection() {
  const featured = (await getFeaturedVehicles()).slice(0, MOST_SHOWN);
  if (featured.length === 0) return null;
  const [lead, second, ...rest] = featured;

  return (
    <section id="collection" className="bg-obsidian py-24 md:py-36">
      <Container>
        <Reveal className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            eyebrow="Featured collection"
            title={
              <>
                {COUNT_WORDS[featured.length]}{" "}
                {featured.length === 1 ? "automobile" : "automobiles"},{" "}
                <em className="text-gold">chosen</em> without compromise
              </>
            }
            description="A first look at the collection. Prices shown are for demonstration only."
          />
          <Button
            href="/inventory"
            variant="outline"
            className="self-start md:self-auto"
          >
            View All Cars
          </Button>
        </Reveal>

        {/* Editorial grid: two large cards, then three smaller ones */}
        <Reveal stagger={0.12} className="mt-16 grid gap-6 lg:grid-cols-12">
          <VehicleCard
            vehicle={lead}
            sizes="(min-width: 1024px) 58vw, 100vw"
            imageClassName="aspect-[4/3] lg:aspect-auto lg:h-[30rem]"
            className={second ? "lg:col-span-7" : "lg:col-span-12"}
          />
          {second && (
            <VehicleCard
              vehicle={second}
              sizes="(min-width: 1024px) 42vw, 100vw"
              imageClassName="aspect-[4/3] lg:aspect-auto lg:h-[30rem]"
              className="lg:col-span-5"
            />
          )}
          {rest.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              imageClassName="aspect-[4/3]"
              className="lg:col-span-4"
            />
          ))}
        </Reveal>
      </Container>
    </section>
  );
}
