import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import { Icon } from "@/components/landing/Icon";
import {
  SkinStudio,
  type ClinicPatientOption,
  type SerializedAssessment,
} from "./skin-studio";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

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
      select: {
        id: true,
        status: true,
        riskBand: true,
        topClass: true,
        confidence: true,
        entropy: true,
        probabilities: true,
        metadata: true,
        qualityInfo: true,
        latencyMs: true,
        createdAt: true,
        patient: { select: { name: true, phone: true } },
        reviews: {
          select: {
            id: true,
            decision: true,
            comments: true,
            reviewedAt: true,
            doctor: {
              select: {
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
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
              <Icon name="eye" className="h-3.5 w-3.5" />
              Explainable Dermatology AI
            </span>
            <h1
              className={`${serif} text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
            >
              Skin-Lesion Screening &amp; Clinician Review
            </h1>
            <p className="text-xs text-slate-500">
              Calibrated triage with quality gates, abstention thresholds, and
              human-in-the-loop sign-off.
            </p>
          </div>

          <Link
            href="/dashboard"
            prefetch={true}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <span aria-hidden="true">←</span>
            Back to Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <SkinStudio
          patients={patients}
          assessments={assessments}
          canSignOff={actor.role === "DOCTOR"}
        />
      </main>
    </div>
  );
}