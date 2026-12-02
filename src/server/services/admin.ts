import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  createDoctorLeaveSchema,
  createDoctorShiftSchema,
  recordPaymentSchema,
  updateClinicSettingsSchema,
  updateDoctorConfigSchema,
} from "@/lib/validators/admin";
import { PaymentKind, PaymentMethod, Role } from "@prisma/client";

function assertClinicAccess(
  actor: { role: Role; clinicId: string | null },
  targetClinicId: string
) {
  if (actor.role === Role.SUPER_ADMIN) return;
  if (!actor.clinicId || actor.clinicId !== targetClinicId) {
    throw new Error("TENANT_FORBIDDEN");
  }
}

/**
 * Updates clinic contact info, booking lead windows, and public booking toggle.
 */
export async function updateClinicSettings(rawInput: unknown) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);
  const input = updateClinicSettingsSchema.parse(rawInput);

  assertClinicAccess(actor, input.clinicId);

  const updated = await db.$transaction(async (tx) => {
    const clinic = await tx.clinic.update({
      where: { id: input.clinicId },
      data: {
        name: input.name,
        phone: input.phone,
        email: input.email,
        address: input.address,
        city: input.city,
        timezone: input.timezone,
        cancelWindowHrs: input.cancelWindowHrs,
        advanceBookingDays: input.advanceBookingDays,
        minLeadMinutes: input.minLeadMinutes,
        noShowGraceMinutes: input.noShowGraceMinutes,
        publicBookingEnabled: input.publicBookingEnabled,
      },
    });

    await tx.auditLog.create({
      data: {
        clinicId: clinic.id,
        actorId: actor.id,
        action: "clinic.settings_update",
        targetType: "Clinic",
        targetId: clinic.id,
        meta: {
          cancelWindowHrs: clinic.cancelWindowHrs,
          advanceBookingDays: clinic.advanceBookingDays,
          minLeadMinutes: clinic.minLeadMinutes,
          publicBookingEnabled: clinic.publicBookingEnabled,
        },
      },
    });

    return clinic;
  });

  return { success: true, clinicId: updated.id };
}

/**
 * Updates a doctor's consultation fee, slot duration, and booking availability.
 */
export async function updateDoctorConfiguration(rawInput: unknown) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);
  const input = updateDoctorConfigSchema.parse(rawInput);

  assertClinicAccess(actor, input.clinicId);

  const doctor = await db.doctor.findUnique({
    where: { id: input.doctorId },
    select: { id: true, clinicId: true },
  });

  if (!doctor || doctor.clinicId !== input.clinicId) {
    throw new Error("DOCTOR_NOT_FOUND");
  }

  await db.$transaction(async (tx) => {
    await tx.doctor.update({
      where: { id: doctor.id },
      data: {
        fee: input.fee,
        slotMinutes: input.slotMinutes,
        acceptsOnline: input.acceptsOnline,
        videoEnabled: input.videoEnabled,
        isActive: input.isActive,
      },
    });

    await tx.auditLog.create({
      data: {
        clinicId: input.clinicId,
        actorId: actor.id,
        action: "doctor.config_update",
        targetType: "Doctor",
        targetId: doctor.id,
        meta: {
          fee: input.fee,
          slotMinutes: input.slotMinutes,
          acceptsOnline: input.acceptsOnline,
          isActive: input.isActive,
        },
      },
    });
  });

  return { success: true };
}

/**
 * Adds a recurring weekly shift to a doctor's schedule.
 */
export async function addDoctorScheduleShift(rawInput: unknown) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);
  const input = createDoctorShiftSchema.parse(rawInput);

  assertClinicAccess(actor, input.clinicId);

  const doctor = await db.doctor.findUnique({
    where: { id: input.doctorId },
    select: { id: true, clinicId: true },
  });

  if (!doctor || doctor.clinicId !== input.clinicId) {
    throw new Error("DOCTOR_NOT_FOUND");
  }

  try {
    const shift = await db.$transaction(async (tx) => {
      const created = await tx.doctorSchedule.create({
        data: {
          doctorId: doctor.id,
          weekday: input.weekday,
          startTime: input.startTime,
          endTime: input.endTime,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          clinicId: input.clinicId,
          actorId: actor.id,
          action: "doctor.schedule_add",
          targetType: "DoctorSchedule",
          targetId: created.id,
          meta: {
            doctorId: doctor.id,
            weekday: input.weekday,
            startTime: input.startTime,
            endTime: input.endTime,
          },
        },
      });

      return created;
    });

    return { success: true, shiftId: shift.id };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("P2002") || msg.includes("Unique constraint")) {
      throw new Error("SHIFT_ALREADY_EXISTS");
    }
    throw err;
  }
}

