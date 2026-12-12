"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAdminAction } from "@/components/admin/useAdminAction";
import { FormStatus, TextAreaField } from "@/components/forms/fields";
import { send, showFieldErrors } from "@/components/forms/server";
import { SubmitButton } from "@/components/forms/SubmitButton";
import {
  addEnquiryNote,
  replyToEnquiry,
  updateEnquiryStatus,
} from "@/lib/actions/admin";
import { ENQUIRY_STATUS_LABEL } from "@/lib/admin/labels";
import type { EnquiryStatus } from "@/lib/supabase/database.types";
import {
  ENQUIRY_STATUSES,
  enquiryNoteSchema,
  enquiryReplySchema,
} from "@/lib/validation/admin";
import { cn } from "@/lib/utils";
import { useAccount } from "@/stores/account";
import { z } from "zod";

/* The three things an administrator does to an enquiry. */

export function EnquiryStatusButtons({
  id,
  status,
}: {
  id: string;
  status: EnquiryStatus;
}) {
  const { busy, run } = useAdminAction();
  return (
    <div
      role="group"
      aria-label="Change the status"
      className="grid grid-cols-2 gap-2"
    >
      {ENQUIRY_STATUSES.map((next) => {
        const current = next === status;
        return (
          <button
            key={next}
            type="button"
            disabled={busy !== null || current}
            aria-pressed={current}
            onClick={() =>
              run(next, () => updateEnquiryStatus({ id, status: next }))
            }
            className={cn(
              "h-11 border px-3 text-[0.65rem] font-semibold tracking-[0.16em] uppercase transition-colors duration-300 disabled:pointer-events-none",
              current
                ? "border-gold bg-gold text-obsidian"
                : "border-ivory/15 text-silver hover:border-gold hover:text-gold disabled:opacity-50",
            )}
          >
            {busy === next ? "Saving" : ENQUIRY_STATUS_LABEL[next]}
          </button>
        );
      })}
    </div>
  );
}

const replyForm = enquiryReplySchema.pick({ response: true });
const noteForm = enquiryNoteSchema.pick({ note: true });

export function EnquiryReplyForm({
  id,
  existing,
}: {
  id: string;
  existing: string | null;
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
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof replyForm>>({
    resolver: zodResolver(replyForm),
    defaultValues: { response: existing ?? "" },
  });

  const onSubmit = async (values: z.infer<typeof replyForm>) => {
    setStatus(null);
    const result = await send(() =>
      replyToEnquiry({ id, response: values.response }),
    );
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setStatus({ tone: "error", text: result.message });
      return;
    }
    reset(values);
    useAccount
      .getState()
      .say("The reply was saved and the customer notified.", "info");
    setStatus({
      tone: "success",
      text: result.message ?? "The reply was saved.",
    });
    router.refresh();
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <TextAreaField
        id="enquiry-reply"
        label={
          existing ? "Your reply (you can edit it)" : "Reply to the customer"
        }
        rows={6}
        error={errors.response?.message}
        hint="The customer sees this on their account page and is notified."
        {...register("response")}
      />
      {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}
      <SubmitButton pending={isSubmitting} pendingLabel="Saving">
        {existing ? "Update Reply" : "Send Reply"}
      </SubmitButton>
    </form>
  );
}

export function EnquiryNoteForm({ id }: { id: string }) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof noteForm>>({
    resolver: zodResolver(noteForm),
    defaultValues: { note: "" },
  });

  const onSubmit = async (values: z.infer<typeof noteForm>) => {
    const result = await send(() => addEnquiryNote({ id, note: values.note }));
    if (!result.ok) {
      showFieldErrors(result.fields, setError);
      setError("note", { type: "server", message: result.message });
      return;
    }
    reset();
    useAccount
      .getState()
      .say("The note was added. Only administrators can see it.", "info");
    router.refresh();
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <TextAreaField
        id="enquiry-note"
        label="Add an internal note"
        rows={3}
        error={errors.note?.message}
        hint="Never shown to the customer. Notes cannot be edited or removed, so the record stays honest."
        {...register("note")}
      />
      <SubmitButton pending={isSubmitting} pendingLabel="Adding">
        Add Note
      </SubmitButton>
    </form>
  );
}
