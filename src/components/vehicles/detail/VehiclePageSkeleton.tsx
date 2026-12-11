import { Container } from "@/components/ui/Container";

// Placeholder with the same layout as a vehicle page, shown while it loads.
export function VehiclePageSkeleton() {
  return (
    <Container className="pt-28 pb-24 md:pt-36">
      <div
        aria-busy="true"
        aria-label="Loading vehicle"
        className="animate-pulse"
      >
        <div className="bg-ivory/10 h-3 w-64 max-w-full" />
        <div className="bg-ivory/10 mt-12 h-3 w-24 md:mt-16" />
        <div className="bg-ivory/10 mt-4 h-14 w-3/4 max-w-xl md:h-20" />
        <div className="bg-ivory/5 mt-7 h-4 w-72 max-w-full" />

        <div className="mt-10 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div>
            <div className="bg-ivory/5 aspect-[4/3] md:aspect-[3/2]" />
            <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="bg-ivory/5 aspect-[4/3]" />
              ))}
            </div>
          </div>
          <div className="bg-card flex flex-col gap-5 p-6 md:p-7">
            <div className="bg-ivory/10 h-3 w-24" />
            <div className="bg-ivory/10 h-12 w-48" />
            <div className="bg-ivory/5 h-3 w-full" />
            <div className="bg-ivory/5 mt-4 h-24 w-full" />
            <div className="bg-ivory/10 h-12 w-full" />
            <div className="bg-ivory/5 h-12 w-full" />
            <div className="bg-ivory/5 h-12 w-full" />
          </div>
        </div>
      </div>
    </Container>
  );
}
