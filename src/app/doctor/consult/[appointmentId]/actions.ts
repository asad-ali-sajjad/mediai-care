"use server";

import { revalidatePath } from "next/cache";
import { DocType } from "@prisma/client";
import {
  attachClinicalDocument,
  saveDoctorVisitRecord,
} from "@/server/services/clinical";
import type { SaveClinicalNoteInput } from "@/lib/validators/clinical";

export async function saveVisitAction(payload: SaveClinicalNoteInput) {
  try {
    const res = await saveDoctorVisitRecord(payload);
    revalidatePath(`/doctor/consult/${payload.appointmentId}`);
    revalidatePath("/dashboard");
    revalidatePath("/reception");
    return { success: true as const, visitId: res.visitId };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "FAILED_TO_SAVE_VISIT",
    };
  }
}

export async function uploadClinicalFileAction(formData: FormData) {
  const appointmentId = String(formData.get("appointmentId") ?? "");
  const docType = String(formData.get("type") ?? "REPORT") as DocType;
  const file = formData.get("file");

  if (!appointmentId || !(file instanceof File) || file.size === 0) {
    return {
      success: false as const,
      error: "Please choose a valid file before uploading.",
    };
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    await attachClinicalDocument({
      appointmentId,
      fileName: file.name,
      mimeType: file.type,
      buffer,
      type: docType,
    });

    revalidatePath(`/doctor/consult/${appointmentId}`);
    revalidatePath("/dashboard");
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "UPLOAD_FAILED",
    };
  }
}