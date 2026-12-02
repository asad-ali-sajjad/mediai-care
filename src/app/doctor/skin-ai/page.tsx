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
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Explainable Dermatology AI
          </span>
          <h1 className="mt-1 font-serif-editorial text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Skin-Lesion Screening & Clinician Review
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Calibrated triage with quality gates, abstention thresholds, and
            human-in-the-loop sign-off.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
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