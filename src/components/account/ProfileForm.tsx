"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormStatus, TextField } from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { updateProfile } from "@/lib/actions/account";
import { profileSchema, type ProfileValues } from "@/lib/validation/account";
import { useAccount } from "@/stores/account";

/*
  The visitor's own details. Only the name and telephone number can be
  changed here. The email belongs to the sign-in, and the role can only be
  changed from inside the database.
*/
export function ProfileForm({
  email,
  initial,
}: {
  email: string | null;
  initial: ProfileValues;
}) {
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
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: initial,
  });

  const onSubmit = async (values: ProfileValues) => {
    setStatus(null);
    const result = await send(() => updateProfile(values));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setStatus({ tone: "error", text: result.message });
      return;
    }
    // Other parts of the site (the enquiry form, say) use these details.
    useAccount.getState().setProfile(result.data);
    reset({
      fullName: result.data.fullName ?? "",
      phone: result.data.phone ?? "",
    });
    setStatus({ tone: "success", text: "Your details have been saved." });
    // The dashboard's sidebar shows the name as well.
    router.refresh();
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <TextField
        id="profile-email"
        label="Email address"
        type="email"
        value={email ?? ""}
        readOnly
        disabled
        hint="This is the address you sign in with. It cannot be changed here."
      />
      <TextField
        id="profile-name"
        label="Full name"
        autoComplete="name"
        error={errors.fullName?.message}
        {...register("fullName")}
      />
      <TextField
        id="profile-phone"
        label="Telephone"
        type="tel"
        autoComplete="tel"
        aside="Optional"
        error={errors.phone?.message}
        {...register("phone")}
      />

      {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}

      <SubmitButton pending={isSubmitting} pendingLabel="Saving">
        {isDirty ? "Save Changes" : "Save"}
      </SubmitButton>
    </form>
  );
}
