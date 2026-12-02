import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  AdminWorkspace,
  type SerializedBillableAppt,
  type SerializedClinic,
  type SerializedDoctor,
  type SerializedPayment,
} from "./admin-workspace";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ clinicId?: string }>;
};

export default async function AdminPage({ searchParams }: PageProps) {
  let actor;
  try {
    actor = await requireActor(["CLINIC_ADMIN", "SUPER_ADMIN"]);
  } catch {
    redirect("/login");
  }

  const resolvedParams = await searchParams;

  const allClinics =
    actor.role === "SUPER_ADMIN"
      ? await db.clinic.findMany({
          select: { id: true, name: true, city: true },
          orderBy: { createdAt: "asc" },
        })
      : [];

  const targetClinicId =
    actor.role === "SUPER_ADMIN"
      ? resolvedParams.clinicId ?? actor.clinicId ?? allClinics[0]?.id ?? null
      : actor.clinicId;

  if (!targetClinicId) {
    return (
      <main className="mx-auto max-w-xl p-6 text-center">
        <p className="text-sm text-red-600">
          No clinic is assigned to your administrator account.
        </p>
      </main>
    );
  }

  const [clinicRow, doctorRows, recentAppts, paymentRows] = await Promise.all([
    db.clinic.findUnique({ where: { id: targetClinicId } }),
    db.doctor.findMany({
      where: { clinicId: targetClinicId },
      include: {
        user: { select: { name: true } },
        specialization: { select: { name: true } },
        schedules: {
          orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
        },
        leaves: {
          orderBy: { startDate: "desc" },
          take: 15,
        },
      },
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    }),
    db.appointment.findMany({
      where: {
        clinicId: targetClinicId,
        status: { not: "CANCELLED" },
      },
      include: {
        patient: { select: { name: true } },
        doctor: { include: { user: { select: { name: true } } } },
      },
      orderBy: { startsAt: "desc" },
      take: 40,
    }),
    db.payment.findMany({
      where: { clinicId: targetClinicId },
      include: {
        appointment: {
          include: {
            patient: { select: { name: true } },
            doctor: { include: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  if (!clinicRow) {
    redirect("/forbidden");
  }

  const clinic: SerializedClinic = {
    id: clinicRow.id,
    name: clinicRow.name,
    phone: clinicRow.phone ?? "",
    email: clinicRow.email ?? "",
    address: clinicRow.address ?? "",
    city: clinicRow.city ?? "",
    timezone: clinicRow.timezone,
    currency: clinicRow.currency,
    cancelWindowHrs: clinicRow.cancelWindowHrs,
    advanceBookingDays: clinicRow.advanceBookingDays,
    minLeadMinutes: clinicRow.minLeadMinutes,
    noShowGraceMinutes: clinicRow.noShowGraceMinutes,
    publicBookingEnabled: clinicRow.publicBookingEnabled,
  };

  const doctors: SerializedDoctor[] = doctorRows.map((d) => ({
    id: d.id,
    name: d.user.name,
    specialization: d.specialization.name,
    qualification: d.qualification,
    fee: d.fee,
    slotMinutes: d.slotMinutes,
    acceptsOnline: d.acceptsOnline,
    videoEnabled: d.videoEnabled,
    isActive: d.isActive,
    schedules: d.schedules.map((s) => ({
      id: s.id,
      weekday: s.weekday,
      startTime: s.startTime,
      endTime: s.endTime,
    })),
    leaves: d.leaves.map((lv) => ({
      id: lv.id,
      startDate: lv.startDate.toISOString().slice(0, 10),
      endDate: lv.endDate.toISOString().slice(0, 10),
      reason: lv.reason,
    })),
  }));

  const billableAppointments: SerializedBillableAppt[] = recentAppts.map((a) => ({
    id: a.id,
    label: `${a.apptDate.toISOString().slice(0, 10)} — ${a.patient.name} (${a.doctor.user.name})`,
    defaultFee: a.fee ?? 0,
  }));

  const payments: SerializedPayment[] = paymentRows.map((p) => ({
    id: p.id,
    amount: p.amount,
    kind: p.kind,
    method: p.method,
    note: p.note,
    patientName: p.appointment.patient.name,
    doctorName: p.appointment.doctor.user.name,
    createdAtIso: p.createdAt.toISOString(),
  }));

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Clinic Administration
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            {clinic.name} — Management Portal
          </h1>
          <p className="text-xs text-gray-500">
            Configure doctor shifts, leave blocks, fee collections, and booking policies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actor.role === "SUPER_ADMIN" && allClinics.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {allClinics.map((c) => (
                <Link
                  key={c.id}
                  href={`/admin?clinicId=${c.id}`}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    c.id === clinic.id
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {c.name}
                </Link>
              ))}
            </div>
          )}

          <Link
            href="/dashboard"
            className="rounded-lg border bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </header>

      <AdminWorkspace
        clinic={clinic}
        doctors={doctors}
        billableAppointments={billableAppointments}
        payments={payments}
      />
    </main>
  );
}