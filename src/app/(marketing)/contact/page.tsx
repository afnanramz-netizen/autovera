import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Contact" };

export default function Page() {
  return (
    <ComingSoon
      title="Contact"
      description="Customer enquiries arrive in Phase 5."
    />
  );
}
