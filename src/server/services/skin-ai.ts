import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  runSkinScreeningSchema,
  submitClinicianReviewSchema,
} from "@/lib/validators/skin-ai";
import {
  assessSkinLesionImage,
  MODEL_THRESHOLDS,
} from "@/lib/ai/skin-client";
import {
  buildVaultStoragePath,
  computeSha256,
  uploadToPrivateVault,
} from "@/lib/storage";
import {
  AssessStatus,
  DocType,
  Prisma,
  ReviewDecision,
  RiskBand,
  Role,
} from "@prisma/client";

/**
 * Runs end-to-end skin lesion screening:
 * 1. Verifies actor & tenant isolation
 * 2. Stores lesion image in private vault & creates ClinicalDocument
 * 3. Logs patient ConsentRecord ("skin_analysis")
 * 4. Executes AI inference + abstention/quality gates
 * 5. Persists SkinAssessment & immutable AuditLog
 */
export async function runSkinLesionScreening(params: {
  clinicId: string;
  patientId: string;
  appointmentId?: string;
  anatomicalSite: string;
  patientAge?: number;
  patientSex?: "MALE" | "FEMALE" | "OTHER";
  consentGranted: boolean;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}) {
  const actor = await requireActor([Role.DOCTOR, Role.CLINIC_ADMIN]);

  const input = runSkinScreeningSchema.parse({
    clinicId: params.clinicId,
    patientId: params.patientId,
    appointmentId: params.appointmentId || undefined,
    anatomicalSite: params.anatomicalSite,
    patientAge: params.patientAge,
    patientSex: params.patientSex,
    consentGranted: params.consentGranted,
    fileName: params.fileName,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.byteLength,
  });

  if (actor.clinicId && actor.clinicId !== input.clinicId) {
    throw new Error("TENANT_FORBIDDEN");
  }

  const patient = await db.patient.findFirst({
    where: {
      id: input.patientId,
      clinicId: input.clinicId,
      deletedAt: null,
    },
    select: { id: true, name: true },
  });

  if (!patient) {
    throw new Error("PATIENT_NOT_FOUND");
  }

  const imageHash = computeSha256(params.buffer);
  const storagePath = buildVaultStoragePath({
    clinicId: input.clinicId,
    patientId: patient.id,
    fileName: input.fileName,
  });

  const uploadRes = await uploadToPrivateVault({
    storagePath,
    buffer: params.buffer,
    mimeType: input.mimeType,
  });

  if (!uploadRes.ok) {
    throw new Error(uploadRes.error ?? "VAULT_UPLOAD_FAILED");
  }

  // Run AI screening (FastAPI sidecar or deterministic calibrated sandbox)
  const inference = await assessSkinLesionImage({
    buffer: params.buffer,
    fileName: input.fileName,
    mimeType: input.mimeType,
    imageHash,
    anatomicalSite: input.anatomicalSite,
    patientAge: input.patientAge,
    patientSex: input.patientSex,
  });

  // Safely find or register ModelVersion without violating single-active partial index
  let modelVersion = await db.modelVersion.findUnique({
    where: {
      name_version: {
        name: inference.modelName,
        version: inference.modelVersion,
      },
    },
  });

  if (!modelVersion) {
    const existingActive = await db.modelVersion.findFirst({
      where: { isActive: true },
      select: { id: true },
    });

    modelVersion = await db.modelVersion.create({
      data: {
        name: inference.modelName,
        version: inference.modelVersion,
        checksum: inference.modelChecksum,
        thresholds: MODEL_THRESHOLDS,
        isActive: !existingActive,
      },
    });
  }

  const probabilitiesJson: Prisma.InputJsonObject | typeof Prisma.JsonNull =
    inference.probabilities
      ? (inference.probabilities as unknown as Prisma.InputJsonObject)
      : Prisma.JsonNull;

  const qualityJson: Prisma.InputJsonObject = {
    blurScore: inference.qualityInfo.blurScore,
    brightnessScore: inference.qualityInfo.brightnessScore,
    minResolutionOk: inference.qualityInfo.minResolutionOk,
    ...(inference.qualityInfo.reason
      ? { reason: inference.qualityInfo.reason }
      : {}),
  };

  const assessment = await db.$transaction(async (tx) => {
    // 1. Record explicit patient consent
    await tx.consentRecord.create({
      data: {
        clinicId: input.clinicId,
        patientId: patient.id,
        purpose: "skin_analysis",
        version: "1.0",
      },
    });

    // 2. Register image inside private ClinicalDocument vault for signed-URL viewing
    const clinicalDoc = await tx.clinicalDocument.create({
      data: {
        clinicId: input.clinicId,
        patientId: patient.id,
        type: DocType.SKIN_IMAGE,
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        storagePath,
        checksum: imageHash,
        uploadedById: actor.id,
      },
    });

    const metadataJson: Prisma.InputJsonObject = {
      anatomicalSite: input.anatomicalSite,
      documentId: clinicalDoc.id,
      sandbox: inference.sandbox,
      ...(typeof input.patientAge === "number"
        ? { age: input.patientAge }
        : {}),
      ...(input.patientSex ? { sex: input.patientSex } : {}),
    };

    // 3. Persist SkinAssessment record
    const createdAssessment = await tx.skinAssessment.create({
      data: {
        clinicId: input.clinicId,
        patientId: patient.id,
        appointmentId: input.appointmentId ?? null,
        modelVersionId: modelVersion.id,
        createdById: actor.id,
        imagePath: storagePath,
        imageHash,
        qualityPassed: inference.qualityPassed,
        qualityInfo: qualityJson,
        probabilities: probabilitiesJson,
        topClass: inference.topClass,
        confidence: inference.confidence,
        entropy: inference.entropy,
        riskBand: (inference.riskBand as RiskBand | null) ?? null,
        status: inference.status as AssessStatus,
        metadata: metadataJson,
        latencyMs: inference.latencyMs,
      },
    });

    // 4. Write immutable audit trail
    await tx.auditLog.create({
      data: {
        clinicId: input.clinicId,
        actorId: actor.id,
        action: "skin_ai.assess",
        targetType: "SkinAssessment",
        targetId: createdAssessment.id,
        meta: {
          patientId: patient.id,
          status: inference.status,
          riskBand: inference.riskBand,
          topClass: inference.topClass,
        },
      },
    });

    return createdAssessment;
  });

  return {
    success: true,
    assessmentId: assessment.id,
    status: assessment.status,
    riskBand: assessment.riskBand,
  };
}

