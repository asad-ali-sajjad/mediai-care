import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  saveClinicalNoteSchema,
  uploadDocumentMetaSchema,
  type MedicationItemInput,
} from "@/lib/validators/clinical";
import {
  buildVaultStoragePath,
  computeSha256,
  createSignedVaultUrl,
  uploadToPrivateVault,
} from "@/lib/storage";
import { ApptStatus, DocType, FollowUpStatus, Prisma, Role } from "@prisma/client";
import { addDays } from "date-fns";

function formatPrescriptionAdvice(
  medications: MedicationItemInput[],
  extraAdvice?: string
): string {
  const lines: string[] = [];

  if (medications.length > 0) {
    lines.push("Rx Medications:");
    medications.forEach((m, idx) => {
      const note = m.instructions ? ` (${m.instructions})` : "";
      lines.push(
        `${idx + 1}. ${m.name} — ${m.dosage} | ${m.frequency} for ${m.durationDays} days${note}`
      );
    });
  }

  if (extraAdvice && extraAdvice.trim().length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push(`Doctor Advice: ${extraAdvice.trim()}`);
  }

  return lines.join("\n");
}

/**
 * Creates or updates a doctor-authored Visit note, diagnosis, prescription advice,
 * optional follow-up reminder, and optionally completes the appointment.
 */
export async function saveDoctorVisitRecord(rawInput: unknown) {
  const actor = await requireActor([Role.DOCTOR]);
  const input = saveClinicalNoteSchema.parse(rawInput);

  const doctor = await db.doctor.findUnique({
    where: { userId: actor.id },
    select: { id: true, clinicId: true },
  });

  if (!doctor) {
    throw new Error("DOCTOR_PROFILE_NOT_FOUND");
  }

  const appt = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    select: {
      id: true,
      clinicId: true,
      doctorId: true,
      patientId: true,
      status: true,
      startedAt: true,
    },
  });

  if (!appt || appt.doctorId !== doctor.id || appt.clinicId !== doctor.clinicId) {
    throw new Error("APPOINTMENT_FORBIDDEN");
  }

  const combinedNotes = [
    `Chief Complaint: ${input.chiefComplaint}`,
    input.clinicalNotes ? `\nClinical Observations:\n${input.clinicalNotes}` : "",
  ]
    .join("")
    .trim();

  const formattedAdvice = formatPrescriptionAdvice(
    input.medications,
    input.advice
  );

  const vitalsJson: Prisma.InputJsonObject | typeof Prisma.JsonNull =
    input.vitals && Object.values(input.vitals).some((v) => Boolean(v?.trim()))
      ? {
          ...(input.vitals.bloodPressure
            ? { bloodPressure: input.vitals.bloodPressure }
            : {}),
          ...(input.vitals.temperatureF
            ? { temperatureF: input.vitals.temperatureF }
            : {}),
          ...(input.vitals.pulseBpm ? { pulseBpm: input.vitals.pulseBpm } : {}),
          ...(input.vitals.weightKg ? { weightKg: input.vitals.weightKg } : {}),
        }
      : Prisma.JsonNull;

  const visit = await db.$transaction(async (tx) => {
    const savedVisit = await tx.visit.upsert({
      where: { appointmentId: appt.id },
      create: {
        clinicId: appt.clinicId,
        appointmentId: appt.id,
        patientId: appt.patientId,
        doctorId: doctor.id,
        notes: combinedNotes,
        diagnosisText: input.diagnosisText,
        advice: formattedAdvice || null,
        vitals: vitalsJson,
      },
      update: {
        notes: combinedNotes,
        diagnosisText: input.diagnosisText,
        advice: formattedAdvice || null,
        vitals: vitalsJson,
      },
    });

    if (input.followUpDays) {
      const dueDate = new Date(
        `${addDays(new Date(), input.followUpDays).toISOString().slice(0, 10)}T00:00:00Z`
      );

      await tx.followUp.create({
        data: {
          clinicId: appt.clinicId,
          visitId: savedVisit.id,
          patientId: appt.patientId,
          dueDate,
          status: FollowUpStatus.OPEN,
          note: `Follow-up for ${input.diagnosisText}`,
        },
      });
    }

    if (input.completeVisit && appt.status !== ApptStatus.COMPLETED) {
      const now = new Date();
      await tx.appointment.update({
        where: { id: appt.id },
        data: {
          status: ApptStatus.COMPLETED,
          startedAt: appt.startedAt ?? now,
          completedAt: now,
        },
      });
    } else if (
      appt.status === ApptStatus.BOOKED ||
      appt.status === ApptStatus.CHECKED_IN
    ) {
      await tx.appointment.update({
        where: { id: appt.id },
        data: {
          status: ApptStatus.IN_PROGRESS,
          startedAt: appt.startedAt ?? new Date(),
        },
      });
    }

    await tx.auditLog.create({
      data: {
        clinicId: appt.clinicId,
        actorId: actor.id,
        action: input.completeVisit ? "visit.complete" : "visit.upsert",
        targetType: "Visit",
        targetId: savedVisit.id,
        meta: { appointmentId: appt.id },
      },
    });

    return savedVisit;
  });

  return { success: true, visitId: visit.id };
}

