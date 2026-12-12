"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormStatus, SelectField } from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { savePreferences } from "@/lib/actions/admin";
import { RANGE_LABEL } from "@/lib/admin/labels";
import type { Preferences } from "@/lib/admin/types";
import { PAGE_SIZES, RANGES, VEHICLE_VIEWS } from "@/lib/validation/admin";

/*
  The administrator's own dashboard preferences: how many rows a list shows,
  the analytics range it opens with, and whether vehicles open as a table or
  a grid. They are kept in the database against the signed-in account, not in
  the browser, so they follow the administrator to another device.
*/

const form = z.object({
  pageSize: z.enum(PAGE_SIZES.map(String) as [string, ...string[]]),
  analyticsRange: z.enum(RANGES),
  vehicleView: z.enum(VEHICLE_VIEWS),
});
type Values = z.infer<typeof form>;

export function PreferencesForm({ initial }: { initial: Preferences }) {
  const router = useRouter();
  const [status, setStatus] = useState<{
    tone: "error" | "success";
    text: string;
  } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(form),
    defaultValues: {
      pageSize: String(initial.pageSize),
      analyticsRange: initial.analyticsRange,
      vehicleView: initial.vehicleView,
    },
  });

  const onSubmit = async (values: Values) => {
    setStatus(null);
    const result = await send(() =>
      savePreferences({
        pageSize: Number(values.pageSize),
        analyticsRange: values.analyticsRange,
        vehicleView: values.vehicleView,
      }),
    );
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setStatus({ tone: "error", text: result.message });
      return;
    }
    reset(values);
    setStatus({
      tone: "success",
      text: result.message ?? "Your preferences were saved.",
    });
    router.refresh();
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <SelectField
        id="pref-page-size"
        label="Rows per page"
        error={errors.pageSize?.message}
        hint="How many rows each list shows."
        {...register("pageSize")}
      >
        {PAGE_SIZES.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="pref-range"
        label="Analytics opens with"
        error={errors.analyticsRange?.message}
        {...register("analyticsRange")}
      >
        {RANGES.map((range) => (
          <option key={range} value={range}>
            {RANGE_LABEL[range]}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="pref-view"
        label="Vehicles open as"
        error={errors.vehicleView?.message}
        {...register("vehicleView")}
      >
        <option value="table">A table</option>
        <option value="grid">A grid of cards</option>
      </SelectField>
      {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}
      <SubmitButton pending={isSubmitting} pendingLabel="Saving">
        {isDirty ? "Save Preferences" : "Save"}
      </SubmitButton>
    </form>
  );
}
