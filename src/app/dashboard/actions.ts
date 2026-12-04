"use server";

import { cancelPatientAppointment } from "@/server/services/appointments";
import { revalidatePath } from "next/cache";

function formatSafeError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  if (err.name.startsWith("Prisma") || err.message.includes("prisma.")) {
    return fallback;
  }
  return err.message || fallback;
}

export async function cancelAppointmentAction(appointmentId: string, reason: string) {
  try {
    const trimmedReason = reason.trim();
    if (!appointmentId?.trim() || !trimmedReason) {
      return { success: false, error: "Please provide a reason for cancellation." };
    }

    await cancelPatientAppointment({
      appointmentId: appointmentId.trim(),
      reason: trimmedReason,
    });

    revalidatePath("/dashboard");
    revalidatePath("/doctors");
    revalidatePath("/reception");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatSafeError(err, "Could not cancel appointment. Please try again."),
    };
  }
}