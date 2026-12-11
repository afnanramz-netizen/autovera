import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Page() {
  return (
    <ComingSoon
      title="Privacy Policy"
      description="The privacy policy will be published before launch."
    />
  );
}
