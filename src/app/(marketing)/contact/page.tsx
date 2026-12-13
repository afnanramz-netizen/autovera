import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/auth/FormSkeleton";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { SignInGate } from "@/components/forms/SignInGate";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { contactInfo } from "@/lib/constants";
import { vehicleChoices } from "@/lib/vehicles/choices";

export const metadata: Metadata = {
  title: "Contact",
  description: "Send an enquiry to AUTOVÉRA.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const choices = await vehicleChoices();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Contact" }]}
        eyebrow="Enquiries"
        title={
          <>
            Get in <em className="text-gold">touch</em>
          </>
        }
        description="Ask about a car in the collection, or anything else."
      />
      <Container className="grid gap-16 py-16 md:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
        <aside>
          <p className="border-gold/40 text-silver border px-5 py-4 text-sm leading-relaxed">
            <span className="tracking-luxe text-gold block text-[0.65rem] font-semibold uppercase">
              A demonstration site
            </span>
            <span className="mt-2 block">
              AUTOVÉRA is a portfolio project. An enquiry sent here is stored
              with your account, and that is all: no dealer reads it and nobody
              will reply. Please do not send anything private.
            </span>
          </p>

          <dl className="mt-10 space-y-6">
            {contactInfo.map((item) => (
              <div key={item.label}>
                <dt className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
                  {item.label}
                </dt>
                <dd className="text-ivory mt-2 text-sm">{item.value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted/80 mt-6 text-xs leading-relaxed">
            AUTOVÉRA is an imagined showroom, so there is nothing to visit.
            These are the contact details of Afnan Ramz, who made this portfolio
            project.
          </p>
        </aside>

        <div>
          {/* The form depends on who is signed in and on "?vehicle=", which
              only the browser knows. */}
          <Suspense fallback={<FormSkeleton fields={3} />}>
            <SignInGate what="send an enquiry">
              <EnquiryForm choices={choices} />
            </SignInGate>
          </Suspense>
        </div>
      </Container>
    </>
  );
}
