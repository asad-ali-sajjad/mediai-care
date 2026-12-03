import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db";
import { Icon, type IconName } from "@/components/landing/Icon";
import { PatientView } from "./patient-view";
import { DoctorView } from "./doctor-view";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

type RoleTheme = {
  portalTitle: string;
  subtitle: string;
  roleLabel: string;
  icon: IconName;
  topBarClass: string;
  headerBgClass: string;
  badgeClass: string;
  avatarClass: string;
  cardBorderClass: string;
};

const ROLE_THEMES: Record<string, RoleTheme> = {
  PATIENT: {
    portalTitle: "Patient Health Portal",
    subtitle: "Your personal appointments, prescriptions, and clinical records",
    roleLabel: "PATIENT ACCOUNT",
    icon: "user",
    topBarClass: "bg-teal-700",
    headerBgClass: "bg-gradient-to-r from-teal-50/80 via-white to-white",
    badgeClass: "border-teal-200 bg-teal-100/80 text-teal-900",
    avatarClass: "bg-teal-800 text-white",
    cardBorderClass: "border-teal-200/80 bg-white",
  },
  RECEPTIONIST: {
    portalTitle: "Reception Front Desk",
    subtitle: "Walk-in token counter, check-ins, and live waiting room queue",
    roleLabel: "RECEPTION DESK",
    icon: "clipboard",
    topBarClass: "bg-amber-500",
    headerBgClass: "bg-gradient-to-r from-amber-50/90 via-white to-white",
    badgeClass: "border-amber-300 bg-amber-100/80 text-amber-950",
    avatarClass: "bg-amber-600 text-white",
    cardBorderClass: "border-amber-200/90 bg-white",
  },
  DOCTOR: {
    portalTitle: "Clinician Workspace",
    subtitle: "Daily consultation schedule, patient notes, and AI review queue",
    roleLabel: "ATTENDING CLINICIAN",
    icon: "pulse",
    topBarClass: "bg-sky-700",
    headerBgClass: "bg-gradient-to-r from-sky-50/90 via-white to-white",
    badgeClass: "border-sky-200 bg-sky-100/80 text-sky-900",
    avatarClass: "bg-sky-800 text-white",
    cardBorderClass: "border-sky-200/80 bg-white",
  },
  CLINIC_ADMIN: {
    portalTitle: "Clinic Administration",
    subtitle: "Doctor schedules, fee ledger, booking rules, and clinical protocols",
    roleLabel: "CLINIC ADMIN",
    icon: "shield",
    topBarClass: "bg-slate-900",
    headerBgClass: "bg-gradient-to-r from-slate-100 via-white to-white",
    badgeClass: "border-slate-300 bg-slate-200/80 text-slate-900",
    avatarClass: "bg-slate-900 text-white",
    cardBorderClass: "border-slate-300 bg-white",
  },
  SUPER_ADMIN: {
    portalTitle: "Platform Control Plane",
    subtitle: "Multi-tenant clinic governance, onboarding, and outbox monitoring",
    roleLabel: "SUPER ADMIN",
    icon: "lock",
    topBarClass: "bg-violet-800",
    headerBgClass: "bg-gradient-to-r from-violet-50/90 via-white to-white",
    badgeClass: "border-violet-200 bg-violet-100/80 text-violet-950",
    avatarClass: "bg-violet-800 text-white",
    cardBorderClass: "border-violet-200/80 bg-white",
  },
};