/**
 * Records a licensed doctor's clinical review decision on a SkinAssessment.
 */
export async function submitClinicianSkinReview(rawInput: unknown) {
  const actor = await requireActor([Role.DOCTOR]);
  const input = submitClinicianReviewSchema.parse(rawInput);

  const doctor = await db.doctor.findUnique({
    where: { userId: actor.id },
    select: { id: true, clinicId: true },
  });

  if (!doctor) {
    throw new Error("DOCTOR_PROFILE_NOT_FOUND");
  }

  const assessment = await db.skinAssessment.findUnique({
    where: { id: input.assessmentId },
    select: { id: true, clinicId: true },
  });

  if (!assessment || assessment.clinicId !== doctor.clinicId) {
    throw new Error("ASSESSMENT_FORBIDDEN");
  }

  const review = await db.$transaction(async (tx) => {
    const createdReview = await tx.clinicianReview.create({
      data: {
        assessmentId: assessment.id,
        doctorId: doctor.id,
        decision: input.decision as ReviewDecision,
        comments: input.comments || null,
      },
    });

    await tx.auditLog.create({
      data: {
        clinicId: doctor.clinicId,
        actorId: actor.id,
        action: "skin_ai.review",
        targetType: "ClinicianReview",
        targetId: createdReview.id,
        meta: {
          assessmentId: assessment.id,
          decision: input.decision,
        },
      },
    });

    return createdReview;
  });

  return { success: true, reviewId: review.id };
}