/**
 * Removes a weekly shift from a doctor's schedule.
 */
export async function removeDoctorScheduleShift(params: {
  clinicId: string;
  shiftId: string;
}) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);
  assertClinicAccess(actor, params.clinicId);

  const shift = await db.doctorSchedule.findUnique({
    where: { id: params.shiftId },
    include: { doctor: { select: { clinicId: true } } },
  });

  if (!shift || shift.doctor.clinicId !== params.clinicId) {
    throw new Error("SHIFT_NOT_FOUND");
  }

  await db.$transaction(async (tx) => {
    await tx.doctorSchedule.delete({ where: { id: shift.id } });

    await tx.auditLog.create({
      data: {
        clinicId: params.clinicId,
        actorId: actor.id,
        action: "doctor.schedule_delete",
        targetType: "DoctorSchedule",
        targetId: shift.id,
      },
    });
  });

  return { success: true };
}

/**
 * Blocks a date range as leave for a doctor so online slots are automatically suppressed.
 */
export async function addDoctorLeaveBlock(rawInput: unknown) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);
  const input = createDoctorLeaveSchema.parse(rawInput);

  assertClinicAccess(actor, input.clinicId);

  const doctor = await db.doctor.findUnique({
    where: { id: input.doctorId },
    select: { id: true, clinicId: true },
  });

  if (!doctor || doctor.clinicId !== input.clinicId) {
    throw new Error("DOCTOR_NOT_FOUND");
  }

  const startDate = new Date(`${input.startDate}T00:00:00Z`);
  const endDate = new Date(`${input.endDate}T00:00:00Z`);

  const leave = await db.$transaction(async (tx) => {
    const created = await tx.doctorLeave.create({
      data: {
        doctorId: doctor.id,
        startDate,
        endDate,
        reason: input.reason || null,
      },
    });

    await tx.auditLog.create({
      data: {
        clinicId: input.clinicId,
        actorId: actor.id,
        action: "doctor.leave_add",
        targetType: "DoctorLeave",
        targetId: created.id,
        meta: {
          doctorId: doctor.id,
          startDate: input.startDate,
          endDate: input.endDate,
        },
      },
    });

    return created;
  });

  return { success: true, leaveId: leave.id };
}

/**
 * Deletes an upcoming or active leave block for a doctor.
 */
export async function removeDoctorLeaveBlock(params: {
  clinicId: string;
  leaveId: string;
}) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);
  assertClinicAccess(actor, params.clinicId);

  const leave = await db.doctorLeave.findUnique({
    where: { id: params.leaveId },
    include: { doctor: { select: { clinicId: true } } },
  });

  if (!leave || leave.doctor.clinicId !== params.clinicId) {
    throw new Error("LEAVE_NOT_FOUND");
  }

  await db.$transaction(async (tx) => {
    await tx.doctorLeave.delete({ where: { id: leave.id } });

    await tx.auditLog.create({
      data: {
        clinicId: params.clinicId,
        actorId: actor.id,
        action: "doctor.leave_delete",
        targetType: "DoctorLeave",
        targetId: leave.id,
      },
    });
  });

  return { success: true };
}

/**
 * Records a consultation payment or refund in the clinic financial ledger.
 */
export async function recordAppointmentPayment(rawInput: unknown) {
  const actor = await requireActor([
    Role.CLINIC_ADMIN,
    Role.RECEPTIONIST,
    Role.SUPER_ADMIN,
  ]);
  const input = recordPaymentSchema.parse(rawInput);

  assertClinicAccess(actor, input.clinicId);

  const appt = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    select: { id: true, clinicId: true },
  });

  if (!appt || appt.clinicId !== input.clinicId) {
    throw new Error("APPOINTMENT_NOT_FOUND");
  }

  const payment = await db.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        clinicId: input.clinicId,
        appointmentId: appt.id,
        amount: input.amount,
        kind: input.kind as PaymentKind,
        method: input.method as PaymentMethod,
        receivedById: actor.id,
        note: input.note || null,
      },
    });

    await tx.auditLog.create({
      data: {
        clinicId: input.clinicId,
        actorId: actor.id,
        action:
          input.kind === "REFUND" ? "payment.refund" : "payment.collect",
        targetType: "Payment",
        targetId: created.id,
        meta: {
          appointmentId: appt.id,
          amount: input.amount,
          method: input.method,
        },
      },
    });

    return created;
  });

  return { success: true, paymentId: payment.id };
}