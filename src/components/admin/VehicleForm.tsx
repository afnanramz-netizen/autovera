"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, Plus } from "lucide-react";
import { ListingPreview } from "@/components/admin/ListingPreview";
import { Card } from "@/components/admin/ui";
import {
  FormStatus,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { Button } from "@/components/ui/Button";
import { Overlay } from "@/components/ui/Overlay";
import { createBrand, createVehicle, updateVehicle } from "@/lib/actions/admin";
import { suggestSlug } from "@/lib/admin/vehicle-form";
import { AVAILABILITY_LABEL } from "@/lib/admin/labels";
import type { BrandOption } from "@/lib/admin/types";
import {
  AVAILABILITIES,
  BODY_TYPES,
  CATEGORIES,
  FUEL_TYPES,
  TRANSMISSIONS,
  vehicleFormSchema,
  type VehicleFormValues,
} from "@/lib/validation/admin";
import { useAccount } from "@/stores/account";

/*
  The form for a new listing and for changing one.

  What is typed is checked here for a quick answer and again on the server
  (src/lib/actions/admin.ts), which is the check that counts. Nothing about
  the 3D model is on this form: a model is attached by hand, never from here.
*/

function Check({
  id,
  label,
  hint,
  ...props
}: {
  id: string;
  label: string;
  hint?: string;
} & React.ComponentProps<"input">) {
  return (
    <label
      htmlFor={id}
      className="border-ivory/15 hover:border-ivory/30 flex cursor-pointer items-start gap-3.5 border p-4 transition-colors"
    >
      <input
        id={id}
        type="checkbox"
        {...props}
        className="accent-gold mt-0.5 size-4 shrink-0"
      />
      <span>
        <span className="text-ivory block text-sm">{label}</span>
        {hint && (
          <span className="text-muted mt-1 block text-xs leading-relaxed">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}

export function VehicleForm({
  mode,
  brands: initialBrands,
  initial,
  vehicleId,
  cover,
  listPath,
}: {
  mode: "create" | "edit";
  brands: BrandOption[];
  initial: VehicleFormValues;
  vehicleId?: string;
  cover: { src: string; alt: string } | null;
  /** Where the listings list lives (the development preview has its own). */
  listPath: string;
}) {
  const router = useRouter();
  const [brands, setBrands] = useState(initialBrands);
  const [status, setStatus] = useState<{
    tone: "error" | "success";
    text: string;
  } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [brandName, setBrandName] = useState("");
  const [brandBusy, setBrandBusy] = useState(false);
  const [brandError, setBrandError] = useState<string | undefined>();
  // True once the web address has been typed over, so it stops following the name.
  const [slugTouched, setSlugTouched] = useState(mode === "edit");

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    control,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: initial,
  });
  const values = useWatch({ control }) as VehicleFormValues;
  const brand = brands.find((item) => item.id === values.brandId)?.name ?? "";

  // A new listing's web address follows its brand and name until it is typed over.
  function followSlug(next: { brandId?: string; name?: string }) {
    if (mode !== "create" || slugTouched) return;
    const brandId = next.brandId ?? getValues("brandId");
    const name = next.name ?? getValues("name");
    const chosen = brands.find((item) => item.id === brandId)?.name ?? "";
    setValue("slug", suggestSlug(chosen, name), { shouldValidate: false });
  }

  async function addBrand() {
    setBrandError(undefined);
    setBrandBusy(true);
    const result = await send(() => createBrand({ name: brandName }));
    setBrandBusy(false);
    if (!result.ok) {
      setBrandError(result.fields?.name ?? result.message);
      return;
    }
    setBrands((list) =>
      [...list, result.data].sort((a, b) => a.name.localeCompare(b.name)),
    );
    setValue("brandId", result.data.id, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setBrandName("");
    setAdding(false);
    useAccount.getState().say(result.message ?? "Brand added.", "info");
  }

  async function onSubmit(next: VehicleFormValues) {
    setStatus(null);
    if (mode === "create") {
      const result = await send(() => createVehicle(next));
      if (!result.ok) {
        showFieldErrors(result.fields, setError);
        setStatus({ tone: "error", text: result.message });
        return;
      }
      useAccount
        .getState()
        .say("The listing was added. You can add its photographs now.", "info");
      router.push(`${listPath}/${result.data.id}`);
      router.refresh();
      return;
    }
    const result = await send(() => updateVehicle({ ...next, id: vehicleId }));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setStatus({ tone: "error", text: result.message });
      return;
    }
    reset(next);
    setStatus({
      tone: "success",
      text: result.message ?? "The listing was saved.",
    });
    router.refresh();
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]"
    >
      <div className="space-y-6">
        <Card title="The car">
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            <div>
              <SelectField
                id="vehicle-brand"
                label="Brand"
                error={errors.brandId?.message}
                {...register("brandId", {
                  onChange: (event) =>
                    followSlug({ brandId: event.target.value }),
                })}
              >
                <option value="">Choose a brand</option>
                {brands.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </SelectField>
              {adding ? (
                <div className="border-gold/30 -mt-2 mb-4 space-y-3 border p-4">
                  <TextField
                    id="new-brand"
                    label="New brand"
                    value={brandName}
                    onChange={(event) => setBrandName(event.target.value)}
                    error={brandError}
                    placeholder="e.g. Maserati"
                    maxLength={80}
                  />
                  <div className="flex gap-3">
                    <Button
                      type="button"
                      size="md"
                      disabled={brandBusy || brandName.trim() === ""}
                      onClick={addBrand}
                    >
                      {brandBusy ? "Adding" : "Add brand"}
                    </Button>
                    <Button
                      type="button"
                      size="md"
                      variant="ghost"
                      onClick={() => {
                        setAdding(false);
                        setBrandError(undefined);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="tracking-luxe text-gold hover:text-gold-soft -mt-2 mb-4 flex min-h-6 items-center gap-2 text-[0.65rem] font-semibold uppercase"
                >
                  <Plus className="size-3.5" strokeWidth={1.6} /> Add a new
                  brand
                </button>
              )}
            </div>
            <TextField
              id="vehicle-name"
              label="Model name"
              error={errors.name?.message}
              placeholder="e.g. 911 GT3 RS"
              {...register("name", {
                onChange: (event) => followSlug({ name: event.target.value }),
              })}
            />
            <TextField
              id="vehicle-slug"
              label="Web address"
              error={errors.slug?.message}
              readOnly={mode === "edit"}
              hint={
                mode === "edit"
                  ? "Fixed once created, so links to this listing keep working."
                  : "Lowercase letters, numbers and dashes. Fixed once created."
              }
              {...register("slug", { onChange: () => setSlugTouched(true) })}
            />
            <TextField
              id="vehicle-year"
              label="Model year"
              inputMode="numeric"
              error={errors.year?.message}
              {...register("year")}
            />
            <SelectField
              id="vehicle-category"
              label="Category"
              error={errors.category?.message}
              {...register("category")}
            >
              {CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </SelectField>
            <SelectField
              id="vehicle-body"
              label="Body type"
              error={errors.bodyType?.message}
              {...register("bodyType")}
            >
              {BODY_TYPES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </SelectField>
          </div>
        </Card>

        <Card title="Price and availability">
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            <TextField
              id="vehicle-price"
              label="Price (USD, demo)"
              inputMode="decimal"
              error={errors.price?.message}
              hint="Demo prices only: AUTOVÉRA does not sell cars."
              {...register("price")}
            />
            <SelectField
              id="vehicle-availability"
              label="Availability"
              error={errors.availability?.message}
              {...register("availability")}
            >
              {AVAILABILITIES.map((item) => (
                <option key={item} value={item}>
                  {AVAILABILITY_LABEL[item]}
                </option>
              ))}
            </SelectField>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Check
              id="vehicle-featured"
              label="Featured listing"
              hint="Flags the car as featured in the database."
              {...register("featured")}
            />
            <Check
              id="vehicle-verified"
              label="Specifications verified"
              hint="Tick only when the figures below have been checked against a source."
              {...register("specsVerified")}
            />
          </div>
        </Card>

        <Card title="Performance and specification">
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
            <TextField
              id="vehicle-hp"
              label="Power (hp)"
              inputMode="numeric"
              aside="Optional"
              error={errors.horsepower?.message}
              {...register("horsepower")}
            />
            <TextField
              id="vehicle-torque"
              label="Torque (Nm)"
              inputMode="numeric"
              aside="Optional"
              error={errors.torque?.message}
              {...register("torque")}
            />
            <TextField
              id="vehicle-top"
              label="Top speed (km/h)"
              inputMode="numeric"
              aside="Optional"
              error={errors.topSpeed?.message}
              {...register("topSpeed")}
            />
            <TextField
              id="vehicle-accel"
              label="0–100 km/h (s)"
              inputMode="decimal"
              aside="Optional"
              error={errors.acceleration?.message}
              {...register("acceleration")}
            />
          </div>
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            <SelectField
              id="vehicle-fuel"
              label="Fuel type"
              error={errors.fuelType?.message}
              {...register("fuelType")}
            >
              {FUEL_TYPES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </SelectField>
            <SelectField
              id="vehicle-transmission"
              label="Transmission"
              error={errors.transmission?.message}
              {...register("transmission")}
            >
              {TRANSMISSIONS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </SelectField>
            <TextField
              id="vehicle-engine"
              label="Engine"
              aside="Optional"
              error={errors.engine?.message}
              placeholder="e.g. 4.0-litre flat-six"
              {...register("engine")}
            />
            <TextField
              id="vehicle-engine-short"
              label="Short engine label"
              aside="Optional"
              error={errors.engineShort?.message}
              placeholder="e.g. 4.0 F6"
              {...register("engineShort")}
            />
            <TextField
              id="vehicle-drivetrain"
              label="Drivetrain"
              aside="Optional"
              error={errors.drivetrain?.message}
              placeholder="e.g. Rear-wheel drive"
              {...register("drivetrain")}
            />
            <TextField
              id="vehicle-transmission-detail"
              label="Transmission detail"
              aside="Optional"
              error={errors.transmissionDetail?.message}
              placeholder="e.g. 7-speed PDK"
              {...register("transmissionDetail")}
            />
            <TextField
              id="vehicle-mileage"
              label="Mileage (km)"
              inputMode="numeric"
              aside="Optional"
              error={errors.mileageKm?.message}
              {...register("mileageKm")}
            />
            <TextField
              id="vehicle-colour"
              label="Exterior colour"
              aside="Optional"
              error={errors.exteriorColor?.message}
              {...register("exteriorColor")}
            />
          </div>
        </Card>

        <Card title="Description">
          <TextField
            id="vehicle-tagline"
            label="Tagline"
            aside="Optional"
            error={errors.tagline?.message}
            placeholder="One line that sums the car up"
            {...register("tagline")}
          />
          <TextAreaField
            id="vehicle-description"
            label="Description"
            rows={7}
            aside="Optional"
            error={errors.description?.message}
            {...register("description")}
          />
          <TextAreaField
            id="vehicle-features"
            label="Features"
            rows={5}
            aside="One per line"
            error={errors.features?.message}
            {...register("features")}
          />
          <div className="grid gap-x-6 sm:grid-cols-3">
            <TextAreaField
              id="vehicle-h-design"
              label="Design highlights"
              rows={5}
              aside="One per line"
              error={errors.highlightsDesign?.message}
              {...register("highlightsDesign")}
            />
            <TextAreaField
              id="vehicle-h-performance"
              label="Performance highlights"
              rows={5}
              aside="One per line"
              error={errors.highlightsPerformance?.message}
              {...register("highlightsPerformance")}
            />
            <TextAreaField
              id="vehicle-h-interior"
              label="Interior highlights"
              rows={5}
              aside="One per line"
              error={errors.highlightsInterior?.message}
              {...register("highlightsInterior")}
            />
          </div>
        </Card>

        <div className="space-y-4">
          {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton pending={isSubmitting} pendingLabel="Saving">
              {mode === "create"
                ? "Add Listing"
                : isDirty
                  ? "Save Changes"
                  : "Save"}
            </SubmitButton>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye className="size-4" strokeWidth={1.5} />
              Preview
            </Button>
            <Button href={listPath} variant="ghost" size="lg">
              Back to list
            </Button>
          </div>
        </div>
      </div>

      <aside
        className="xl:sticky xl:top-24 xl:self-start"
        aria-label="Live preview"
      >
        <p className="tracking-luxe text-muted mb-3 text-[0.65rem] font-semibold uppercase">
          Live preview
        </p>
        <ListingPreview values={values} brand={brand} cover={cover} />
        <p className="text-muted mt-3 text-xs leading-relaxed">
          Updates as you type. Photographs are added after the listing is saved.
        </p>
      </aside>

      <Overlay
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        label="Listing preview"
        variant="modal"
        className="max-w-3xl"
      >
        <div className="border-ivory/10 flex items-center justify-between border-b px-6 py-4">
          <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
            Preview · not saved
          </p>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setPreviewOpen(false)}
          >
            Close
          </Button>
        </div>
        <div className="overflow-y-auto p-5 md:p-6" data-lenis-prevent>
          <ListingPreview
            values={values}
            brand={brand}
            cover={cover}
            variant="page"
          />
        </div>
      </Overlay>
    </form>
  );
}
