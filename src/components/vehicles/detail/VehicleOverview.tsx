import { Eyebrow } from "@/components/ui/SectionHeading";
import type { Vehicle } from "@/types";

const sectionTitle =
  "text-ivory mt-5 font-serif text-3xl leading-tight font-light md:text-4xl";

// Description, the three highlight groups and the main features.
export function VehicleOverview({ vehicle }: { vehicle: Vehicle }) {
  // A listing added in the admin pages may leave any of these empty: a
  // section with nothing in it is left out rather than shown blank.
  const groups = [
    { title: "Design", items: vehicle.highlights.design },
    { title: "Performance", items: vehicle.highlights.performance },
    { title: "Interior", items: vehicle.highlights.interior },
  ].filter((group) => group.items.length > 0);

  return (
    <>
      <section aria-labelledby="overview-title">
        <Eyebrow>Overview</Eyebrow>
        <h2 id="overview-title" className={sectionTitle}>
          {vehicle.tagline || `${vehicle.brand} ${vehicle.model}`}
        </h2>
        {vehicle.description && (
          <p className="text-silver mt-6 max-w-2xl text-base leading-[1.8]">
            {vehicle.description}
          </p>
        )}
      </section>

      {groups.length > 0 && (
        <section aria-label="Highlights" className="grid gap-4 md:grid-cols-3">
          {groups.map((group, index) => (
            <div
              key={group.title}
              className="border-ivory/10 bg-card border p-6 md:p-7"
            >
              <p className="text-gold font-serif text-lg">0{index + 1}</p>
              <h3 className="text-ivory mt-3 font-serif text-2xl font-light">
                {group.title}
              </h3>
              <ul className="text-silver mt-5 flex flex-col gap-3 text-sm leading-relaxed">
                {group.items.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span
                      aria-hidden
                      className="bg-gold/70 mt-[0.7em] h-px w-3 shrink-0"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {vehicle.features.length > 0 && (
        <section aria-labelledby="features-title">
          <Eyebrow>Equipment</Eyebrow>
          <h2 id="features-title" className={sectionTitle}>
            Main features
          </h2>
          <ul className="border-ivory/10 mt-8 grid border-t sm:grid-cols-2 sm:gap-x-12">
            {vehicle.features.map((feature) => (
              <li
                key={feature}
                className="border-ivory/10 text-silver flex items-center gap-4 border-b py-4 text-sm"
              >
                <span aria-hidden className="bg-gold size-1 shrink-0" />
                {feature}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
