import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import { Icon } from "@/components/landing/Icon";
import {
  AdminWorkspace,
  type SerializedBillableAppt,
  type SerializedClinic,
  type SerializedDoctor,
  type SerializedPayment,
} from "./admin-workspace";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

type PageProps = {
  searchParams: Promise<{ clinicId?: string }>;
};

export default async function AdminPage({ searchParams }: PageProps) {
  let actor;
  let resolvedParams: { clinicId?: string };

  try {
    [actor, resolvedParams] = await Promise.all([
      requireActor(["CLINIC_ADMIN", "SUPER_ADMIN"]),
      searchParams,
    ]);
  } catch {
    redirect("/login");
  }

  const allClinicsPromise =
    actor.role === "SUPER_ADMIN"
      ? db.clinic.findMany({
          select: { id: true, name: true, city: true },
          orderBy: { createdAt: "asc" },
          take: 100,
        })
      : Promise.resolve([]);

  let targetClinicId =
    actor.role === "SUPER_ADMIN"
      ? resolvedParams.clinicId ?? actor.clinicId ?? null
      : actor.clinicId;

  let allClinics: Array<{ id: string; name: string; city: string | null }> = [];
  if (!targetClinicId && actor.role === "SUPER_ADMIN") {
    allClinics = await allClinicsPromise;
    targetClinicId = allClinics[0]?.id ?? null;
  }

  if (!targetClinicId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
            <Icon name="shield" className="h-5 w-5" />
          </div>
          <h1 className="mt-3 text-base font-semibold text-slate-900">
            No Clinic Assigned
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            No clinic is assigned to your administrator account.
          </p>
        </div>
      </div>
    );
  }

  const [resolvedClinics, clinicRow, doctorRows, recentAppts, paymentRows] =
    await Promise.all([
      allClinicsPromise,
      db.clinic.findUnique({
        where: { id: targetClinicId },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          address: true,
          city: true,
          timezone: true,
          currency: true,
          cancelWindowHrs: true,
          advanceBookingDays: true,
          minLeadMinutes: true,
          noShowGraceMinutes: true,
          publicBookingEnabled: true,
        },
      }),
      db.doctor.findMany({
        where: { clinicId: targetClinicId },
        select: {
          id: true,
          qualification: true,
          fee: true,
          slotMinutes: true,
          acceptsOnline: true,
          videoEnabled: true,
          isActive: true,
          user: { select: { name: true } },
          specialization: { select: { name: true } },
          schedules: {
            select: {
              id: true,
              weekday: true,
              startTime: true,
              endTime: true,
            },
            orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
          },
          leaves: {
            select: {
              id: true,
              startDate: true,
              endDate: true,
              reason: true,
            },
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
        select: {
          id: true,
          apptDate: true,
          fee: true,
          patient: { select: { name: true } },
          doctor: { select: { user: { select: { name: true } } } },
        },
        orderBy: { startsAt: "desc" },
        take: 40,
      }),
      db.payment.findMany({
        where: { clinicId: targetClinicId },
        select: {
          id: true,
          amount: true,
          kind: true,
          method: true,
          note: true,
          createdAt: true,
          appointment: {
            select: {
              patient: { select: { name: true } },
              doctor: { select: { user: { select: { name: true } } } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

  allClinics = resolvedClinics;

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
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Administration Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                <Icon name="shield" className="h-3.5 w-3.5" />
                Clinic Administration
              </span>
              {clinic.city && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {clinic.city}
                </span>
              )}
            </div>

            <h1
              className={`${serif} text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
            >
              {clinic.name} — Management Portal
            </h1>
            <p className="text-xs text-slate-500">
              Configure doctor shifts, leave blocks, fee collections, and booking policies.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {actor.role === "SUPER_ADMIN" && allClinics.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
                {allClinics.map((c) => (
                  <Link
                    key={c.id}
                    href={`/admin?clinicId=${c.id}`}
                    prefetch={true}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      c.id === clinic.id
                        ? "bg-teal-800 text-white shadow-sm"
                        : "text-slate-600 hover:bg-white hover:text-slate-900"
                    }`}
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            )}

            <Link
              href="/dashboard"
              prefetch={true}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <span aria-hidden="true">←</span>
              Back to Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <AdminWorkspace
          clinic={clinic}
          doctors={doctors}
          billableAppointments={billableAppointments}
          payments={payments}
        />
      </main>
    </div>
  );
}