import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  SkinStudio,
  type ClinicPatientOption,
  type SerializedAssessment,
} from "./skin-studio";

export const dynamic = "force-dynamic";

export default async function SkinAiPage() {
  let actor;
  try {
    actor = await requireActor(["DOCTOR", "CLINIC_ADMIN"]);
  } catch {
    redirect("/login");
  }

  if (!actor.clinicId) {
    redirect("/forbidden");
  }

  const [rawPatients, rawAssessments] = await Promise.all([
    db.patient.findMany({
      where: { clinicId: actor.clinicId, deletedAt: null },
      select: { id: true, name: true, phone: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.skinAssessment.findMany({
      where: { clinicId: actor.clinicId },
      include: {
        patient: { select: { name: true, phone: true } },
        reviews: {
          include: {
            doctor: {
              include: {
                user: { select: { name: true } },
              },
            },
          },
          orderBy: { reviewedAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  const patients: ClinicPatientOption[] = rawPatients.map((p) => ({
    id: p.id,
    name: p.name,
    phone: p.phone,
  }));

  const assessments: SerializedAssessment[] = rawAssessments.map((a) => {
    const meta =
      a.metadata && typeof a.metadata === "object" && !Array.isArray(a.metadata)
        ? (a.metadata as Record<string, unknown>)
        : {};
    const qInfo =
      a.qualityInfo &&
      typeof a.qualityInfo === "object" &&
      !Array.isArray(a.qualityInfo)
        ? (a.qualityInfo as Record<string, unknown>)
        : {};
    const probs =
      a.probabilities &&
      typeof a.probabilities === "object" &&
      !Array.isArray(a.probabilities)
        ? (a.probabilities as Record<string, number>)
        : null;

    return {
      id: a.id,
      patientName: a.patient.name,
      patientPhone: a.patient.phone,
      status: a.status,
      riskBand: a.riskBand,
      topClass: a.topClass,
      confidence: a.confidence,
      entropy: a.entropy,
      probabilities: probs,
      anatomicalSite:
        typeof meta.anatomicalSite === "string"
          ? meta.anatomicalSite
          : "Unspecified",
      documentId:
        typeof meta.documentId === "string" ? meta.documentId : null,
      qualityReason:
        typeof qInfo.reason === "string" ? qInfo.reason : null,
      latencyMs: a.latencyMs,
      createdAtIso: a.createdAt.toISOString(),
      reviews: a.reviews.map((r) => ({
        id: r.id,
        decision: r.decision,
        comments: r.comments,
        doctorName: r.doctor.user.name,
        reviewedAtIso: r.reviewedAt.toISOString(),
      })),
    };
  });

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Explainable Dermatology AI
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            Skin-Lesion Screening & Clinician Review
          </h1>
          <p className="text-xs text-gray-500">
            Calibrated triage with quality gates, abstention thresholds, and
            human-in-the-loop sign-off.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="rounded-lg border bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
        >
          ← Back to Dashboard
        </Link>
      </header>

      <SkinStudio
        patients={patients}
        assessments={assessments}
        canSignOff={actor.role === "DOCTOR"}
      />
    </main>
  );
}