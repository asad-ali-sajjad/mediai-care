import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db";
import { Icon, type IconName } from "@/components/landing/Icon";
import { SignOutButton } from "@/components/SignOutButton";
import { PatientView } from "./patient-view";
import { DoctorView } from "./doctor-view";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

/* ────────────────────────────────────────────────────────────────────────── */
/* Role themes: one brand (teal), a refined accent per role                  */
/* ────────────────────────────────────────────────────────────────────────── */

type RoleTheme = {
  portalTitle: string;
  subtitle: string;
  roleLabel: string;
  environmentTag: string;
  icon: IconName;
  accentBarClass: string;
  heroGlowClass: string;
  pillClass: string;
  avatarClass: string;
  iconTileClass: string;
  spotlightClass: string;
  spotlightMutedClass: string;
  spotlightBadgeClass: string;
  ctaClass: string;
  liveDotClass: string;
};

const ROLE_THEMES: Record<string, RoleTheme> = {
  PATIENT: {
    portalTitle: "Patient Health Portal",
    subtitle: "Your personal appointments, prescriptions, and clinical records.",
    roleLabel: "Patient",
    environmentTag: "Personal Care",
    icon: "user",
    accentBarClass: "bg-teal-600",
    heroGlowClass: "from-teal-50/70 via-white to-slate-50",
    pillClass: "border-teal-200 bg-teal-50 text-teal-800",
    avatarClass: "bg-teal-700 text-white",
    iconTileClass: "bg-teal-50 text-teal-800",
    spotlightClass: "bg-gradient-to-br from-teal-800 to-teal-950",
    spotlightMutedClass: "text-teal-100",
    spotlightBadgeClass: "border-teal-300/30 bg-white/10 text-teal-50",
    ctaClass: "bg-white text-teal-900 hover:bg-teal-50",
    liveDotClass: "bg-teal-500",
  },
  RECEPTIONIST: {
    portalTitle: "Reception Front Desk",
    subtitle: "Walk-in token counter, check-ins, and the live waiting room queue.",
    roleLabel: "Receptionist",
    environmentTag: "Live Queue Counter",
    icon: "clipboard",
    accentBarClass: "bg-amber-500",
    heroGlowClass: "from-amber-50/70 via-white to-slate-50",
    pillClass: "border-amber-200 bg-amber-50 text-amber-900",
    avatarClass: "bg-amber-600 text-white",
    iconTileClass: "bg-amber-50 text-amber-800",
    spotlightClass: "bg-gradient-to-br from-amber-700 to-orange-900",
    spotlightMutedClass: "text-amber-50",
    spotlightBadgeClass: "border-amber-200/40 bg-white/10 text-amber-50",
    ctaClass: "bg-white text-amber-900 hover:bg-amber-50",
    liveDotClass: "bg-amber-500",
  },
  DOCTOR: {
    portalTitle: "Clinician Workspace",
    subtitle: "Daily consultation schedule, patient notes, and AI review queue.",
    roleLabel: "Doctor",
    environmentTag: "Clinical Practice",
    icon: "pulse",
    accentBarClass: "bg-sky-600",
    heroGlowClass: "from-sky-50/70 via-white to-slate-50",
    pillClass: "border-sky-200 bg-sky-50 text-sky-800",
    avatarClass: "bg-sky-700 text-white",
    iconTileClass: "bg-sky-50 text-sky-800",
    spotlightClass: "bg-gradient-to-br from-sky-800 to-slate-900",
    spotlightMutedClass: "text-sky-100",
    spotlightBadgeClass: "border-sky-300/30 bg-white/10 text-sky-50",
    ctaClass: "bg-white text-sky-900 hover:bg-sky-50",
    liveDotClass: "bg-sky-500",
  },
  CLINIC_ADMIN: {
    portalTitle: "Clinic Administration",
    subtitle: "Doctor schedules, fee ledger, booking rules, and clinical protocols.",
    roleLabel: "Clinic Admin",
    environmentTag: "Facility Governance",
    icon: "shield",
    accentBarClass: "bg-indigo-600",
    heroGlowClass: "from-indigo-50/70 via-white to-slate-50",
    pillClass: "border-indigo-200 bg-indigo-50 text-indigo-800",
    avatarClass: "bg-indigo-700 text-white",
    iconTileClass: "bg-indigo-50 text-indigo-800",
    spotlightClass: "bg-gradient-to-br from-indigo-800 to-slate-900",
    spotlightMutedClass: "text-indigo-100",
    spotlightBadgeClass: "border-indigo-300/30 bg-white/10 text-indigo-50",
    ctaClass: "bg-white text-indigo-900 hover:bg-indigo-50",
    liveDotClass: "bg-indigo-500",
  },
  SUPER_ADMIN: {
    portalTitle: "Platform Control Plane",
    subtitle: "Multi-tenant clinic governance, onboarding, and outbox monitoring.",
    roleLabel: "Super Admin",
    environmentTag: "Global Infrastructure",
    icon: "lock",
    accentBarClass: "bg-violet-600",
    heroGlowClass: "from-violet-50/70 via-white to-slate-50",
    pillClass: "border-violet-200 bg-violet-50 text-violet-800",
    avatarClass: "bg-violet-700 text-white",
    iconTileClass: "bg-violet-50 text-violet-800",
    spotlightClass: "bg-gradient-to-br from-violet-800 to-slate-900",
    spotlightMutedClass: "text-violet-100",
    spotlightBadgeClass: "border-violet-300/30 bg-white/10 text-violet-50",
    ctaClass: "bg-white text-violet-900 hover:bg-violet-50",
    liveDotClass: "bg-violet-500",
  },
};

