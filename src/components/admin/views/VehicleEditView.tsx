import Link from "next/link";
import { Box, Heart, MessageSquare, CalendarClock } from "lucide-react";
import { PhotoManager } from "@/components/admin/PhotoManager";
import { VehicleForm } from "@/components/admin/VehicleForm";
import { VehicleRowActions } from "@/components/admin/VehicleRowActions";
import {
  AdminHeader,
  AvailabilityPill,
  BackLink,
  Card,
} from "@/components/admin/ui";
import { formatDate, formatNumber } from "@/lib/admin/format";
import { emptyVehicleForm, vehicleToForm } from "@/lib/admin/vehicle-form";
import type { AdminVehicleDetail, BrandOption } from "@/lib/admin/types";

/* A new listing, and the page of an existing one. */

export function VehicleNewView({
  brands,
  preview = false,
}: {
  brands: BrandOption[];
  preview?: boolean;
}) {
  const list = preview ? "/dev/admin/vehicles" : "/admin/vehicles";
  return (
    <>
      <BackLink href={list}>All vehicles</BackLink>
      <AdminHeader
        eyebrow="Inventory"
        title="Add a vehicle"
        description="Fill in the facts, check the preview, then add the photographs once the listing is saved."
      />
      <VehicleForm
        mode="create"
        brands={brands}
        initial={emptyVehicleForm()}
        cover={null}
        listPath={list}
      />
    </>
  );
}

export function VehicleEditView({
  vehicle,
  brands,
  preview = false,
}: {
  vehicle: AdminVehicleDetail;
  brands: BrandOption[];
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";
  const list = `${base}/vehicles`;
  const name = `${vehicle.brand} ${vehicle.name}`;
  const usage = [
    {
      label: "Enquiries",
      n: vehicle.usage.enquiries,
      icon: MessageSquare,
      href: `${base}/enquiries?vehicle=${vehicle.id}`,
    },
    {
      label: "Test-drive requests",
      n: vehicle.usage.bookings,
      icon: CalendarClock,
      href: `${base}/bookings?vehicle=${vehicle.id}`,
    },
    {
      label: "Saved in wishlists",
      n: vehicle.usage.wishlists,
      icon: Heart,
      href: null,
    },
  ];

  return (
    <>
      <BackLink href={list}>All vehicles</BackLink>
      <AdminHeader eyebrow="Edit listing" title={name}>
        <AvailabilityPill status={vehicle.availability} />
        <VehicleRowActions
          vehicle={{
            id: vehicle.id,
            name,
            featured: vehicle.featured,
            availability: vehicle.availability,
            builtIn: vehicle.builtIn,
          }}
          afterDelete={list}
        />
      </AdminHeader>

      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {usage.map(({ label, n, icon: Icon, href }) => {
          const body = (
            <div className="border-ivory/10 hover:border-gold/40 flex h-full items-center gap-4 border bg-white/[0.025] p-4 transition-colors">
              <span className="text-gold/80 border-ivory/10 flex size-10 shrink-0 items-center justify-center rounded-full border">
                <Icon className="size-4" strokeWidth={1.5} />
              </span>
              <span>
                <span className="text-ivory block font-serif text-3xl leading-none tabular-nums">
                  {formatNumber(n)}
                </span>
                <span className="text-muted mt-1.5 block text-xs">{label}</span>
              </span>
            </div>
          );
          return href && n > 0 ? (
            <Link key={label} href={href}>
              {body}
            </Link>
          ) : (
            <div key={label}>{body}</div>
          );
        })}
      </div>

      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <p className="text-muted border-ivory/10 border px-4 py-3 text-xs leading-relaxed">
          <strong className="text-silver font-semibold">
            {vehicle.builtIn
              ? "Built-in listing."
              : "Added in the Command Center."}
          </strong>{" "}
          {vehicle.builtIn
            ? "It is one of the site's built-in listings. Its 3D model, wishlists and the code refer to it, so it cannot be deleted here; mark it as sold instead."
            : "It exists only in the database. The public pages show it as soon as it has a photograph, without a 3D model."}{" "}
          Created {formatDate(vehicle.createdAt)}, last changed{" "}
          {formatDate(vehicle.updatedAt)}.
        </p>
        <p className="text-muted border-ivory/10 flex items-start gap-3 border px-4 py-3 text-xs leading-relaxed">
          <Box
            className="text-gold/80 mt-0.5 size-3.5 shrink-0"
            strokeWidth={1.5}
          />
          <span>
            {vehicle.model3d ? (
              <>
                <strong className="text-silver font-semibold">
                  3D model: {vehicle.model3d.label}
                </strong>{" "}
                ({vehicle.model3d.status}
                {vehicle.model3d.credit
                  ? `; credit ${vehicle.model3d.credit}`
                  : ""}
                ). It is linked to this listing and is never changed or deleted
                from the Command Center.
              </>
            ) : (
              <>
                <strong className="text-silver font-semibold">
                  No 3D model.
                </strong>{" "}
                Models are attached to a listing by hand, never from this form,
                and are never changed here.
              </>
            )}
          </span>
        </p>
      </div>

      <VehicleForm
        key={vehicle.updatedAt}
        mode="edit"
        brands={brands}
        initial={vehicleToForm(vehicle)}
        vehicleId={vehicle.id}
        cover={
          vehicle.images[0]
            ? { src: vehicle.images[0].src, alt: vehicle.images[0].alt }
            : null
        }
        listPath={list}
      />

      <div className="mt-8">
        <Card title="Photographs" id="photographs">
          <PhotoManager
            vehicleId={vehicle.id}
            vehicleName={name}
            images={vehicle.images}
          />
        </Card>
      </div>
    </>
  );
}
