"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

// Shown instead of a page if something unexpected breaks while rendering it.
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="flex min-h-[80vh] items-center pt-20">
      <Container className="text-center">
        <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
          Something went wrong
        </p>
        <h1 className="text-ivory mt-5 font-serif text-5xl font-light md:text-7xl">
          An unexpected stop
        </h1>
        <p className="text-silver/70 mx-auto mt-6 max-w-md text-sm leading-relaxed">
          This page could not be displayed. You can try again, or return to the
          collection.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button onClick={() => retry()}>Try Again</Button>
          <Button href="/inventory" variant="outline">
            Explore Cars
          </Button>
        </div>
      </Container>
    </section>
  );
}
