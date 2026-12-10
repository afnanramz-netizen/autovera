import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Virtual Showroom" };

export default function Page() {
  return (
    <ComingSoon
      title="Virtual Showroom"
      description="The cinematic showroom arrives in Phase 9."
    />
  );
}
