import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import { Icon } from "@/components/landing/Icon";
import {
  ReceptionBoard,
  type ReceptionAppt,
  type ReceptionDoctor,
  type QueueStatus,
} from "./reception-board";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

function getLocalDateKey(timeZone = "Asia/Karachi"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default async function ReceptionPage() {
  let actor;
  try {
    actor = await requireActor(["RECEPTIONIST", "CLINIC_ADMIN"]);
  } catch {
    redirect("/login");
  }

  if (!actor.clinicId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
            <Icon name="shield" className="h-5 w-5" />
          </div>
          <h1 className="mt-3 text-base font-semibold text-slate-900">
            No Active Clinic Linked
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Your staff account is not linked to an active clinic.
          </p>
        </div>
      </div>
    );
  }

  const clinic = await db.clinic.findUnique({
    where: { id: actor.clinicId },
    select: { name: true, city: true, timezone: true },
  });

  const tz = clinic?.timezone || "Asia/Karachi";
  const todayStr = getLocalDateKey(tz);
  const todayDate = new Date(`${todayStr}T00:00:00Z`);

  const [rawDoctors, rawAppointments] = await Promise.all([
    db.doctor.findMany({
      where: { clinicId: actor.clinicId, isActive: true },
      select: {
        id: true,
        fee: true,
        user: { select: { name: true } },
        specialization: { select: { name: true } },
      },
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    }),
    db.appointment.findMany({
      where: {
        clinicId: actor.clinicId,
        apptDate: todayDate,
      },
      select: {
        id: true,
        doctorId: true,
        startsAt: true,
        status: true,
        source: true,
        tokenNo: true,
        reason: true,
        patient: { select: { name: true, phone: true } },
        doctor: {
          select: {
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ tokenNo: "asc" }, { startsAt: "asc" }],
      take: 250,
    }),
  ]);

  const doctors: ReceptionDoctor[] = rawDoctors.map((d) => ({
    id: d.id,
    name: d.user.name,
    specialization: d.specialization.name,
    fee: d.fee,
  }));

  const appointments: ReceptionAppt[] = rawAppointments.map((a) => ({
    id: a.id,
    doctorId: a.doctorId,
    doctorName: a.doctor.user.name,
    patientName: a.patient.name,
    patientPhone: a.patient.phone,
    startsAtIso: a.startsAt.toISOString(),
    status: a.status as QueueStatus,
    source: a.source,
    tokenNo: a.tokenNo,
    reason: a.reason,
  }));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Front Desk Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                <Icon name="pulse" className="h-3.5 w-3.5" />
                Front Desk Operations
              </span>
              {clinic?.city && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {clinic.city}
                </span>
              )}
            </div>

            <h1
              className={`${serif} text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
            >
              {clinic?.name ?? "Clinic"} — Reception Desk
            </h1>

            <p className="flex items-center gap-2 text-xs text-slate-500">
              <Icon name="calendar" className="h-3.5 w-3.5 text-teal-700" />
              <span>
                Queue Date:{" "}
                <strong className="font-mono font-semibold text-slate-700">
                  {todayStr}
                </strong>
              </span>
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
        <ReceptionBoard doctors={doctors} appointments={appointments} />
      </main>
    </div>
  );
}