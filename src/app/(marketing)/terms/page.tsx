import type { Metadata } from "next";
import {
  Bullets,
  LegalPage,
  type LegalSection,
  TextLink,
} from "@/components/legal/LegalPage";
import { legalUpdated } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "The terms for using AUTOVÉRA, a demonstration luxury car showroom: nothing here is for sale, and what to expect from accounts, requests and the 3D models.",
  alternates: { canonical: "/terms" },
};

/*
  Written to match what the site really does (12 December 2026). If a feature
  is added that changes what a visitor can do, or the site stops being a
  demonstration, change this page in the same piece of work and move
  `legalUpdated` in src/lib/legal.ts.
*/
const sections: LegalSection[] = [
  {
    id: "what-this-is",
    title: "What this site is",
    body: (
      <>
        <p>
          AUTOVÉRA is a portfolio project made by Afnan Ramz. It is a
          demonstration of a luxury car showroom website, and it is not a
          dealer, a broker or a shop. By using it you agree to these terms.
        </p>
        <Bullets
          items={[
            "No vehicle on the site is for sale, and nothing can be bought here.",
            "Every price is illustrative. A price is not an offer of sale.",
            "Specifications, years, availability and statuses such as “Reserved” or “Sold” are demonstration content and may be wrong or made up.",
            "There is no real showroom or dealership. The address, telephone number and email on the site are the contact details of Afnan Ramz, who made this project, so that anyone can get in touch about it.",
            "An enquiry or a test-drive request is stored with your account, and that is all. No dealer reads it and nobody is obliged to reply.",
          ]}
        />
      </>
    ),
  },
  {
    id: "using",
    title: "Using the site",
    body: (
      <>
        <p>You are welcome to look around. Please do not:</p>
        <Bullets
          items={[
            "attack, overload or try to break into the site, its database, other people's accounts or anyone's details;",
            "use the site to send spam, or content that is unlawful, abusive or harmful;",
            "send anything private or sensitive in an enquiry or a request, because nobody here is a real dealer;",
            "upload a picture of yourself or anyone else that you do not have the right to share.",
          ]}
        />
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <>
        <p>
          An account is optional. If you make one, please give details that are
          true, keep your password to yourself and use a password you do not use
          anywhere else. You are responsible for what is done through your
          account.
        </p>
        <p>
          You can stop using the site at any time, and you can ask for your
          account to be deleted from its Settings page. How that works, and what
          the site keeps, is described in the{" "}
          <TextLink href="/privacy">Privacy Policy</TextLink>.
        </p>
        <p>
          The administrator may suspend or delete an account that breaks these
          terms. Because this is a demonstration, the administrator may also
          reset or remove the site&apos;s data, or take the whole site down, at
          any time.
        </p>
      </>
    ),
  },
  {
    id: "requests",
    title: "Enquiries and test-drive requests",
    body: (
      <p>
        An enquiry or a test-drive request is a message stored with your
        account. It does not create a sale, a reservation, an appointment or any
        other agreement, and it does not oblige you or anyone else to do
        anything. A request shown as &ldquo;pending&rdquo; or
        &ldquo;confirmed&rdquo; is only a status in the demonstration: no car is
        held and no test drive will take place.
      </p>
    ),
  },
  {
    id: "content",
    title: "Prices, specifications and pictures",
    body: (
      <>
        <Bullets
          items={[
            "Prices are illustrative and shown in US dollars for demonstration only.",
            "Specifications are indicative and may not match the real car.",
            "Photographs may show a different trim, colour or model year than the listing, and a few galleries mix photographs of more than one car of the same model.",
            "A 3D model is not always the exact car in the listing. Where it is a similar model, the page says so.",
            "The colours and finishes in the configurator are the site's own demonstration colours. They are not manufacturer paint codes.",
          ]}
        />
        <p>
          Please do not rely on anything here when deciding whether to buy a
          car.
        </p>
      </>
    ),
  },
  {
    id: "ownership",
    title: "Ownership and credits",
    body: (
      <>
        <p>
          The site&apos;s own design, text and code were made by Afnan Ramz and
          belong to their author unless the site says otherwise.
        </p>
        <p>
          Some things on the site belong to other people. Photographs come from
          Unsplash and are used under its licence. The 3D models were made by
          other people and are shared under Creative Commons licences; their
          authors, licences and the changes made to them are credited wherever a
          model is shown, and together on the{" "}
          <TextLink href="/about#credits">About page</TextLink>.
        </p>
        <p>
          Brand and model names such as Porsche, Ferrari and Lamborghini belong
          to their owners. AUTOVÉRA is not connected with, approved by or
          sponsored by any car maker, and uses these names only to describe the
          cars it shows.
        </p>
      </>
    ),
  },
  {
    id: "no-guarantee",
    title: "No guarantees",
    body: (
      <>
        <p>
          The site is offered as it is. It may change, stop working, be reset or
          disappear at any time, and what you have saved on it may be lost.
        </p>
        <p>
          To the extent the law allows, the site&apos;s author is not
          responsible for any loss that comes from using it or from relying on
          what it shows. Nothing in these terms takes away a right that the law
          does not allow to be taken away.
        </p>
      </>
    ),
  },
  {
    id: "other-sites",
    title: "Links to other sites",
    body: (
      <p>
        A few links lead to other websites, such as the pages of the 3D models
        on Sketchfab and the licence texts. They are not part of AUTOVÉRA, and
        their owners, not this site, are responsible for them.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes and questions",
    body: (
      <>
        <p>
          These terms may change. When they do, the date at the top of this page
          moves, and using the site after that means you accept the new terms.
        </p>
        <p>
          For a question, send an enquiry from the{" "}
          <TextLink href="/contact">Contact page</TextLink>. The administrator
          can see it, but a reply is not promised.
        </p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      label="Terms and Conditions"
      eyebrow="Legal"
      title={
        <>
          Terms and <em className="text-gold">Conditions</em>
        </>
      }
      description="AUTOVÉRA is a demonstration: what that means for prices, accounts and requests."
      updated={legalUpdated}
      sections={sections}
    />
  );
}
