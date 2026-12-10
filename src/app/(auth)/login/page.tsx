import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Sign In" };

export default function Page() {
  return (
    <ComingSoon
      title="Sign In"
      description="Customer accounts arrive in Phase 4."
    />
  );
}
