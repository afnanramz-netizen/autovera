import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Configurator" };

// Planned route. The 3D configurator is built in a later phase.
export default function Page() {
  return (
    <ComingSoon
      eyebrow="Configurator · Coming soon"
      title="Configurator"
      description="Choosing paint, wheels and interior in 3D is not available yet. It arrives in a later phase of this project."
      action={{ label: "Explore Cars", href: "/inventory" }}
      secondaryAction={{ label: "Return Home", href: "/" }}
    />
  );
}
