import Link from "next/link";
import { db } from "@/lib/db";
import { getAvailableSlots } from "@/lib/slots";
import { DoctorBookingCard } from "./booking-card";
import { Icon } from "@/components/landing/Icon";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

function getTodayInClinicTz(timeZone = "Asia/Karachi"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default async function DoctorsPage() {
  const doctors = await db.doctor.findMany({
    where: { isActive: true, acceptsOnline: true },
    select: {
      id: true,
      fee: true,
      slotMinutes: true,
      qualification: true,
      experienceYears: true,
      user: { select: { name: true } },
      clinic: { select: { name: true, city: true, timezone: true } },
      specialization: { select: { name: true } },
    },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
  });

  const doctorsWithInitialSlots = await Promise.all(
    doctors.map(async (doc) => {
      const todayStr = getTodayInClinicTz(doc.clinic.timezone || "Asia/Karachi");
      const initialSlots = await getAvailableSlots(doc.id, todayStr).catch(() => []);
      return {
        doctor: doc,
        initialDate: todayStr,
        initialSlots,
      };
    })
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-800 text-white shadow-sm">
              <Icon name="pulse" className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              MediAI <span className="text-teal-800">Care</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              prefetch={true}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              Patient Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial Directory Banner */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-white to-slate-50">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
                <Icon name="shield" className="h-3.5 w-3.5" />
                Verified Clinic Specialists
              </span>
              <h1
                className={`${serif} mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl`}
              >
                Find &amp; Book a Doctor
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                Browse participating clinicians, review consultation fees and slot durations, and reserve an instant time slot.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-600 shadow-sm sm:self-auto">
              <span className="h-2 w-2 rounded-full bg-teal-600" />
              <span>
                <strong className="font-semibold text-slate-900">
                  {doctors.length}
                </strong>{" "}
                online specialist{doctors.length === 1 ? "" : "s"} available
              </span>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {doctorsWithInitialSlots.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
              <Icon name="calendar" className="h-6 w-6" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
              No doctors currently available for online booking
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
              Online schedules are temporarily closed. Please check back shortly or contact your clinic front desk directly.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {doctorsWithInitialSlots.map(({ doctor, initialDate, initialSlots }) => (
              <DoctorBookingCard
                key={doctor.id}
                doctor={doctor}
                initialDate={initialDate}
                initialSlots={initialSlots}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}