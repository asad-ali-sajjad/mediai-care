"use server";

import { getAvailableSlots } from "@/lib/slots";
import { createPatientAppointment } from "@/server/services/appointments";
import { revalidatePath } from "next/cache";

function formatSafeError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  if (err.name.startsWith("Prisma") || err.message.includes("prisma.")) {
    return fallback;
  }
  return err.message || fallback;
}

export async function fetchSlotsAction(doctorId: string, dateStr: string) {
  try {
    if (!doctorId?.trim() || !dateStr?.trim()) {
      return { success: false, error: "INVALID_DATE_OR_DOCTOR" };
    }
    const slots = await getAvailableSlots(doctorId.trim(), dateStr.trim());
    return { success: true, slots };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatSafeError(err, "FAILED_TO_LOAD_SLOTS"),
    };
  }
}

export async function bookAppointmentAction(payload: {
  doctorId: string;
  startsAt: string;
  reason: string;
}) {
  try {
    const res = await createPatientAppointment({
      doctorId: payload.doctorId.trim(),
      startsAt: payload.startsAt,
      reason: payload.reason.trim(),
    });
    revalidatePath("/dashboard");
    revalidatePath("/doctors");
    return { success: true, appointmentId: res.appointmentId };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatSafeError(err, "BOOKING_FAILED"),
    };
  }
}