import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db";
import { Icon } from "@/components/landing/Icon";
import { PatientView } from "./patient-view";
import { DoctorView } from "./doctor-view";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const user = session.user;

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
      }),
    ]);

    return (
      <div className="min-h-screen bg-slate-50 text-slate-800">
        <DashboardHeader userName={user.name} userRole={user.role} />
        <main className="mx-auto max-w-5xl px-6 py-8">
          <PatientView
            appointments={patientAppointments}
            documents={patientDocuments}
          />
        </main>
      </div>
    );
  }

  if (user.role === "DOCTOR") {
    const doctor = await db.doctor.findFirst({
      where: { userId: user.id },
    });

    const doctorAppointments = doctor
      ? await db.appointment.findMany({
          where: { doctorId: doctor.id },
          include: {
            patient: { select: { name: true, phone: true } },
            visit: { select: { diagnosisText: true } },
          },
          orderBy: { startsAt: "asc" },
        })
      : [];

    return (
      <div className="min-h-screen bg-slate-50 text-slate-800">
        <DashboardHeader userName={user.name} userRole={user.role} />
        <main className="mx-auto max-w-5xl px-6 py-8">
          <DoctorView appointments={doctorAppointments} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <DashboardHeader userName={user.name} userRole={user.role} />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-3.5 border-b border-slate-100 pb-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
              <Icon name="shield" className="h-5 w-5" />
            </div>
            <div>
              <h2
                className={`${serif} text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl`}
              >
                Administrative &amp; Reception Overview
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Manage clinic queues, walk-in registrations, doctor schedules, fee
                collections, and partner clinics.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {user.role === "SUPER_ADMIN" && (
              <Link
                href="/super"
                className="group flex flex-col justify-between rounded-xl border border-teal-200 bg-teal-50/60 p-5 transition-all hover:border-teal-300 hover:bg-teal-50 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-800 text-white">
                    <Icon name="shield" className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-semibold text-teal-800 transition-transform group-hover:translate-x-0.5">
                    Open →
                  </span>
                </div>
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Super-Admin Portal
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Platform-wide clinic onboarding, global controls, and system oversight.
                  </p>
                </div>
              </Link>
            )}

            {(user.role === "RECEPTIONIST" || user.role === "CLINIC_ADMIN") && (
              <Link
                href="/reception"
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-teal-300 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
                    <Icon name="calendar" className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-semibold text-teal-800 transition-transform group-hover:translate-x-0.5">
                    Open →
                  </span>
                </div>
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Reception Desk
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Register walk-in tokens, check in patients, and manage live room queues.
                  </p>
                </div>
              </Link>
            )}

            {(user.role === "CLINIC_ADMIN" || user.role === "SUPER_ADMIN") && (
              <>
                <Link
                  href="/admin"
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-teal-300 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
                      <Icon name="lock" className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-semibold text-teal-800 transition-transform group-hover:translate-x-0.5">
                      Open →
                    </span>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Clinic Admin Portal
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Configure doctor shifts, leave blocks, fee ledger entries, and booking rules.
                    </p>
                  </div>
                </Link>

                <Link
                  href="/doctor/knowledge"
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-teal-300 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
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
                      Review and manage indexed medical reference guidelines for clinicians.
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
  userRole,
}: {
  userName?: string | null;
  userRole: string;
}) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
              <Icon name="pulse" className="h-3.5 w-3.5" />
              {userRole.replace("_", " ")}
            </span>
          </div>
          <h1
            className={`${serif} text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
          >
            MediAI Care Dashboard
          </h1>
          <p className="text-xs text-slate-500">
            Signed in as{" "}
            <span className="font-semibold text-slate-800">{userName}</span>
          </p>
        </div>

        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}