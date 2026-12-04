import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import { Icon } from "@/components/landing/Icon";
import {
  SuperPortal,
  type OutboxHealthSummary,
  type SerializedPlatformClinic,
} from "./super-portal";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

export default async function SuperAdminPage() {
  try {
    await requireActor(["SUPER_ADMIN"]);
  } catch {
    redirect("/login");
  }

  const [rawClinics, notifStats] = await Promise.all([
    db.clinic.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        city: true,
        timezone: true,
        isActive: true,
        publicBookingEnabled: true,
        createdAt: true,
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
      take: 100,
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
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Platform Control Plane Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                <Icon name="shield" className="h-3.5 w-3.5" />
                Multi-Tenant SaaS Control Plane
              </span>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                SUPER_ADMIN
              </span>
            </div>

            <h1
              className={`${serif} text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
            >
              MediAI Care — Platform Super-Admin
            </h1>
            <p className="text-xs text-slate-500">
              Onboard partner clinics, manage tenant status, and monitor daily
              Vercel Cron notification sweeps.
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
        <SuperPortal clinics={clinics} outbox={outbox} />
      </main>
    </div>
  );
}