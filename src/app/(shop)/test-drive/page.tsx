import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Book a Test Drive" };

// Planned route. The booking form is built in a later phase.
export default function Page() {
  return (
    <ComingSoon
      eyebrow="Test drives · Coming soon"
      title="Book a Test Drive"
      description="Online test-drive booking has not been built yet. It arrives in a later phase of this project, together with customer accounts."
      action={{ label: "Explore Cars", href: "/inventory" }}
      secondaryAction={{ label: "Return Home", href: "/" }}
    />
  );
}
