import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Configurator" };

export default function Page() {
  return (
    <ComingSoon
      title="Configurator"
      description="The 3D configurator arrives in Phase 8."
    />
  );
}