function getInitials(name?: string | null): string {
  if (!name) return "MC";
  const parts = name
    .replace(/[()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getLocalDateKey(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const user = session.user;

  const clinic = user.clinicId
    ? await db.clinic.findUnique({
        where: { id: user.clinicId },
        select: { id: true, name: true, city: true, timezone: true, currency: true },
      })
    : null;

  const clinicLabel = clinic
    ? `${clinic.name}${clinic.city ? ` • ${clinic.city}` : ""}`
    : user.role === "SUPER_ADMIN"
    ? "All Partner Clinics (Global)"
    : null;

  // 1. PATIENT DASHBOARD
  if (user.role === "PATIENT") {
    const [patientAppointments, patientDocuments] = await Promise.all([
      db.appointment.findMany({
        where: { patient: { userId: user.id } },
        include: {
          doctor: {
            select: {
              qualification: true,
              user: { select: { name: true } },
              clinic: { select: { name: true } },
              specialization: { select: { name: true } },
            },
          },
          visit: {
            select: {
              diagnosisText: true,
              advice: true,
            },
          },
        },
        orderBy: { startsAt: "desc" },
        take: 50,
      }),
      db.clinicalDocument.findMany({
        where: {
          patient: { userId: user.id },
          deletedAt: null,
        },
        include: {
          clinic: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    return (
      <div className="min-h-screen bg-slate-50 text-slate-800">
        <DashboardHeader
          userName={user.name}
          userEmail={user.email}
          userRole={user.role}
          clinicLabel={clinicLabel}
        />
        <main className="mx-auto max-w-5xl px-6 py-8">
          <PatientView
            appointments={patientAppointments}
            documents={patientDocuments}
          />
        </main>
      </div>
    );
  }

  // 2. DOCTOR DASHBOARD
  if (user.role === "DOCTOR") {
    const doctor = await db.doctor.findFirst({
      where: { userId: user.id },
      include: { specialization: { select: { name: true } } },
    });

    const doctorAppointments = doctor
      ? await db.appointment.findMany({
          where: { doctorId: doctor.id },
          include: {
            patient: { select: { name: true, phone: true } },
            visit: { select: { diagnosisText: true } },
          },
          orderBy: { startsAt: "asc" },
          take: 50,
        })
      : [];

    const docClinicLabel = doctor?.specialization?.name
      ? `${clinicLabel ? `${clinicLabel} • ` : ""}${doctor.specialization.name}`
      : clinicLabel;

    return (
      <div className="min-h-screen bg-slate-50 text-slate-800">
        <DashboardHeader
          userName={user.name}
          userEmail={user.email}
          userRole={user.role}
          clinicLabel={docClinicLabel}
        />
        <main className="mx-auto max-w-5xl px-6 py-8">
          <DoctorView appointments={doctorAppointments} />
        </main>
      </div>
    );
  }

  // 3. STAFF / ADMIN / SUPER_ADMIN LIVE METRICS
  const tz = clinic?.timezone || "Asia/Karachi";
  const currency = clinic?.currency || "PKR";
  const todayStr = getLocalDateKey(tz);
  const todayDateUtc = new Date(`${todayStr}T00:00:00Z`);

  let clinicStats: {
    waitingCount: number;
    inRoomCount: number;
    activeDoctors: number;
    todayNetRevenue: number;
    nextPatient: { tokenNo: number | null; patientName: string; doctorName: string } | null;
  } | null = null;

  let platformStats: {
    activeClinics: number;
    totalClinics: number;
    totalDoctors: number;
    totalAppointments: number;
    failedOutbox: number;
  } | null = null;

  if (clinic?.id && (user.role === "RECEPTIONIST" || user.role === "CLINIC_ADMIN")) {
    const [todayQueue, activeDoctors, todayPayments] = await Promise.all([
      db.appointment.findMany({
        where: {
          clinicId: clinic.id,
          apptDate: todayDateUtc,
          status: { in: ["CHECKED_IN", "IN_PROGRESS", "BOOKED"] },
        },
        select: {
          status: true,
          tokenNo: true,
          patient: { select: { name: true } },
          doctor: { select: { user: { select: { name: true } } } },
        },
        orderBy: [{ tokenNo: "asc" }, { startsAt: "asc" }],
      }),
      db.doctor.count({
        where: { clinicId: clinic.id, isActive: true },
      }),
      user.role === "CLINIC_ADMIN"
        ? db.payment.findMany({
            where: {
              clinicId: clinic.id,
              createdAt: { gte: todayDateUtc },
            },
            select: { amount: true, kind: true },
          })
        : Promise.resolve([]),
    ]);

    const waiting = todayQueue.filter((a) => a.status === "CHECKED_IN");
    const inRoom = todayQueue.filter((a) => a.status === "IN_PROGRESS");
    const nextUp = waiting[0] ?? null;

    const netRev = todayPayments.reduce(
      (sum, p) => sum + (p.kind === "REFUND" ? -p.amount : p.amount),
      0
    );

    clinicStats = {
      waitingCount: waiting.length,
      inRoomCount: inRoom.length,
      activeDoctors,
      todayNetRevenue: netRev,
      nextPatient: nextUp
        ? {
            tokenNo: nextUp.tokenNo,
            patientName: nextUp.patient.name,
            doctorName: nextUp.doctor.user.name,
          }
        : null,
    };
  }

  if (user.role === "SUPER_ADMIN") {
    const [activeClinics, totalClinics, totalDoctors, totalAppointments, failedOutbox] =
      await Promise.all([
        db.clinic.count({ where: { isActive: true } }),
        db.clinic.count(),
        db.doctor.count(),
        db.appointment.count(),
        db.notification.count({ where: { status: "FAILED" } }),
      ]);

    platformStats = {
      activeClinics,
      totalClinics,
      totalDoctors,
      totalAppointments,
      failedOutbox,
    };
  }

  const isReceptionOnly = user.role === "RECEPTIONIST";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <DashboardHeader
        userName={user.name}
        userEmail={user.email}
        userRole={user.role}
        clinicLabel={clinicLabel}
      />

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        {/* Live Clinic Operational Pulse (Receptionist & Clinic Admin) */}
        {clinicStats && (
          <section
            aria-label="Live clinic summary"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Waiting in Lobby
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-amber-700">
                {clinicStats.waitingCount}
              </p>
              <p className="mt-1 truncate text-xs text-slate-500">
                {clinicStats.nextPatient
                  ? `Next: #${clinicStats.nextPatient.tokenNo ?? "—"} ${clinicStats.nextPatient.patientName}`
                  : "Lobby queue is clear"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                In Consultation
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-teal-800">
                {clinicStats.inRoomCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Active room sessions
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Clinic Clinicians
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                {clinicStats.activeDoctors}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Active doctors on roster
              </p>
            </div>

            {user.role === "CLINIC_ADMIN" ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Today&apos;s Net Ledger
                </p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                  {currency} {clinicStats.todayNetRevenue.toLocaleString()}
                </p>
                <p className="mt-1 font-mono text-xs text-slate-500">
                  Date: {todayStr}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Active Queue Date
                </p>
                <p className="mt-1.5 font-mono text-xl font-bold text-slate-900">
                  {todayStr}
                </p>
                <p className="mt-1 text-xs text-slate-500">{tz}</p>
              </div>
            )}
          </section>
        )}

        {/* Live Platform Pulse (Super-Admin) */}
        {platformStats && (
          <section
            aria-label="Live platform summary"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-2xl border border-violet-200/80 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Active Partner Clinics
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-violet-800">
                {platformStats.activeClinics}
                <span className="ml-1 text-xs font-normal text-slate-500">
                  / {platformStats.totalClinics}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Platform Doctors
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                {platformStats.totalDoctors}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total Visits
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                {platformStats.totalAppointments.toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Outbox Failed Alerts
              </p>
              <p
                className={`mt-1.5 font-mono text-2xl font-bold ${
                  platformStats.failedOutbox > 0
                    ? "text-rose-700"
                    : "text-teal-800"
                }`}
              >
                {platformStats.failedOutbox}
              </p>
            </div>
          </section>
        )}

        {/* Workspace Launcher Grid */}
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-3.5 border-b border-slate-100 pb-5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isReceptionOnly
                  ? "bg-amber-100 text-amber-800"
                  : user.role === "SUPER_ADMIN"
                  ? "bg-violet-100 text-violet-800"
                  : "bg-slate-900 text-white"
              }`}
            >
              <Icon
                name={isReceptionOnly ? "clipboard" : "shield"}
                className="h-5 w-5"
              />
            </div>
            <div>
              <h2
                className={`${serif} text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl`}
              >
                {isReceptionOnly
                  ? "Front-Desk Operations"
                  : user.role === "SUPER_ADMIN"
                  ? "Platform & Clinic Workspaces"
                  : "Clinic Management & Operations"}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {isReceptionOnly
                  ? "Register walk-in tokens, check in arriving patients, and manage live consultation queues."
                  : "Manage clinic queues, doctor shift schedules, fee ledger entries, and clinical reference protocols."}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {user.role === "SUPER_ADMIN" && (
              <Link
                href="/super"
                className="group flex flex-col justify-between rounded-xl border border-violet-200 bg-violet-50/50 p-5 transition-all hover:border-violet-300 hover:bg-violet-50 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-700"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-800 text-white">
                    <Icon name="lock" className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-semibold text-violet-800 transition-transform group-hover:translate-x-0.5">
                    Open →
                  </span>
                </div>
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Super-Admin Portal
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Platform-wide clinic onboarding, global controls, and system
                    oversight.
                  </p>
                </div>
              </Link>
            )}

            {(user.role === "RECEPTIONIST" || user.role === "CLINIC_ADMIN") && (
              <Link
                href="/reception"
                className="group flex flex-col justify-between rounded-xl border border-amber-200/80 bg-amber-50/30 p-5 transition-all hover:border-amber-300 hover:bg-amber-50/70 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-600 text-white">
                    <Icon name="clipboard" className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-semibold text-amber-800 transition-transform group-hover:translate-x-0.5">
                    Open →
                  </span>
                </div>
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Reception Desk
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Register walk-in tokens, check in patients, and manage live
                    room queues.
                  </p>
                </div>
              </Link>
            )}

            {(user.role === "CLINIC_ADMIN" || user.role === "SUPER_ADMIN") && (
              <>
                <Link
                  href="/admin"
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-slate-400 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
                      <Icon name="shield" className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-semibold text-slate-800 transition-transform group-hover:translate-x-0.5">
                      Open →
                    </span>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Clinic Admin Portal
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Configure doctor shifts, leave blocks, fee ledger entries,
                      and booking rules.
                    </p>
                  </div>
                </Link>

                <Link
                  href="/doctor/knowledge"
                  className="group flex flex-col justify-between rounded-xl border border-teal-200/80 bg-teal-50/30 p-5 transition-all hover:border-teal-300 hover:bg-teal-50/70 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-800 text-white">
                      <Icon name="file" className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-semibold text-teal-800 transition-transform group-hover:translate-x-0.5">
                      Open →
                    </span>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Clinical RAG Protocols
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Review and manage indexed medical reference guidelines for
                      clinicians.
                    </p>
                  </div>
                </Link>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

function DashboardHeader({
  userName,
  userEmail,
  userRole,
  clinicLabel,
}: {
  userName?: string | null;
  userEmail?: string | null;
  userRole: string;
  clinicLabel?: string | null;
}) {
  const theme = ROLE_THEMES[userRole] ?? ROLE_THEMES.PATIENT;
  const initials = getInitials(userName);

  return (
    <header className={`border-b border-slate-200 ${theme.headerBgClass}`}>
      <div className={`h-1.5 w-full ${theme.topBarClass}`} />

      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-5 px-6 py-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold tracking-tight text-slate-900 shadow-2xs transition-colors hover:bg-slate-50"
            >
              <Icon name="pulse" className="h-3.5 w-3.5 text-teal-700" />
              <span>
                MediAI <span className="text-teal-800">Care</span>
              </span>
            </Link>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${theme.badgeClass}`}
            >
              <Icon name={theme.icon} className="h-3.5 w-3.5" />
              {theme.roleLabel}
            </span>

            {clinicLabel && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-2xs">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {clinicLabel}
              </span>
            )}
          </div>

          <h1
            className={`${serif} text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
          >
            {theme.portalTitle}
          </h1>
          <p className="text-xs text-slate-600">{theme.subtitle}</p>
        </div>

        {/* Logged-In Account Identity Card + Sign Out */}
        <div
          className={`flex items-center gap-3.5 rounded-2xl border px-3.5 py-2.5 shadow-xs ${theme.cardBorderClass}`}
        >
          <div
            aria-hidden="true"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold tracking-wider shadow-xs ${theme.avatarClass}`}
          >
            {initials}
          </div>

          <div className="min-w-0 pr-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Logged in as
            </p>
            <p className="truncate text-sm font-bold text-slate-900">
              {userName || "Account User"}
            </p>
            {userEmail && (
              <p className="truncate font-mono text-[11px] text-slate-500">
                {userEmail}
              </p>
            )}
          </div>

          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
            className="border-l border-slate-200 pl-3"
          >
            <button className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}