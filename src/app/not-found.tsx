import { ComingSoon } from "@/components/ui/ComingSoon";

export default function NotFound() {
  return (
    <ComingSoon
      eyebrow="Error 404"
      title="Page not found"
      description="The page you are looking for has moved or never existed."
      secondaryAction={{ label: "Explore Cars", href: "/inventory" }}
    />
  );
}
