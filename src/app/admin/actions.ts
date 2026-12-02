"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import {
  addDoctorLeaveBlock,
  addDoctorScheduleShift,
  recordAppointmentPayment,
  removeDoctorLeaveBlock,
  removeDoctorScheduleShift,
  updateClinicSettings,
  updateDoctorConfiguration,
} from "@/server/services/admin";
import type {
  CreateDoctorLeaveInput,
  CreateDoctorShiftInput,
  RecordPaymentInput,
  UpdateClinicSettingsInput,
  UpdateDoctorConfigInput,
} from "@/lib/validators/admin";

function formatActionError(err: unknown, fallback: string): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? fallback;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}

function revalidateAdminPaths() {
  revalidatePath("/admin");
  revalidatePath("/doctors");
  revalidatePath("/dashboard");
  revalidatePath("/reception");
}

export async function saveClinicSettingsAction(input: UpdateClinicSettingsInput) {
  try {
    await updateClinicSettings(input);
    revalidateAdminPaths();
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatActionError(err, "FAILED_TO_UPDATE_CLINIC"),
    };
  }
}

export async function saveDoctorConfigAction(input: UpdateDoctorConfigInput) {
  try {
    await updateDoctorConfiguration(input);
    revalidateAdminPaths();
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatActionError(err, "FAILED_TO_UPDATE_DOCTOR"),
    };
  }
}

export async function addDoctorShiftAction(input: CreateDoctorShiftInput) {
  try {
    await addDoctorScheduleShift(input);
    revalidateAdminPaths();
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatActionError(err, "FAILED_TO_ADD_SHIFT"),
    };
  }
}

export async function deleteDoctorShiftAction(params: {
  clinicId: string;
  shiftId: string;
}) {
  try {
    await removeDoctorScheduleShift(params);
    revalidateAdminPaths();
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatActionError(err, "FAILED_TO_REMOVE_SHIFT"),
    };
  }
}

export async function addDoctorLeaveAction(input: CreateDoctorLeaveInput) {
  try {
    await addDoctorLeaveBlock(input);
    revalidateAdminPaths();
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatActionError(err, "FAILED_TO_ADD_LEAVE"),
    };
  }
}

export async function deleteDoctorLeaveAction(params: {
  clinicId: string;
  leaveId: string;
}) {
  try {
    await removeDoctorLeaveBlock(params);
    revalidateAdminPaths();
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatActionError(err, "FAILED_TO_REMOVE_LEAVE"),
    };
  }
}

export async function createPaymentEntryAction(input: RecordPaymentInput) {
  try {
    await recordAppointmentPayment(input);
    revalidateAdminPaths();
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatActionError(err, "FAILED_TO_RECORD_PAYMENT"),
    };
  }
}