/* Card tones (full class strings so Tailwind can detect them) */
type Tone = "amber" | "teal" | "sky" | "indigo" | "slate" | "violet" | "rose" | "emerald";

const TONES: Record<
  Tone,
  { tile: string; solid: string; text: string; hoverBorder: string; topAccent: string }
> = {
  amber: {
    tile: "bg-amber-50 text-amber-800",
    solid: "bg-amber-600 text-white",
    text: "text-amber-800",
    hoverBorder: "hover:border-amber-300",
    topAccent: "border-t-amber-500",
  },
  teal: {
    tile: "bg-teal-50 text-teal-800",
    solid: "bg-teal-800 text-white",
    text: "text-teal-800",
    hoverBorder: "hover:border-teal-300",
    topAccent: "border-t-teal-600",
  },
  sky: {
    tile: "bg-sky-50 text-sky-800",
    solid: "bg-sky-700 text-white",
    text: "text-sky-800",
    hoverBorder: "hover:border-sky-300",
    topAccent: "border-t-sky-600",
  },
  indigo: {
    tile: "bg-indigo-50 text-indigo-800",
    solid: "bg-indigo-700 text-white",
    text: "text-indigo-800",
    hoverBorder: "hover:border-indigo-300",
    topAccent: "border-t-indigo-600",
  },
  slate: {
    tile: "bg-slate-100 text-slate-700",
    solid: "bg-slate-800 text-white",
    text: "text-slate-800",
    hoverBorder: "hover:border-slate-300",
    topAccent: "border-t-slate-600",
  },
  violet: {
    tile: "bg-violet-50 text-violet-800",
    solid: "bg-violet-700 text-white",
    text: "text-violet-800",
    hoverBorder: "hover:border-violet-300",
    topAccent: "border-t-violet-600",
  },
  rose: {
    tile: "bg-rose-50 text-rose-700",
    solid: "bg-rose-600 text-white",
    text: "text-rose-700",
    hoverBorder: "hover:border-rose-300",
    topAccent: "border-t-rose-600",
  },
  emerald: {
    tile: "bg-emerald-50 text-emerald-700",
    solid: "bg-emerald-700 text-white",
    text: "text-emerald-700",
    hoverBorder: "hover:border-emerald-300",
    topAccent: "border-t-emerald-600",
  },
};

/* ────────────────────────────────────────────────────────────────────────── */
/* Helpers                                                                   */
/* ────────────────────────────────────────────────────────────────────────── */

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

