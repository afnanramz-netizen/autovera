"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, RotateCcw, Star, Tag, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useAdminAction } from "@/components/admin/useAdminAction";
import {
  deleteVehicle,
  setVehicleAvailability,
  setVehicleFeatured,
} from "@/lib/actions/admin";
import type { AvailabilityStatus } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

const icon =
  "text-silver hover:border-gold hover:text-gold border-ivory/15 flex size-9 items-center justify-center border transition-colors duration-300 disabled:pointer-events-none disabled:opacity-40";

/*
  The quick actions beside a listing: edit, feature, mark as sold, delete.

  Each one calls a server action that checks the administrator again. The
  two that cannot be taken back ask first.
*/
export function VehicleRowActions({
  vehicle,
  editHref,
  /** After deleting from the listing's own page, go back to the list. */
  afterDelete,
  className,
}: {
  vehicle: {
    id: string;
    name: string;
    featured: boolean;
    availability: AvailabilityStatus;
    builtIn: boolean;
  };
  editHref?: string;
  afterDelete?: string;
  className?: string;
}) {
  const router = useRouter();
  const { busy, run } = useAdminAction();
  const [confirm, setConfirm] = useState<"sold" | "delete" | null>(null);
  const sold = vehicle.availability === "Sold";

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      {editHref && (
        <Link
          href={editHref}
          aria-label={`Edit ${vehicle.name}`}
          title="Edit"
          className={icon}
        >
          <Pencil className="size-4" strokeWidth={1.5} />
        </Link>
      )}
      <button
        type="button"
        disabled={busy !== null}
        aria-pressed={vehicle.featured}
        aria-label={
          vehicle.featured
            ? `Remove ${vehicle.name} from featured`
            : `Feature ${vehicle.name}`
        }
        title={
          vehicle.featured
            ? "Featured: click to remove"
            : "Feature this listing"
        }
        onClick={() =>
          run("feature", () =>
            setVehicleFeatured({ id: vehicle.id, featured: !vehicle.featured }),
          )
        }
        className={cn(icon, vehicle.featured && "border-gold/60 text-gold")}
      >
        <Star
          className="size-4"
          strokeWidth={1.5}
          fill={vehicle.featured ? "currentColor" : "none"}
        />
      </button>
      {sold ? (
        <button
          type="button"
          disabled={busy !== null}
          aria-label={`Make ${vehicle.name} available again`}
          title="Make available again"
          onClick={() =>
            run("available", () =>
              setVehicleAvailability({
                id: vehicle.id,
                availability: "Available",
              }),
            )
          }
          className={icon}
        >
          <RotateCcw className="size-4" strokeWidth={1.5} />
        </button>
      ) : (
        <button
          type="button"
          disabled={busy !== null}
          aria-label={`Mark ${vehicle.name} as sold`}
          title="Mark as sold"
          onClick={() => setConfirm("sold")}
          className={icon}
        >
          <Tag className="size-4" strokeWidth={1.5} />
        </button>
      )}
      <button
        type="button"
        disabled={busy !== null || vehicle.builtIn}
        aria-label={
          vehicle.builtIn
            ? `${vehicle.name} is part of the built-in catalogue and cannot be deleted`
            : `Delete ${vehicle.name}`
        }
        title={
          vehicle.builtIn
            ? "Built-in listing: it cannot be deleted. Mark it as sold instead."
            : "Delete this listing"
        }
        onClick={() => setConfirm("delete")}
        className={cn(
          icon,
          !vehicle.builtIn && "hover:border-red-300 hover:text-red-200",
        )}
      >
        <Trash2 className="size-4" strokeWidth={1.5} />
      </button>

      <ConfirmDialog
        open={confirm === "sold"}
        onClose={() => setConfirm(null)}
        title={`Mark ${vehicle.name} as sold?`}
        confirmLabel="Mark as sold"
        busy={busy === "sold"}
        onConfirm={async () => {
          const result = await run("sold", () =>
            setVehicleAvailability({ id: vehicle.id, availability: "Sold" }),
          );
          if (result.ok) setConfirm(null);
        }}
      >
        <p>
          The listing will show as <strong className="text-ivory">Sold</strong>{" "}
          in the Command Center and be written to the activity log. You can make
          it available again at any time.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        title={`Delete ${vehicle.name}?`}
        confirmLabel="Delete listing"
        danger
        busy={busy === "delete"}
        onConfirm={async () => {
          const result = await run(
            "delete",
            () => deleteVehicle({ id: vehicle.id }),
            { refresh: !afterDelete },
          );
          if (result.ok) {
            setConfirm(null);
            if (afterDelete) router.replace(afterDelete);
          }
        }}
      >
        <p>
          The listing and every photograph uploaded for it will be removed.
          Customers who saved it lose it from their wishlists, and enquiries
          about it are kept without a car.
        </p>
        <p>The deletion is recorded in the activity log.</p>
      </ConfirmDialog>
    </div>
  );
}
