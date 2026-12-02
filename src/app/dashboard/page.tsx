import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db";
import { PatientView } from "./patient-view";
import { DoctorView } from "./doctor-view";

export const dynamic = "force-dynamic";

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
      <main className="mx-auto max-w-4xl space-y-6 p-6">
        <DashboardHeader userName={user.name} userRole={user.role} />
        <PatientView
          appointments={patientAppointments}
          documents={patientDocuments}
        />
      </main>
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
      <main className="mx-auto max-w-4xl space-y-6 p-6">
        <DashboardHeader userName={user.name} userRole={user.role} />
        <DoctorView appointments={doctorAppointments} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <DashboardHeader userName={user.name} userRole={user.role} />
      <div className="space-y-4 rounded-lg border bg-gray-50 p-6">
        <h2 className="font-bold text-gray-800">
          Administrative &amp; Reception Overview
        </h2>
        <p className="text-sm text-gray-600">
          Manage clinic queues, walk-in registrations, doctor schedules, fee
          collections, and partner clinics.
        </p>
        <div className="flex flex-wrap gap-3">
          {user.role === "SUPER_ADMIN" && (
            <Link
              href="/super"
              className="inline-block rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
            >
              🌐 Open Super-Admin Portal →
            </Link>
          )}
          {(user.role === "RECEPTIONIST" || user.role === "CLINIC_ADMIN") && (
            <Link
              href="/reception"
              className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Open Reception Desk →
            </Link>
          )}
          {(user.role === "CLINIC_ADMIN" || user.role === "SUPER_ADMIN") && (
            <>
              <Link
                href="/admin"
                className="inline-block rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Open Clinic Admin Portal →
              </Link>
              <Link
                href="/doctor/knowledge"
                className="inline-block rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                📚 Manage Clinical RAG Protocols →
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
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
    <div className="flex items-center justify-between border-b pb-4">
      <div>
        <h1 className="text-2xl font-bold">MediAI Care Dashboard</h1>
        <p className="text-sm text-gray-500">
          Logged in as{" "}
          <span className="font-semibold text-gray-800">{userName}</span> (
          {userRole})
        </p>
      </div>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button className="rounded border bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
          Sign out
        </button>
      </form>
    </div>
  );
}