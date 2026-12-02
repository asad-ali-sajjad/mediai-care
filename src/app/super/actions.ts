"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { Role } from "@prisma/client";
import { requireActor } from "@/lib/session";
import {
  onboardNewClinic,
  toggleClinicActiveStatus,
} from "@/server/services/super";
import { processNotificationOutbox } from "@/server/services/notifications";
import type { OnboardClinicInput } from "@/lib/validators/super";

function formatError(err: unknown, fallback: string): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? fallback;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}

function revalidatePlatformPaths() {
  revalidatePath("/super");
  revalidatePath("/admin");
  revalidatePath("/doctors");
  revalidatePath("/dashboard");
}

export async function onboardClinicAction(input: OnboardClinicInput) {
  try {
    const res = await onboardNewClinic(input);
    revalidatePlatformPaths();
    return {
      success: true as const,
      clinicId: res.clinicId,
    };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatError(err, "FAILED_TO_ONBOARD_CLINIC"),
    };
  }
}

export async function toggleClinicStatusAction(params: {
  clinicId: string;
  isActive: boolean;
}) {
  try {
    await toggleClinicActiveStatus(params);
    revalidatePlatformPaths();
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatError(err, "FAILED_TO_UPDATE_CLINIC_STATUS"),
    };
  }
}

export async function triggerOutboxSweepAction() {
  try {
    await requireActor([Role.SUPER_ADMIN]);
    const stats = await processNotificationOutbox(25, true);
    revalidatePath("/super");
    return {
      success: true as const,
      stats,
    };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatError(err, "OUTBOX_SWEEP_FAILED"),
    };
  }
}