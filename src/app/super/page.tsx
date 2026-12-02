import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  SuperPortal,
  type OutboxHealthSummary,
  type SerializedPlatformClinic,
} from "./super-portal";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  try {
    await requireActor(["SUPER_ADMIN"]);
  } catch {
    redirect("/login");
  }

  const [rawClinics, notifStats] = await Promise.all([
    db.clinic.findMany({
      include: {
        _count: {
          select: {
            doctors: true,
            patients: true,
            appointments: true,
          },
        },
        users: {
          where: { role: "CLINIC_ADMIN" },
          select: { name: true, email: true },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.notification.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const clinics: SerializedPlatformClinic[] = rawClinics.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    city: c.city,
    timezone: c.timezone,
    isActive: c.isActive,
    publicBookingEnabled: c.publicBookingEnabled,
    doctorCount: c._count.doctors,
    patientCount: c._count.patients,
    appointmentCount: c._count.appointments,
    primaryAdminName: c.users[0]?.name ?? null,
    primaryAdminEmail: c.users[0]?.email ?? null,
    createdAtIso: c.createdAt.toISOString(),
  }));

  const outbox: OutboxHealthSummary = {
    queued: 0,
    sent: 0,
    failed: 0,
  };

  for (const row of notifStats) {
    if (row.status === "QUEUED") outbox.queued = row._count._all;
    if (row.status === "SENT") outbox.sent = row._count._all;
    if (row.status === "FAILED") outbox.failed = row._count._all;
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Multi-Tenant SaaS Control Plane
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            MediAI Care — Platform Super-Admin
          </h1>
          <p className="text-xs text-gray-500">
            Onboard partner clinics, manage tenant status, and monitor daily
            Vercel Cron notification sweeps.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="rounded-lg border bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
        >
          ← Back to Dashboard
        </Link>
      </header>

      <SuperPortal clinics={clinics} outbox={outbox} />
    </main>
  );
}