/**
 * Uploads a medical file to the private vault and creates a ClinicalDocument record.
 */
export async function attachClinicalDocument(params: {
  appointmentId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  type: DocType;
}) {
  const actor = await requireActor([
    Role.DOCTOR,
    Role.CLINIC_ADMIN,
    Role.RECEPTIONIST,
  ]);

  const meta = uploadDocumentMetaSchema.parse({
    appointmentId: params.appointmentId,
    fileName: params.fileName,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.byteLength,
    type: params.type,
  });

  const appt = await db.appointment.findUnique({
    where: { id: meta.appointmentId },
    include: { visit: { select: { id: true } } },
  });

  if (!appt) {
    throw new Error("APPOINTMENT_NOT_FOUND");
  }

  if (actor.clinicId && appt.clinicId !== actor.clinicId) {
    throw new Error("TENANT_FORBIDDEN");
  }

  const checksum = computeSha256(params.buffer);
  const storagePath = buildVaultStoragePath({
    clinicId: appt.clinicId,
    patientId: appt.patientId,
    fileName: meta.fileName,
  });

  const uploadRes = await uploadToPrivateVault({
    storagePath,
    buffer: params.buffer,
    mimeType: meta.mimeType,
  });

  if (!uploadRes.ok) {
    throw new Error(uploadRes.error ?? "VAULT_UPLOAD_FAILED");
  }

  const doc = await db.clinicalDocument.create({
    data: {
      clinicId: appt.clinicId,
      patientId: appt.patientId,
      visitId: appt.visit?.id ?? null,
      type: meta.type,
      fileName: meta.fileName,
      mimeType: meta.mimeType,
      sizeBytes: meta.sizeBytes,
      storagePath,
      checksum,
      uploadedById: actor.id,
    },
  });

  await db.auditLog.create({
    data: {
      clinicId: appt.clinicId,
      actorId: actor.id,
      action: "document.upload",
      targetType: "ClinicalDocument",
      targetId: doc.id,
      meta: { fileName: doc.fileName, type: doc.type },
    },
  });

  return { success: true, document: doc };
}

/**
 * Authorizes access and issues a 5-minute signed URL for a ClinicalDocument.
 */
export async function getAuthorizedDocumentUrl(documentId: string) {
  const actor = await requireActor([
    Role.DOCTOR,
    Role.CLINIC_ADMIN,
    Role.RECEPTIONIST,
    Role.PATIENT,
  ]);

  const doc = await db.clinicalDocument.findUnique({
    where: { id: documentId },
    include: {
      patient: { select: { userId: true } },
    },
  });

  if (!doc || doc.deletedAt) {
    throw new Error("DOCUMENT_NOT_FOUND");
  }

  const isOwningPatient =
    actor.role === Role.PATIENT && doc.patient.userId === actor.id;
  const isClinicStaff =
    actor.role !== Role.PATIENT && actor.clinicId === doc.clinicId;

  if (!isOwningPatient && !isClinicStaff) {
    throw new Error("DOCUMENT_ACCESS_DENIED");
  }

  const signed = await createSignedVaultUrl(doc.storagePath, 300);
  if (!signed.ok) {
    throw new Error(signed.error ?? "FAILED_TO_SIGN_URL");
  }

  await db.auditLog.create({
    data: {
      clinicId: doc.clinicId,
      actorId: actor.id,
      action: "document.view",
      targetType: "ClinicalDocument",
      targetId: doc.id,
    },
  });

  return {
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    storagePath: doc.storagePath,
    signedUrl: signed.signedUrl,
    sandbox: signed.sandbox ?? false,
  };
}