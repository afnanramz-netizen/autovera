import type { Metadata } from "next";
import {
  Bullets,
  Facts,
  LegalPage,
  type LegalSection,
  TextLink,
} from "@/components/legal/LegalPage";
import { legalUpdated, privacyEmail } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What AUTOVÉRA keeps about visitors and account holders, why, who can see it, and how to have it deleted.",
  alternates: { canonical: "/privacy" },
};

/*
  Every statement here was checked against the code and the database files
  when the page was written (12 December 2026). If the site starts to keep
  something new (an analytics tool, a new form field, a new service), change
  this page in the same piece of work and move `legalUpdated` in
  src/lib/legal.ts.
*/
const sections: LegalSection[] = [
  {
    id: "summary",
    title: "The short version",
    body: (
      <>
        <Bullets
          items={[
            "The site has no advertising, no analytics and no tracking tools. Its only cookies are the ones that keep you signed in.",
            "Without an account, your wishlist, comparison and configurator choices stay in your own browser.",
            "With an account, the site keeps your name and email address, and anything else you choose to add or send. Only you and the site's administrator can see it. The sign-in emails are sent through Gmail.",
            "Nothing is sold, and nothing is shared for advertising.",
            "You can ask for your account, and everything kept with it, to be deleted from your account's Settings page.",
            "AUTOVÉRA is a demonstration, so please do not put anything private in an enquiry.",
          ]}
        />
      </>
    ),
  },
  {
    id: "who",
    title: "Who runs this site",
    body: (
      <>
        <p>
          AUTOVÉRA is a portfolio project made by Afnan Ramz. It shows what a
          luxury car showroom website could look like. It is not a business: no
          vehicle on it is for sale, and nobody is selling anything. Accounts,
          however, are real and they keep real details, so this page says
          plainly what is kept and why.
        </p>
        <p>
          &ldquo;The administrator&rdquo; below means the person who runs the
          site, who is currently its author. &ldquo;The site&rdquo; means
          AUTOVÉRA.
        </p>
      </>
    ),
  },
  {
    id: "browsing",
    title: "If you only look around",
    body: (
      <>
        <p>
          You do not need an account to browse the cars, use the 3D views and
          the virtual showroom, try the configurator or compare cars.
        </p>
        <Facts
          items={[
            {
              term: "Cookies",
              detail:
                "None are set while you just browse. There is no cookie banner because the site uses no cookies for advertising or tracking.",
            },
            {
              term: "Tracking and analytics",
              detail:
                "None. The site has no analytics, advertising or tracking tools, and it does not build a profile of you.",
            },
            {
              term: "What stays on your device",
              detail: (
                <>
                  Your saved cars, your comparison, your configurator choices
                  and your showroom settings are kept in your browser&apos;s own
                  storage, on your device. They are not sent to the site. See{" "}
                  <TextLink href="#storage">
                    cookies and browser storage
                  </TextLink>
                  .
                </>
              ),
            },
            {
              term: "Technical details of each visit",
              detail:
                "Like every website, the hosting service receives the technical details of each request, such as your IP address, the page you asked for and your browser type. It needs them to deliver the page and to keep the service secure and running. The site does not use them to identify you.",
            },
          ]}
        />
      </>
    ),
  },
  {
    id: "account",
    title: "If you make an account",
    body: (
      <>
        <p>
          An account is optional. It lets you save cars and configurations, send
          enquiries and ask for test drives. This is everything the site keeps
          once you have one.
        </p>
        <Facts
          items={[
            {
              term: "Sign-in details",
              detail:
                "Your email address and a password. Your password is handled by the sign-in service, not by the site's own tables. The site sends you an email to confirm your address, and another if you ask to reset your password. These emails are sent from the administrator's own Gmail address, so they pass through Google's mail servers. An account cannot sign in until its address is confirmed.",
            },
            {
              term: "Your profile",
              detail:
                "Your name and email address, and, only if you add them, a telephone number and a picture. The picture is a file in a private storage area. You can change or remove each of these in your Profile.",
            },
            {
              term: "Saved cars and configurations",
              detail:
                "The cars on your wishlist, and the configurations you save (a name you choose and the colours and options you picked).",
            },
            {
              term: "Enquiries",
              detail:
                "The name, email address, optional telephone number and message you type, the car it is about if you chose one, and the enquiry's status. If the administrator replies, the reply is kept with it.",
            },
            {
              term: "Test-drive requests",
              detail:
                "The contact name and telephone number you type, the car, the date and time you prefer, and the request's status.",
            },
            {
              term: "Notifications",
              detail:
                "Short messages shown in your account when something happens to one of your requests or enquiries. The site writes them itself.",
            },
            {
              term: "Account deletion requests",
              detail:
                "If you ask for your account to be deleted, the request, and the reason if you choose to give one.",
            },
          ]}
        />
        <p>
          When you sign in, anything saved in your browser while signed out
          (wishlist and saved configurations) is added to your account. When you
          sign out, the copy in your browser is emptied.
        </p>
      </>
    ),
  },
  {
    id: "who-sees",
    title: "Who can see it",
    body: (
      <>
        <p>
          <strong className="text-ivory font-medium">You</strong> can see
          everything the site keeps about you in your account pages.
        </p>
        <p>
          <strong className="text-ivory font-medium">The administrator</strong>{" "}
          can see accounts (names, email addresses, telephone numbers and
          pictures), enquiries and test-drive requests. The administrator can
          change their status, reply to an enquiry, and add private notes to it
          that you never see. Each such action is written to an activity log
          that is written not to hold customers&apos; names, email addresses or
          messages.
        </p>
        <p>
          <strong className="text-ivory font-medium">Three services</strong> run
          the site on the administrator&apos;s behalf. Vercel hosts and delivers
          the pages. Supabase provides the database, the sign-in system and the
          file storage. Google&apos;s Gmail sends the sign-in emails (the
          confirmation and password-reset emails) from the administrator&apos;s
          own address, so Google&apos;s mail servers handle those messages and
          the email address they are sent to. These services handle your details
          only to run the site. Their servers may be in other countries than
          yours.
        </p>
        <p>
          Nobody else is given your details. They are not sold, and they are not
          shared for advertising or marketing.
        </p>
        <p>
          <strong className="text-ivory font-medium">Other websites.</strong>{" "}
          The photographs come from Unsplash, but the site&apos;s own server
          fetches them and shows them from the site&apos;s own address, so
          Unsplash does not see your visit. A few links lead away from this
          site, for example to the 3D models&apos; pages on Sketchfab and to
          licence texts. Once you follow one, that website&apos;s own policy
          applies.
        </p>
      </>
    ),
  },
  {
    id: "storage",
    title: "Cookies and browser storage",
    body: (
      <>
        <Facts
          items={[
            {
              term: "Sign-in cookies",
              detail:
                "Set when you sign in or sign up. They keep you signed in, and nothing else uses them. The sign-in service may also use one briefly while you confirm your email address or reset a password. Signing out removes them.",
            },
            {
              term: "Saved in your browser",
              detail:
                "Four items in your browser's local storage: autovera-wishlist, autovera-compare, autovera-configurator and autovera-showroom. They hold the cars you saved or compared, your configurator choices and your showroom settings. Administrator pages also remember whether the side menu is folded. You can clear all of this in your browser's settings at any time; the cost is that the site forgets your choices.",
            },
          ]}
        />
      </>
    ),
  },
  {
    id: "keeping",
    title: "How long it is kept",
    body: (
      <>
        <p>
          For as long as your account exists. The site has no automatic clean-up
          yet. What is saved in your browser stays until you clear it.
        </p>
        <p>
          To have your account deleted, open{" "}
          <TextLink href="/account/settings#delete">Settings</TextLink> in your
          account and choose &ldquo;Delete your account&rdquo;. That sends a
          request; nothing is deleted at once. The administrator carries the
          request out by hand, and everything kept with the account (your
          profile, saved cars and configurations, enquiries, test-drive
          requests, notifications and the request itself) goes at the same
          moment. Until then you can withdraw the request.
        </p>
        <p>
          Your profile picture is a file kept apart from the database. If you
          want it gone for certain, remove it in your Profile before you ask for
          deletion.
        </p>
        <p>
          Entries in the administrator&apos;s activity log stay, but they hold
          no personal details of yours. If the hosting or database service keeps
          backups, an older copy of your details could remain in a backup until
          it expires.
        </p>
      </>
    ),
  },
  {
    id: "choices",
    title: "Your choices",
    body: (
      <>
        <Bullets
          items={[
            "Browse without an account: nothing about you is kept by the site.",
            "Change your name, telephone number or picture in your Profile at any time.",
            "Sign out of this device, of your other devices, or of everywhere, from Settings.",
            "Ask for your account to be deleted, or withdraw that request, from Settings.",
            "Clear what is stored in your browser through your browser's own settings.",
            <>
              Email{" "}
              <TextLink href={`mailto:${privacyEmail}`}>
                {privacyEmail}
              </TextLink>{" "}
              with a question about your details, to correct them or to ask for
              a copy.
            </>,
          ]}
        />
        <p>
          There is no &ldquo;download my data&rdquo; button yet. Everything the
          site keeps about you is listed on this page, and nearly all of it is
          shown in your account pages. To ask for a copy, email the address
          below.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Keeping it safe",
    body: (
      <>
        <p>
          The site is served over an encrypted (HTTPS) connection. The database
          has its own rules that stop one customer from reading another
          customer&apos;s details, and only the administrator can see
          everyone&apos;s. An email address has to be confirmed before an
          account can sign in.
        </p>
        <p>
          No system is perfectly safe, and this is a small demonstration site
          run by one person. Please do not reuse a password from another
          service, and do not put anything private in an enquiry or a test-drive
          request: nobody here is a real dealer.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes and questions",
    body: (
      <>
        <p>
          If the site starts to keep something new, this page will change and
          the date at the top will move.
        </p>
        <p>
          For a question about your details, to correct them, or to ask for a
          copy of them, email{" "}
          <TextLink href={`mailto:${privacyEmail}`}>{privacyEmail}</TextLink>.
          This is a demonstration site run by one person, so please allow time
          for a reply. If you email, your address and your message are kept in
          the administrator&apos;s mailbox until they are deleted.
        </p>
        <p>
          You can also send an enquiry from the{" "}
          <TextLink href="/contact">Contact page</TextLink>. The administrator
          can see it, but a reply there is not promised. The choices above, in
          your account, are the most direct way to act on your own details.
          Please also read the{" "}
          <TextLink href="/terms">Terms and Conditions</TextLink>.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      label="Privacy Policy"
      eyebrow="Legal"
      title={
        <>
          Privacy <em className="text-gold">Policy</em>
        </>
      }
      description="What the site keeps about you, why, who can see it, and how to have it deleted."
      updated={legalUpdated}
      sections={sections}
    />
  );
}
