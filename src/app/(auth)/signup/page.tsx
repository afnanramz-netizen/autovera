import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Create Account" };

export default function Page() {
  return (
    <ComingSoon
      title="Create Account"
      description="Customer accounts arrive in Phase 4."
    />
  );
}
