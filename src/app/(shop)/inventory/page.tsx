import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Inventory" };

export default function Page() {
  return (
    <ComingSoon
      title="Inventory"
      description="The full vehicle marketplace arrives in Phase 3."
    />
  );
}
