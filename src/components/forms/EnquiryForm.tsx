"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import {
  FormStatus,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { VehicleOptions } from "@/components/forms/VehicleOptions";
import { Button } from "@/components/ui/Button";
import { sendEnquiry } from "@/lib/actions/requests";
import type { VehicleChoice } from "@/lib/vehicles/choices";
import { enquirySchema, type EnquiryValues } from "@/lib/validation/requests";
import { useAccount } from "@/stores/account";

/*
  The enquiry form, for signed-in visitors (see SignInGate).

  AUTOVÉRA is a demonstration: an enquiry is stored with the visitor's
  account and goes no further. The form and its confirmation both say so.
*/
export function EnquiryForm({ choices }: { choices: VehicleChoice[] }) {
  const asked = useSearchParams().get("vehicle") ?? "";
  const email = useAccount((state) => state.email);
  const profile = useAccount((state) => state.profile);

  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    reset,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<EnquiryValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      // "?vehicle=" may name a car; anything else is ignored.
      vehicle: choices.some((choice) => choice.slug === asked) ? asked : "",
      name: profile?.fullName ?? "",
      email: email ?? "",
      phone: profile?.phone ?? "",
      message: "",
    },
  });

  // The profile arrives a moment after the page: fill in what the visitor
  // has not typed themselves.
  useEffect(() => {
    if (!dirtyFields.name && profile?.fullName && !getValues("name")) {
      setValue("name", profile.fullName);
    }
    if (!dirtyFields.phone && profile?.phone && !getValues("phone")) {
      setValue("phone", profile.phone);
    }
    if (!dirtyFields.email && email && !getValues("email")) {
      setValue("email", email);
    }
  }, [profile, email, dirtyFields, getValues, setValue]);

  const onSubmit = async (values: EnquiryValues) => {
    setFailure(null);
    const result = await send(() => sendEnquiry(values));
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
          Your enquiry has been stored
        </p>
        <p className="text-muted mt-3 text-sm leading-relaxed">
          It is kept with your account, where you can see it. AUTOVÉRA is a
          demonstration site, so no dealer will read it and nobody will contact
          you.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button href="/account/enquiries" variant="outline">
            View Your Enquiries
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              reset({ ...getValues(), message: "" });
              setSent(false);
            }}
          >
            Send Another
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <SelectField
        id="enquiry-vehicle"
        label="About"
        error={errors.vehicle?.message}
        {...register("vehicle")}
      >
        <option value="">A general enquiry</option>
        <VehicleOptions choices={choices} />
      </SelectField>

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="enquiry-name"
          label="Your name"
          autoComplete="name"
          error={errors.name?.message}
          {...register("name")}
        />
        <TextField
          id="enquiry-phone"
          label="Telephone"
          type="tel"
          autoComplete="tel"
          aside="Optional"
          error={errors.phone?.message}
          {...register("phone")}
        />
      </div>
      <TextField
        id="enquiry-email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextAreaField
        id="enquiry-message"
        label="Your message"
        maxLength={2000}
        error={errors.message?.message}
        hint="Between 10 and 2,000 characters."
        {...register("message")}
      />

      {failure && <FormStatus>{failure}</FormStatus>}

      <SubmitButton pending={isSubmitting} pendingLabel="Sending">
        Send Enquiry
      </SubmitButton>
    </form>
  );
}
