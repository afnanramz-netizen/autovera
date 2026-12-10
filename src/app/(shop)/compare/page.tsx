import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Compare" };

export default function Page() {
  return (
    <ComingSoon
      title="Compare"
      description="Vehicle comparison arrives in Phase 5."
    />
  );
}
