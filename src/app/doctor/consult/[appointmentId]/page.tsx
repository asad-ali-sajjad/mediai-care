import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import { Icon } from "@/components/landing/Icon";
import { ConsultForm } from "./consult-form";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

type PageProps = {
  params: Promise<{ appointmentId: string }>;
};

export default async function DoctorConsultPage({ params }: PageProps) {
  let actor;
  let resolvedParams: { appointmentId: string };

  try {
    [actor, resolvedParams] = await Promise.all([
      requireActor(["DOCTOR"]),
      params,
    ]);
  } catch {
    redirect("/login");
  }

  const { appointmentId } = resolvedParams;

  const [doctor, appt] = await Promise.all([
    db.doctor.findUnique({
      where: { userId: actor.id },
      select: { id: true, clinicId: true },
    }),
    db.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        doctorId: true,
        clinicId: true,
        patientId: true,
        status: true,
        reason: true,
        patient: {
          select: {
            name: true,
            phone: true,
          },
        },
        visit: {
          select: {
            diagnosisText: true,
            notes: true,
            advice: true,
            vitals: true,
          },
        },
      },
    }),
  ]);

  if (!doctor) {
    redirect("/forbidden");
  }

  if (!appt || appt.doctorId !== doctor.id || appt.clinicId !== doctor.clinicId) {
    notFound();
  }

  const [pastVisits, patientDocs] = await Promise.all([
    db.visit.findMany({
      where: {
        patientId: appt.patientId,
        clinicId: doctor.clinicId,
        appointmentId: { not: appt.id },
      },
      select: {
        id: true,
        diagnosisText: true,
        advice: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    db.clinicalDocument.findMany({
      where: {
        patientId: appt.patientId,
        clinicId: doctor.clinicId,
        deletedAt: null,
      },
      select: {
        id: true,
        fileName: true,
        type: true,
        sizeBytes: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  const rawVitals =
    appt.visit?.vitals &&
    typeof appt.visit.vitals === "object" &&
    !Array.isArray(appt.visit.vitals)
      ? (appt.visit.vitals as Record<string, string>)
      : {};

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Clinical Workspace Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                <Icon name="pulse" className="h-3.5 w-3.5" />
                Clinical Consultation Room
              </span>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Status: {appt.status.replace("_", " ")}
              </span>
            </div>

            <h1
              className={`${serif} text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
            >
              {appt.patient.name}
            </h1>

            <p className="flex items-center gap-3 text-xs text-slate-500">
              <span>
                Phone: <span className="font-mono">{appt.patient.phone}</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                •
              </span>
              <span>
                Appointment ID:{" "}
                <span className="font-mono">{appt.id.slice(0, 8)}</span>
              </span>
            </p>
          </div>

          <Link
            href="/dashboard"
            prefetch={true}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <span aria-hidden="true">←</span>
            Back to Schedule
          </Link>
        </div>
      </header>

      {/* Main Two-Column Consultation Layout */}
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ConsultForm
              appointmentId={appt.id}
              initialReason={appt.reason ?? ""}
              initialVisit={
                appt.visit
                  ? {
                      diagnosisText: appt.visit.diagnosisText ?? "",
                      notes: appt.visit.notes ?? "",
                      advice: appt.visit.advice ?? "",
                      vitals: rawVitals,
                    }
                  : null
              }
              documents={patientDocs.map((d) => ({
                id: d.id,
                fileName: d.fileName,
                type: d.type,
                sizeBytes: d.sizeBytes,
                createdAtIso: d.createdAt.toISOString(),
              }))}
            />
          </div>

          {/* Patient History Sidebar */}
          <aside className="space-y-4 lg:sticky lg:top-6 lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
                    <Icon name="file" className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Prior Clinic Visits
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Clinic-isolated patient history
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-800">
                  {pastVisits.length}
                </span>
              </div>

              {pastVisits.length === 0 ? (
                <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
                  <p className="text-xs font-medium text-slate-700">
                    No prior visits on record
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    This is the patient&apos;s first recorded consultation at this clinic.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {pastVisits.map((v) => (
                    <div
                      key={v.id}
                      className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 text-xs transition-colors hover:bg-white"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-slate-900">
                          {v.diagnosisText || "General Consultation"}
                        </p>
                        <span className="shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200">
                          {v.createdAt.toISOString().slice(0, 10)}
                        </span>
                      </div>
                      {v.advice && (
                        <p className="whitespace-pre-line border-t border-slate-200/80 pt-2 leading-relaxed text-slate-600">
                          {v.advice}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}