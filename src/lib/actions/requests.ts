"use server";

import { findVehicleId } from "@/lib/account/catalogue";
import type { ActionResult } from "@/lib/actions/result";
import {
  databaseFailure,
  fail,
  invalid,
  ok,
  requireUser,
} from "@/lib/actions/shared";
import { findVehicle } from "@/lib/catalogue";
import {
  enquirySchema,
  testDriveSchema,
  testDriveWindow,
} from "@/lib/validation/requests";

/*
  Enquiries and test-drive requests.

  Both need a signed-in visitor. AUTOVÉRA is a demonstration: a request is
  stored with the visitor's account, and that is all. No dealer reads it and
  no car is reserved. The forms say so.
*/

export async function sendEnquiry(input: unknown): Promise<ActionResult> {
  const parsed = enquirySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { vehicle, name, email, phone, message } = parsed.data;

  if (vehicle !== "" && !(await findVehicle(vehicle))) {
    return fail("invalid", "Please check the highlighted fields.", {
      vehicle: "That vehicle is not in the collection.",
    });
  }

  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase } = session;

  let vehicleId: string | null = null;
  if (vehicle !== "") {
    const found = await findVehicleId(supabase, { slug: vehicle });
    if (found.failure) return found.failure;
    vehicleId = found.id;
  }

  const { error } = await supabase.from("enquiries").insert({
    vehicle_id: vehicleId,
    name,
    email,
    phone: phone === "" ? null : phone,
    message,
  });
  if (error) {
    return databaseFailure("enquiry", error, {
      "23505": "You have already sent this message.",
      enquiry_limit:
        "You have sent five enquiries in the last 24 hours. Please try again tomorrow.",
    });
  }
  return ok(null, "Your enquiry has been stored with your account.");
}

export async function requestTestDrive(input: unknown): Promise<ActionResult> {
  const parsed = testDriveSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { vehicle, date, time, name, phone } = parsed.data;

  const car = await findVehicle(vehicle);
  if (!car) {
    return fail("invalid", "Please check the highlighted fields.", {
      vehicle: "Please choose a vehicle from the collection.",
    });
  }
  if (car.availability === "Sold") {
    return fail("invalid", "Please check the highlighted fields.", {
      vehicle: "That car has been sold, so it cannot be test driven.",
    });
  }
  // The server allows one day less notice than the form: see testDriveWindow.
  const { first, last } = testDriveWindow(new Date(), 1);
  if (date < first || date > last) {
    return fail("invalid", "Please check the highlighted fields.", {
      date: "Please choose a date from two days ahead, within the next year.",
    });
  }

  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase } = session;

  const found = await findVehicleId(supabase, { slug: vehicle });
  if (found.failure) return found.failure;

  const { error } = await supabase.from("test_drive_bookings").insert({
    vehicle_id: found.id,
    preferred_date: date,
    preferred_time: time,
    contact_name: name,
    contact_phone: phone,
  });
  if (error) {
    return databaseFailure("test drive", error, {
      "23505": "You already have an open request for this car on that day.",
      booking_date_past: "Please choose a later date.",
      booking_date_far: "Please choose a date within the next year.",
      booking_limit:
        "You have five open test-drive requests, which is the most an account can hold.",
      booking_daily_limit:
        "You have made ten test-drive requests in the last 24 hours. Please try again tomorrow.",
    });
  }
  return ok(null, "Your request has been stored with your account.");
}
