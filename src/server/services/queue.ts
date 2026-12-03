import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  queueWalkInTokenNotice,
  queueTurnCalledNotice,
} from "@/server/services/notifications";
import { ApptStatus, ApptSource, Role } from "@prisma/client";
import { addMinutes } from "date-fns";

/**
 * Registers a walk-in patient, generates an atomic queue token number,
 * and queues a WhatsApp token receipt.
 */
export async function createWalkInToken(data: {
  doctorId: string;
  patientName: string;
  phone: string;
  reason?: string;
}) {
  const actor = await requireActor([Role.RECEPTIONIST, Role.CLINIC_ADMIN]);
  if (!actor.clinicId) throw new Error("CLINIC_ID_REQUIRED");

  const doctor = await db.doctor.findFirst({
    where: { id: data.doctorId, clinicId: actor.clinicId, isActive: true },
    include: {
      user: { select: { name: true } },
      clinic: { select: { name: true } },
    },
  });

  if (!doctor) throw new Error("DOCTOR_NOT_FOUND");

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const apptDate = new Date(`${todayStr}T00:00:00Z`);

  const result = await db.$transaction(async (tx) => {
    // 1. Atomic queue counter increment per doctor per day
    const counter = await tx.queueCounter.upsert({
      where: {
        doctorId_date: {
          doctorId: doctor.id,
          date: apptDate,
        },
      },
      update: { last: { increment: 1 } },
      create: {
        doctorId: doctor.id,
        date: apptDate,
        last: 1,
      },
    });

    const tokenNo = counter.last;

    // 2. Fetch or create patient record for this clinic
    let patient = await tx.patient.findFirst({
      where: { clinicId: actor.clinicId!, phone: data.phone },
    });

    if (!patient) {
      patient = await tx.patient.create({
        data: {
          clinicId: actor.clinicId!,
          name: data.patientName,
          phone: data.phone,
        },
      });
    }

    // 3. Create walk-in appointment
    const appointment = await tx.appointment.create({
      data: {
        clinicId: actor.clinicId!,
        doctorId: doctor.id,
        patientId: patient.id,
        startsAt: now,
        endsAt: addMinutes(now, doctor.slotMinutes),
        apptDate,
        status: ApptStatus.CHECKED_IN,
        source: ApptSource.WALK_IN,
        tokenNo,
        fee: doctor.fee,
        reason: data.reason || "Walk-in consultation",
        checkedInAt: now,
      },
      include: {
        patient: { select: { name: true, phone: true } },
        doctor: { select: { qualification: true } },
      },
    });

    return { appointment, tokenNo };
  });

  // 4. Queue WhatsApp token notification (non-blocking)
  await queueWalkInTokenNotice({
    appointmentId: result.appointment.id,
    clinicId: actor.clinicId,
    clinicName: doctor.clinic.name,
    doctorName: doctor.user.name,
    patientName: result.appointment.patient.name,
    patientPhone: result.appointment.patient.phone,
    tokenNo: result.tokenNo,
  });

  return {
    success: true,
    appointment: result.appointment,
    tokenNo: result.tokenNo,
  };
}

/**
 * Updates an appointment's queue status and notifies the patient when called to room.
 */
export async function updateQueueStatus(data: {
  appointmentId: string;
  status: ApptStatus;
}) {
  const actor = await requireActor([
    Role.RECEPTIONIST,
    Role.CLINIC_ADMIN,
    Role.DOCTOR,
  ]);

  const appt = await db.appointment.findUnique({
    where: { id: data.appointmentId },
  });

  if (!appt) throw new Error("APPOINTMENT_NOT_FOUND");
  if (actor.clinicId && appt.clinicId !== actor.clinicId) {
    throw new Error("FORBIDDEN_TENANT");
  }

  const updateData: Record<string, unknown> = { status: data.status };
  const now = new Date();

  if (data.status === ApptStatus.CHECKED_IN) {
    updateData.checkedInAt = now;
  } else if (data.status === ApptStatus.IN_PROGRESS) {
    updateData.startedAt = now;
  } else if (data.status === ApptStatus.COMPLETED) {
    updateData.completedAt = now;
  } else if (data.status === ApptStatus.NO_SHOW) {
    updateData.noShowAt = now;
  }

  const updated = await db.appointment.update({
    where: { id: appt.id },
    data: updateData,
    include: {
      patient: { select: { name: true, phone: true } },
      clinic: { select: { name: true } },
      doctor: {
        include: {
          user: { select: { name: true } },
        },
      },
    },
  });

  if (data.status === ApptStatus.IN_PROGRESS) {
    await queueTurnCalledNotice({
      appointmentId: updated.id,
      clinicId: updated.clinicId,
      clinicName: updated.clinic.name,
      doctorName: updated.doctor.user.name,
      patientName: updated.patient.name,
      patientPhone: updated.patient.phone,
      tokenNo: updated.tokenNo,
    });
  }

  return { success: true, appointment: updated };
}