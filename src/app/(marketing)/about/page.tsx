import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return <ComingSoon title="About" description="Our story is being written." />;
}
