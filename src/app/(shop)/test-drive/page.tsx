import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Book a Test Drive" };

export default function Page() {
  return (
    <ComingSoon
      title="Book a Test Drive"
      description="Test-drive booking arrives in Phase 5."
    />
  );
}
