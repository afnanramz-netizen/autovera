import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";

/** A form's main button. While the form is being sent it says so and waits. */
export function SubmitButton({
  pending,
  pendingLabel = "One moment",
  className,
  children,
}: {
  pending: boolean;
  pendingLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Button
      type="submit"
      size="lg"
      disabled={pending}
      aria-busy={pending || undefined}
      className={className}
    >
      {pending ? pendingLabel : children}
    </Button>
  );
}
