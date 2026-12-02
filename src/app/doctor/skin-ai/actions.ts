"use server";

import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/session";
import {
  runSkinLesionScreening,
  submitClinicianSkinReview,
} from "@/server/services/skin-ai";

export async function screenSkinImageAction(formData: FormData) {
  try {
    const actor = await requireActor(["DOCTOR", "CLINIC_ADMIN"]);
    if (!actor.clinicId) {
      return {
        success: false as const,
        error: "Staff account is not assigned to a clinic.",
      };
    }

    const patientId = String(formData.get("patientId") ?? "");
    const appointmentId = String(formData.get("appointmentId") ?? "").trim();
    const anatomicalSite = String(formData.get("anatomicalSite") ?? "");
    const rawAge = String(formData.get("patientAge") ?? "").trim();
    const rawSex = String(formData.get("patientSex") ?? "").trim();
    const consentGranted = formData.get("consentGranted") === "on";
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return {
        success: false as const,
        error: "Please select a dermoscopic or clinical lesion image.",
      };
    }

    const patientAge = rawAge ? parseInt(rawAge, 10) : undefined;
    const patientSex =
      rawSex === "MALE" || rawSex === "FEMALE" || rawSex === "OTHER"
        ? rawSex
        : undefined;

    const buffer = Buffer.from(await file.arrayBuffer());

    const res = await runSkinLesionScreening({
      clinicId: actor.clinicId,
      patientId,
      appointmentId: appointmentId || undefined,
      anatomicalSite,
      patientAge:
        typeof patientAge === "number" && !Number.isNaN(patientAge)
          ? patientAge
          : undefined,
      patientSex,
      consentGranted,
      fileName: file.name,
      mimeType: file.type,
      buffer,
    });

    revalidatePath("/doctor/skin-ai");
    revalidatePath("/dashboard");

    return {
      success: true as const,
      status: res.status,
      riskBand: res.riskBand,
    };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "SKIN_SCREENING_FAILED",
    };
  }
}

export async function reviewSkinAssessmentAction(payload: {
  assessmentId: string;
  decision:
    | "AGREE"
    | "OVERRIDE"
    | "UNCERTAIN"
    | "NEED_NEW_IMAGE"
    | "IN_PERSON_EXAM";
  comments?: string;
}) {
  try {
    await submitClinicianSkinReview(payload);
    revalidatePath("/doctor/skin-ai");
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "REVIEW_SUBMIT_FAILED",
    };
  }
}