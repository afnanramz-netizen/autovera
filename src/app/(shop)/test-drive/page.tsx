import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/auth/FormSkeleton";
import { SignInGate } from "@/components/forms/SignInGate";
import { TestDriveForm } from "@/components/forms/TestDriveForm";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { vehicleChoices } from "@/lib/vehicles/choices";

export const metadata: Metadata = {
  title: "Book a Test Drive",
  description: "Ask for a test drive of a car in the AUTOVÉRA collection.",
  alternates: { canonical: "/test-drive" },
};

export default async function TestDrivePage() {
  // A car that has been sold cannot be asked for a test drive.
  const choices = await vehicleChoices(["Sold"]);
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Test Drive" }]}
        eyebrow="Test drives"
        title={
          <>
            Book a <em className="text-gold">test drive</em>
          </>
        }
        description="Choose a car, a day and a time that suit you."
      />
      <Container className="grid gap-16 py-16 md:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
        <aside>
          <p className="border-gold/40 text-silver border px-5 py-4 text-sm leading-relaxed">
            <span className="tracking-luxe text-gold block text-[0.65rem] font-semibold uppercase">
              A demonstration site
            </span>
            <span className="mt-2 block">
              AUTOVÉRA is a portfolio project. A request made here is stored
              with your account, and that is all: no test drive is arranged, no
              car is held, and nobody will contact you.
            </span>
          </p>
          <ul className="text-muted mt-10 space-y-4 text-sm leading-relaxed">
            <li>One open request per car and day.</li>
            <li>Up to five open requests per account.</li>
            <li>Dates from two days ahead, within the next year.</li>
          </ul>
        </aside>

        <div>
          <Suspense fallback={<FormSkeleton fields={3} />}>
            <SignInGate what="request a test drive">
              <TestDriveForm choices={choices} />
            </SignInGate>
          </Suspense>
        </div>
      </Container>
    </>
  );
}