/* ────────────────────────────────────────────────────────────────────────── */
/* Page                                                                      */
/* ────────────────────────────────────────────────────────────────────────── */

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
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          status: true,
          reason: true,
          fee: true,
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
        select: {
          id: true,
          fileName: true,
          type: true,
          createdAt: true,
          clinic: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    return (
      <DashboardShell
        userName={user.name}
        userEmail={user.email}
        userRole={user.role}
        clinicLabel={clinicLabel}
      >
        <PatientView appointments={patientAppointments} documents={patientDocuments} />
      </DashboardShell>
    );
  }

  // 2. DOCTOR DASHBOARD
  if (user.role === "DOCTOR") {
    const doctor = await db.doctor.findFirst({
      where: { userId: user.id },
      select: {
        id: true,
        specialization: { select: { name: true } },
      },
    });

    const doctorAppointments = doctor
      ? await db.appointment.findMany({
          where: { doctorId: doctor.id },
          select: {
            id: true,
            startsAt: true,
            status: true,
            reason: true,
            tokenNo: true,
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
      <DashboardShell
        userName={user.name}
        userEmail={user.email}
        userRole={user.role}
        clinicLabel={docClinicLabel}
      >
        <DoctorView appointments={doctorAppointments} />
      </DashboardShell>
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
    const [todayQueue, activeDoctors, paymentGroups] = await Promise.all([
      db.appointment.findMany({
        where: {
          clinicId: clinic.id,
          apptDate: todayDateUtc,
          status: { in: ["CHECKED_IN", "IN_PROGRESS"] },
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
        ? db.payment.groupBy({
            by: ["kind"],
            where: {
              clinicId: clinic.id,
              createdAt: { gte: todayDateUtc },
            },
            _sum: { amount: true },
          })
        : Promise.resolve([]),
    ]);

    const waiting = todayQueue.filter((a) => a.status === "CHECKED_IN");
    const inRoom = todayQueue.filter((a) => a.status === "IN_PROGRESS");
    const nextUp = waiting[0] ?? null;

    const netRev = paymentGroups.reduce((sum, group) => {
      const amount = group._sum.amount ?? 0;
      return sum + (group.kind === "REFUND" ? -amount : amount);
    }, 0);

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

  const theme = ROLE_THEMES[user.role] ?? ROLE_THEMES.CLINIC_ADMIN;
  const isReceptionOnly = user.role === "RECEPTIONIST";
  const isClinicAdmin = user.role === "CLINIC_ADMIN";

  return (
    <DashboardShell
      userName={user.name}
      userEmail={user.email}
      userRole={user.role}
      clinicLabel={clinicLabel}
    >
      <div className="space-y-10 sm:space-y-12">
        {/* Live Clinic Operational Pulse (Receptionist & Clinic Admin) */}
        {clinicStats && (
          <section aria-label="Live clinic summary" className="space-y-4">
            <SectionHeading
              title="Today at the clinic"
              description="Live snapshot of the lobby, consultation rooms, and doctor roster."
              liveDotClass="bg-emerald-500"
              meta={<DateChip date={todayStr} tz={tz} />}
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Waiting in lobby"
                icon="clipboard"
                tone="amber"
                value={clinicStats.waitingCount}
                hint={
                  clinicStats.nextPatient ? (
                    <>
                      <span className="font-semibold text-slate-800">
                        Next: #{clinicStats.nextPatient.tokenNo ?? "—"}
                      </span>{" "}
                      {clinicStats.nextPatient.patientName}
                    </>
                  ) : (
                    "Lobby queue is clear"
                  )
                }
              />
              <StatCard
                label="In consultation"
                icon="pulse"
                tone="teal"
                value={clinicStats.inRoomCount}
                hint="Active room sessions"
              />
              <StatCard
                label="Clinicians"
                icon="user"
                tone="sky"
                value={clinicStats.activeDoctors}
                hint="Active doctors on roster"
              />
              {isClinicAdmin ? (
                <StatCard
                  label="Today's net ledger"
                  icon="shield"
                  tone="indigo"
                  value={
                    <>
                      <span className="mr-1 text-sm font-medium text-slate-500">{currency}</span>
                      {clinicStats.todayNetRevenue.toLocaleString()}
                    </>
                  }
                  hint={<span className="font-mono">{todayStr}</span>}
                />
              ) : (
                <StatCard
                  label="Active queue date"
                  icon="calendar"
                  tone="slate"
                  value={<span className="font-mono text-2xl">{todayStr}</span>}
                  hint={tz}
                />
              )}
            </div>
          </section>
        )}

        {/* Live Platform Pulse (Super-Admin) */}
        {platformStats && (
          <section aria-label="Live platform summary" className="space-y-4">
            <SectionHeading
              title="Platform overview"
              description="Health and scale across every partner clinic."
              liveDotClass="bg-violet-500"
              meta={
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-800">
                  <Icon name="lock" className="h-3.5 w-3.5" />
                  Multi-tenant control
                </span>
              }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Active clinics"
                icon="lock"
                tone="violet"
                value={
                  <>
                    {platformStats.activeClinics}
                    <span className="ml-1 text-base font-medium text-slate-400">
                      / {platformStats.totalClinics}
                    </span>
                  </>
                }
                hint="Active of total onboarded"
              />
              <StatCard
                label="Platform doctors"
                icon="user"
                tone="teal"
                value={platformStats.totalDoctors}
                hint="Across all clinics"
              />
              <StatCard
                label="Total visits"
                icon="pulse"
                tone="indigo"
                value={platformStats.totalAppointments.toLocaleString()}
                hint="All-time appointments"
              />
              <StatCard
                label="Failed notifications"
                icon="shield"
                tone={platformStats.failedOutbox > 0 ? "rose" : "emerald"}
                value={platformStats.failedOutbox}
                valueClassName={platformStats.failedOutbox > 0 ? "text-rose-700" : undefined}
                highlight={platformStats.failedOutbox > 0}
                hint={
                  platformStats.failedOutbox > 0 ? (
                    <span className="font-medium text-rose-700">Delivery failures need review</span>
                  ) : (
                    <span className="font-medium text-emerald-700">All notifications delivered</span>
                  )
                }
              />
            </div>
          </section>
        )}

        {/* Workspace Launcher Section */}
        <section className="space-y-5">
          <div>
            <h2 className={`${serif} text-2xl font-semibold text-slate-900`}>
              {isReceptionOnly
                ? "Front-Desk Operations"
                : user.role === "SUPER_ADMIN"
                ? "Platform & Clinic Workspaces"
                : "Clinic Management & Operations"}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
              {isReceptionOnly
                ? "Register walk-in tokens, check in arriving patients, and manage live consultation queues."
                : "Manage clinic queues, doctor shift schedules, fee ledger entries, and clinical reference protocols."}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* SUPER ADMIN PRIMARY SPOTLIGHT */}
            {user.role === "SUPER_ADMIN" && (
              <SpotlightCard
                href="/super"
                theme={theme}
                icon="lock"
                eyebrow="Primary workspace"
                title="Super-Admin Portal"
                description="Platform-wide clinic onboarding, global controls, and system oversight."
                highlights={["Clinic onboarding", "Global controls", "System oversight"]}
                cta="Open portal"
              />
            )}

            {/* CLINIC ADMIN PRIMARY SPOTLIGHT */}
            {isClinicAdmin && (
              <SpotlightCard
                href="/admin"
                theme={theme}
                icon="shield"
                eyebrow="Primary workspace"
                title="Clinic Admin Portal"
                description="Configure doctor shifts, leave blocks, fee ledger entries, and booking rules."
                highlights={["Doctor schedules", "Fee ledger", "Booking rules"]}
                cta="Open admin portal"
              />
            )}

            {/* RECEPTION DESK (Spotlight for RECEPTIONIST, secondary card for CLINIC_ADMIN) */}
            {(isReceptionOnly || isClinicAdmin) &&
              (isReceptionOnly ? (
                <SpotlightCard
                  href="/reception"
                  theme={theme}
                  icon="clipboard"
                  eyebrow="Primary workspace"
                  title="Reception Desk"
                  description="Register walk-in tokens, check in patients, and manage live room queues."
                  highlights={["Walk-in tokens", "Patient check-in", "Room queues"]}
                  cta="Launch desk"
                />
              ) : (
                <WorkspaceCard
                  href="/reception"
                  icon="clipboard"
                  tone="amber"
                  title="Reception Desk"
                  description="Register walk-in tokens, check in patients, and manage live room queues."
                />
              ))}

            {/* SUPER ADMIN'S CLINIC ADMIN CARD */}
            {user.role === "SUPER_ADMIN" && (
              <WorkspaceCard
                href="/admin"
                icon="shield"
                tone="indigo"
                title="Clinic Admin Portal"
                description="Configure doctor shifts, leave blocks, fee ledger entries, and booking rules."
              />
            )}

            {/* CLINICAL RAG PROTOCOLS (Shared by CLINIC_ADMIN & SUPER_ADMIN) */}
            {(isClinicAdmin || user.role === "SUPER_ADMIN") && (
              <WorkspaceCard
                href="/doctor/knowledge"
                icon="file"
                tone="teal"
                title="Clinical RAG Protocols"
                description="Review and manage indexed medical reference guidelines for clinicians."
              />
            )}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Shell: header + identity hero + main + footer (shared by every role)      */
/* ────────────────────────────────────────────────────────────────────────── */

function DashboardShell({
  children,
  ...identity
}: {
  children: ReactNode;
  userName?: string | null;
  userEmail?: string | null;
  userRole: string;
  clinicLabel?: string | null;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800">
      <DashboardHeader {...identity} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
      <DashboardFooter />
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
  const displayName = userName || "Account User";

  const signOutAction = async () => {
    "use server";
    await signOut({ redirectTo: "/login" });
  };

  return (
    <>
      {/* ── Sticky top bar ───────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-800 text-white shadow-sm">
                <Icon name="pulse" className="h-5 w-5" />
              </span>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                MediAI <span className="text-teal-700">Care</span>
              </span>
            </Link>

            <span className="hidden h-6 w-px bg-slate-200 sm:block" aria-hidden="true" />

            <span
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:inline-flex ${theme.pillClass}`}
            >
              <Icon name={theme.icon} className="h-3.5 w-3.5" />
              {theme.roleLabel} workspace
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Compact identity shown on mobile/tablet; hidden on lg+ where IdentityCard sits directly below */}
            <div
              className="flex items-center gap-2.5 lg:hidden"
              title={`${displayName}${userEmail ? ` · ${userEmail}` : ""}`}
            >
              <div className="hidden min-w-0 text-right sm:block">
                <p className="max-w-[14rem] truncate text-sm font-semibold leading-tight text-slate-900">
                  {displayName}
                </p>
                <p className="text-xs leading-tight text-slate-500">{theme.roleLabel}</p>
              </div>
              <span
                aria-hidden="true"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold tracking-wide shadow-sm ring-2 ring-white ${theme.avatarClass}`}
              >
                {initials}
              </span>
            </div>

            <span className="h-6 w-px bg-slate-200 lg:hidden" aria-hidden="true" />

            <form action={signOutAction}>
              <SignOutButton variant="light" />
            </form>
          </div>
        </div>
      </header>

      {/* ── Identity hero: who is signed in, whose workspace ─────── */}
      <section className={`border-b border-slate-200 bg-gradient-to-b ${theme.heroGlowClass}`}>
        <div className={`h-1 w-full ${theme.accentBarClass}`} aria-hidden="true" />
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="min-w-0">
            <p
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${theme.pillClass}`}
            >
              <Icon name={theme.icon} className="h-3.5 w-3.5" />
              {theme.environmentTag}
            </p>
            <h1
              className={`${serif} mt-4 text-3xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl`}
            >
              {theme.portalTitle}
            </h1>
            <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-600">
              {theme.subtitle}
            </p>
          </div>

          <IdentityCard
            theme={theme}
            initials={initials}
            displayName={displayName}
            userEmail={userEmail}
            clinicLabel={clinicLabel}
          />
        </div>
      </section>
    </>
  );
}

function IdentityCard({
  theme,
  initials,
  displayName,
  userEmail,
  clinicLabel,
}: {
  theme: RoleTheme;
  initials: string;
  displayName: string;
  userEmail?: string | null;
  clinicLabel?: string | null;
}) {
  return (
    <aside
      aria-label="Current session"
      className="w-full rounded-xl border border-slate-200 bg-white shadow-sm lg:w-[22rem]"
    >
      <div className="flex items-center gap-3 p-4">
        <span
          aria-hidden="true"
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold tracking-wide ${theme.avatarClass}`}
        >
          {initials}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Signed in as
          </p>
          <p className="truncate text-base font-semibold text-slate-900">{displayName}</p>
          {userEmail && <p className="truncate text-sm text-slate-500">{userEmail}</p>}
        </div>
      </div>

      <dl className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
          <dt className="flex items-center gap-2 text-slate-500">
            <Icon name="shield" className="h-4 w-4 text-slate-400" />
            Role
          </dt>
          <dd>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.pillClass}`}
            >
              {theme.roleLabel}
            </span>
          </dd>
        </div>
        <div className="flex items-start justify-between gap-4 px-4 py-2.5">
          <dt className="flex shrink-0 items-center gap-2 text-slate-500">
            <Icon name="lock" className="h-4 w-4 text-slate-400" />
            Workspace
          </dt>
          <dd className="min-w-0 text-right font-medium text-slate-800">
            {clinicLabel ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${theme.liveDotClass}`}
                  aria-hidden="true"
                />
                <span className="break-words">{clinicLabel}</span>
              </span>
            ) : (
              <span className="text-slate-500">Personal account</span>
            )}
          </dd>
        </div>
      </dl>
    </aside>
  );
}

function DashboardFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          <span className="font-semibold text-slate-700">MediAI Care</span> · © 2026 All rights reserved.
        </p>
        <p className="inline-flex items-center gap-1.5">
          <Icon name="lock" className="h-3.5 w-3.5 text-teal-700" />
          Secure session · Decision-support only, not autonomous diagnosis.
        </p>
      </div>
    </footer>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* UI building blocks                                                        */
/* ────────────────────────────────────────────────────────────────────────── */

function LiveDot({ className }: { className: string }) {
  return (
    <span className="relative flex h-2 w-2" aria-hidden="true">
      <span
        className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${className}`}
      />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${className}`} />
    </span>
  );
}

function DateChip({ date, tz }: { date: string; tz: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-sm">
      <Icon name="calendar" className="h-3.5 w-3.5 text-teal-700" />
      <span className="font-mono font-medium text-slate-900">{date}</span>
      <span className="h-3 w-px bg-slate-200" aria-hidden="true" />
      <span className="truncate">{tz}</span>
    </span>
  );
}

function SectionHeading({
  title,
  description,
  liveDotClass,
  meta,
}: {
  title: string;
  description?: string;
  liveDotClass?: string;
  meta?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="flex items-center gap-2.5">
          {liveDotClass && <LiveDot className={liveDotClass} />}
          <h2 className={`${serif} text-xl font-semibold text-slate-900 sm:text-2xl`}>{title}</h2>
        </div>
        {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      </div>
      {meta && <div className="shrink-0">{meta}</div>}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  tone,
  hint,
  highlight = false,
  valueClassName,
}: {
  label: string;
  value: ReactNode;
  icon: IconName;
  tone: Tone;
  hint?: ReactNode;
  highlight?: boolean;
  valueClassName?: string;
}) {
  const t = TONES[tone];
  return (
    <div
      className={`rounded-xl border border-t-2 bg-white p-5 shadow-sm transition-all hover:shadow-md ${
        highlight
          ? "border-rose-300 border-t-rose-600 ring-1 ring-rose-100"
          : `border-slate-200 ${t.topAccent} ${t.hoverBorder}`
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1 text-sm font-medium text-slate-600">{label}</p>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${t.tile}`}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>
      <p
        className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${
          valueClassName ?? "text-slate-900"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-2 truncate text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function WorkspaceCard({
  href,
  icon,
  tone,
  title,
  description,
  className = "",
}: {
  href: string;
  icon: IconName;
  tone: Tone;
  title: string;
  description: string;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <Link
      href={href}
      prefetch={true}
      className={`group flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 ${t.hoverBorder} ${className}`}
    >
      <span className={`flex h-10 w-10 items-center justify-center rounded-lg shadow-sm ${t.solid}`}>
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">{description}</p>
      <span className={`mt-4 inline-flex items-center gap-1 text-sm font-semibold ${t.text}`}>
        Open workspace
        <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
          →
        </span>
      </span>
    </Link>
  );
}

function SpotlightCard({
  href,
  theme,
  icon,
  eyebrow,
  title,
  description,
  highlights,
  cta,
}: {
  href: string;
  theme: RoleTheme;
  icon: IconName;
  eyebrow: string;
  title: string;
  description: string;
  highlights?: string[];
  cta: string;
}) {
  return (
    <Link
      href={href}
      prefetch={true}
      className={`group relative overflow-hidden rounded-xl p-6 text-white shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 sm:col-span-2 sm:p-8 ${theme.spotlightClass}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl"
      />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10">
            <Icon name={icon} className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <span
              className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${theme.spotlightBadgeClass}`}
            >
              {eyebrow}
            </span>
            <h3 className={`${serif} mt-2 text-2xl font-semibold text-white`}>{title}</h3>
            <p className={`mt-1.5 max-w-xl text-sm leading-relaxed ${theme.spotlightMutedClass}`}>
              {description}
            </p>
            {highlights && highlights.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {highlights.map((h) => (
                  <li
                    key={h}
                    className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white/90 ring-1 ring-inset ring-white/15"
                  >
                    <Icon name="check" className="h-3.5 w-3.5" />
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <span
          className={`inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold shadow-sm transition-colors sm:w-auto md:self-center ${theme.ctaClass}`}
        >
          {cta}
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
            →
          </span>
        </span>
      </div>
    </Link>
  );
}