import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Terms and Conditions" };

export default function Page() {
  return (
    <ComingSoon
      title="Terms and Conditions"
      description="The terms and conditions will be published before launch."
    />
  );
}
