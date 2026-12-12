import type { Metadata } from "next";
import {
  Bullets,
  LegalPage,
  type LegalSection,
  TextLink,
} from "@/components/legal/LegalPage";
import { vehicleModels } from "@/lib/data/vehicle-models";

export const metadata: Metadata = {
  title: "About",
  description:
    "AUTOVÉRA is an imagined luxury car showroom, made as a portfolio project: what you can do here, what is real, what is made up, and who to credit.",
  alternates: { canonical: "/about" },
};

const models = Object.entries(vehicleModels);

// Every 3D model's credit, read from the same data the 3D pages use, so this
// list and the credit shown beside each model can never disagree.
function ModelCredits() {
  return (
    <ul className="space-y-6">
      {models.map(([slug, model]) => {
        const { credit } = model;
        return (
          <li key={slug} className="border-ivory/10 border-l-2 pl-5">
            <p className="text-ivory">
              &ldquo;{credit.title}&rdquo; by{" "}
              <TextLink href={credit.authorUrl}>{credit.author}</TextLink>
            </p>
            <p className="mt-1">
              Licence:{" "}
              <TextLink href={credit.licenseUrl}>{credit.license}</TextLink>.{" "}
              <TextLink href={credit.sourceUrl}>Original on Sketchfab</TextLink>
              .
            </p>
            <p className="mt-1">
              <span className="text-silver">Changes made:</span>{" "}
              {credit.changes}
            </p>
            {credit.shareAlike && (
              <p className="mt-1">
                This licence is share-alike, so the changed version is offered
                under {credit.license} too. It can be downloaded from the
                model&apos;s 3D page.
              </p>
            )}
            <p className="mt-1">
              <TextLink href={`/inventory/${slug}/explore`}>
                See it in 3D
              </TextLink>
              {" · "}
              <TextLink href={credit.creditsPath}>Full credit file</TextLink>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

const sections: LegalSection[] = [
  {
    id: "what-it-is",
    title: "What AUTOVÉRA is",
    body: (
      <>
        <p>
          AUTOVÉRA is an imagined luxury car marketplace, made by Afnan Ramz as
          a portfolio project. It asks a simple question: what should a high-end
          showroom feel like on a screen?
        </p>
        <p>Here you can:</p>
        <Bullets
          items={[
            "browse and search a collection of demonstration listings;",
            "look at a car from every side in 3D;",
            "recolour a car and change its wheels in the configurator, wherever its 3D model allows it;",
            "walk through a virtual showroom;",
            "save cars to a wishlist and compare them side by side;",
            "make an account, send an enquiry and ask for a test drive.",
          ]}
        />
        <p>
          Behind the scenes there is an administrator&apos;s command center
          where the listings, enquiries and requests are managed. It is not open
          to visitors.
        </p>
      </>
    ),
  },
  {
    id: "real-and-made-up",
    title: "What is real, and what is made up",
    body: (
      <>
        <p>
          <strong className="text-ivory font-medium">Real</strong>
        </p>
        <Bullets
          items={[
            "The website itself, and the way it is built.",
            "Accounts, wishlists, enquiries and test-drive requests: what you save or send is really stored. The Privacy Policy says exactly what and where.",
            "The 3D models, which are real files made by real artists and credited below.",
            "The photographs.",
          ]}
        />
        <p>
          <strong className="text-ivory font-medium">
            Made up for the demonstration
          </strong>
        </p>
        <Bullets
          items={[
            "Every listing, price, specification and availability. No car here is for sale.",
            "The showroom address, telephone number and email.",
            "The dealer. Nobody reads enquiries or arranges test drives.",
            "The paint colours in the configurator, which are not manufacturer paint codes.",
          ]}
        />
        <p>
          These limits are also stated where they matter, on the pages
          themselves. Please read the{" "}
          <TextLink href="/privacy">Privacy Policy</TextLink> and the{" "}
          <TextLink href="/terms">Terms and Conditions</TextLink> before making
          an account.
        </p>
      </>
    ),
  },
  {
    id: "the-3d-cars",
    title: "The 3D cars",
    body: (
      <>
        <p>
          {models.length} of the listings have a 3D model you can turn around
          and recolour. The others show photographs only.
        </p>
        <p>
          A model is not always the exact car in the listing. When it is a close
          relative, such as a different version of the same model line, the page
          says so in plain words rather than passing one car off as another.
        </p>
      </>
    ),
  },
  {
    id: "built-with",
    title: "How it is built",
    body: (
      <>
        <p>
          Next.js and React with TypeScript, styled with Tailwind CSS. The 3D is
          drawn in your browser with three.js. Accounts, the database and file
          storage run on Supabase, and the site is hosted on Vercel. The type is
          set in Cormorant Garamond and Manrope.
        </p>
        <p>
          The aim was to make something that looks and works like a real
          product, and to say honestly where it is not one.
        </p>
      </>
    ),
  },
  {
    id: "credits",
    title: "Credits",
    body: (
      <>
        <p>
          Photography is from Unsplash. The 3D models were made by the people
          below and shared under Creative Commons licences. Thank you to each of
          them.
        </p>
        <ModelCredits />
        <p>
          Brand and model names such as Porsche, Ferrari and Lamborghini belong
          to their owners. AUTOVÉRA is not connected with, approved by or
          sponsored by any car maker.
        </p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Get in touch",
    body: (
      <p>
        Send an enquiry from the{" "}
        <TextLink href="/contact">Contact page</TextLink>. The administrator can
        see it, but because this is a demonstration site a reply is not
        promised.
      </p>
    ),
  },
];

export default function AboutPage() {
  return (
    <LegalPage
      label="About"
      eyebrow="The project"
      title={
        <>
          About <em className="text-gold">AUTOVÉRA</em>
        </>
      }
      description="An imagined luxury car showroom, made as a portfolio project."
      sections={sections}
    />
  );
}
