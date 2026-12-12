"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { FormStatus, SelectField, TextField } from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { VehicleOptions } from "@/components/forms/VehicleOptions";
import { Button } from "@/components/ui/Button";
import { requestTestDrive } from "@/lib/actions/requests";
import type { VehicleChoice } from "@/lib/vehicles/choices";
import {
  TEST_DRIVE_TIMES,
  testDriveSchema,
  testDriveWindow,
  type TestDriveValues,
} from "@/lib/validation/requests";
import { useAccount } from "@/stores/account";

/*
  The test-drive request form, for signed-in visitors (see SignInGate).

  AUTOVÉRA is a demonstration: a request is stored with the visitor's
  account and goes no further. No test drive is arranged, and the form and
  its confirmation both say so.
*/
export function TestDriveForm({ choices }: { choices: VehicleChoice[] }) {
  const asked = useSearchParams().get("vehicle") ?? "";
  const profile = useAccount((state) => state.profile);

  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // Worked out once, in the visitor's own calendar.
  const { first, last } = useMemo(() => testDriveWindow(), []);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    reset,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<TestDriveValues>({
    resolver: zodResolver(testDriveSchema),
    defaultValues: {
      vehicle: choices.some((choice) => choice.slug === asked) ? asked : "",
      date: "",
      time: "10:00",
      name: profile?.fullName ?? "",
      phone: profile?.phone ?? "",
    },
  });

  useEffect(() => {
    if (!dirtyFields.name && profile?.fullName && !getValues("name")) {
      setValue("name", profile.fullName);
    }
    if (!dirtyFields.phone && profile?.phone && !getValues("phone")) {
      setValue("phone", profile.phone);
    }
  }, [profile, dirtyFields, getValues, setValue]);

  const onSubmit = async (values: TestDriveValues) => {
    setFailure(null);
    if (values.date < first || values.date > last) {
      setError("date", {
        message:
          "Please choose a date from two days ahead, within the next year.",
      });
      return;
    }
    const result = await send(() => requestTestDrive(values));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setFailure(result.message);
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div role="status" className="border-gold/40 border p-6 md:p-8">
        <span className="bg-gold text-obsidian flex size-9 items-center justify-center">
          <Check className="size-4" strokeWidth={2} />
        </span>
        <p className="text-ivory mt-5 font-serif text-3xl font-light">
          Your request has been stored
        </p>
        <p className="text-muted mt-3 text-sm leading-relaxed">
          It is waiting in your account as a pending request, where you can
          follow it or cancel it. A request is not an appointment. AUTOVÉRA is a
          demonstration site: no test drive has been arranged, no car is being
          held, and nobody will contact you.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button href="/account/bookings" variant="outline">
            View Your Requests
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              reset({ ...getValues(), date: "" });
              setSent(false);
            }}
          >
            Request Another
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <SelectField
        id="drive-vehicle"
        label="Vehicle"
        error={errors.vehicle?.message}
        {...register("vehicle")}
      >
        <option value="">Choose a vehicle</option>
        <VehicleOptions choices={choices} />
      </SelectField>

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="drive-date"
          label="Preferred date"
          type="date"
          min={first}
          max={last}
          error={errors.date?.message}
          hint="From two days ahead."
          className="[color-scheme:dark]"
          {...register("date")}
        />
        <SelectField
          id="drive-time"
          label="Preferred time"
          error={errors.time?.message}
          {...register("time")}
        >
          {TEST_DRIVE_TIMES.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="drive-name"
          label="Contact name"
          autoComplete="name"
          error={errors.name?.message}
          {...register("name")}
        />
        <TextField
          id="drive-phone"
          label="Contact telephone"
          type="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register("phone")}
        />
      </div>

      {failure && <FormStatus>{failure}</FormStatus>}

      <SubmitButton pending={isSubmitting} pendingLabel="Sending">
        Request Test Drive
      </SubmitButton>
    </form>
  );
}
