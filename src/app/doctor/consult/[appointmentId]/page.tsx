import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import { ConsultForm } from "./consult-form";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ appointmentId: string }>;
};

export default async function DoctorConsultPage({ params }: PageProps) {
  const { appointmentId } = await params;

  let actor;
  try {
    actor = await requireActor(["DOCTOR"]);
  } catch {
    redirect("/login");
  }

  const doctor = await db.doctor.findUnique({
    where: { userId: actor.id },
    select: { id: true, clinicId: true },
  });

  if (!doctor) {
    redirect("/forbidden");
  }

  const appt = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      patient: true,
      visit: true,
    },
  });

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
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    db.clinicalDocument.findMany({
      where: {
        patientId: appt.patientId,
        clinicId: doctor.clinicId,
        deletedAt: null,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const rawVitals =
    appt.visit?.vitals &&
    typeof appt.visit.vitals === "object" &&
    !Array.isArray(appt.visit.vitals)
      ? (appt.visit.vitals as Record<string, string>)
      : {};

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Clinical Consultation Room
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            {appt.patient.name}
          </h1>
          <p className="text-xs text-gray-500">
            📞 {appt.patient.phone} • Status:{" "}
            <strong className="text-gray-800">{appt.status}</strong>
          </p>
        </div>

        <Link
          href="/dashboard"
          className="rounded-lg border bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
        >
          ← Back to Schedule
        </Link>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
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
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border bg-gray-50 p-4">
            <h2 className="text-sm font-bold text-gray-900">
              📚 Prior Clinic Visits ({pastVisits.length})
            </h2>

            {pastVisits.length === 0 ? (
              <p className="mt-2 text-xs text-gray-500">
                First recorded visit for this patient at this clinic.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {pastVisits.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-lg border bg-white p-3 text-xs space-y-1"
                  >
                    <p className="font-bold text-gray-900">
                      {v.diagnosisText || "Consultation"}
                    </p>
                    <p className="text-gray-500">
                      {v.createdAt.toISOString().slice(0, 10)}
                    </p>
                    {v.advice && (
                      <p className="whitespace-pre-line text-gray-700 pt-1 border-t">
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
  );
}