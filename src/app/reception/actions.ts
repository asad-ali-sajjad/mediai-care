"use server";

import { revalidatePath } from "next/cache";
import { ApptStatus } from "@prisma/client";
import { createWalkInSchema, updateQueueStatusSchema } from "@/lib/validators/queue";
import { createWalkInToken, updateQueueStatus } from "@/server/services/queue";

export async function registerWalkInAction(rawInput: {
  doctorId: string;
  patientName: string;
  phone: string;
  reason?: string;
}) {
  const parsed = createWalkInSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid walk-in details",
    };
  }

  try {
    const result = await createWalkInToken(parsed.data);
    revalidatePath("/reception");
    revalidatePath("/dashboard");
    revalidatePath(`/queue/${parsed.data.doctorId}`);

    return {
      success: true as const,
      tokenNo: result.tokenNo,
      patientName: result.appointment.patient.name,
    };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "FAILED_TO_ISSUE_TOKEN",
    };
  }
}

export async function changeQueueStatusAction(rawInput: {
  appointmentId: string;
  status: "CHECKED_IN" | "IN_PROGRESS" | "COMPLETED" | "NO_SHOW" | "CANCELLED";
}) {
  const parsed = updateQueueStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false as const,
      error: "Invalid status transition",
    };
  }

  try {
    const res = await updateQueueStatus({
      appointmentId: parsed.data.appointmentId,
      status: parsed.data.status as ApptStatus,
    });
    revalidatePath("/reception");
    revalidatePath("/dashboard");
    revalidatePath(`/queue/${res.appointment.doctorId}`);

    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "FAILED_TO_UPDATE_STATUS",
    };
  }
}   