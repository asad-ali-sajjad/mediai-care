import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  ReceptionBoard,
  type ReceptionAppt,
  type ReceptionDoctor,
  type QueueStatus,
} from "./reception-board";

export const dynamic = "force-dynamic";

export default async function ReceptionPage() {
  let actor;
  try {
    actor = await requireActor(["RECEPTIONIST", "CLINIC_ADMIN"]);
  } catch {
    redirect("/login");
  }

  if (!actor.clinicId) {
    return (
      <main className="mx-auto max-w-xl p-6 text-center">
        <p className="text-sm text-red-600">
          Your staff account is not linked to an active clinic.
        </p>
      </main>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayDate = new Date(`${todayStr}T00:00:00Z`);

  const [clinic, rawDoctors, rawAppointments] = await Promise.all([
    db.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { name: true, city: true },
    }),
    db.doctor.findMany({
      where: { clinicId: actor.clinicId, isActive: true },
      include: {
        user: { select: { name: true } },
        specialization: { select: { name: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.appointment.findMany({
      where: {
        clinicId: actor.clinicId,
        apptDate: todayDate,
      },
      include: {
        patient: { select: { name: true, phone: true } },
        doctor: {
          include: {
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ tokenNo: "asc" }, { startsAt: "asc" }],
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
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Front Desk Operations
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            {clinic?.name ?? "Clinic"} — Reception Desk
          </h1>
          <p className="text-xs text-gray-500">
            📅 Today: {todayStr} • {clinic?.city}
          </p>
        </div>

        <Link
          href="/dashboard"
          className="rounded-lg border bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
        >
          ← Back to Dashboard
        </Link>
      </header>

      <ReceptionBoard doctors={doctors} appointments={appointments} />
    </main>
  );
}