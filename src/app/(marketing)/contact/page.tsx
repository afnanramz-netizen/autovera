import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Contact" };

// Planned route. The enquiry form is built in a later phase.
export default function Page() {
  return (
    <ComingSoon
      eyebrow="Enquiries · Coming soon"
      title="Contact"
      description="The enquiry form has not been built yet. It arrives in a later phase of this project, so no message can be sent from here today."
      action={{ label: "Explore Cars", href: "/inventory" }}
      secondaryAction={{ label: "Return Home", href: "/" }}
    />
  );
}
