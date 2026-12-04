import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Icon } from "@/components/landing/Icon";
import { AutoRefresh } from "./auto-refresh";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

type PageProps = {
  params: Promise<{ doctorId: string }>;
};

function getLocalDateKey(timeZone = "Asia/Karachi"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function maskPatientName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] ?? "Patient";
  return `${parts[0]} ${parts[1][0]?.toUpperCase()}.`;
}

export default async function LiveQueuePage({ params }: PageProps) {
  const { doctorId } = await params;

  const doctor = await db.doctor.findUnique({
    where: { id: doctorId },
    select: {
      id: true,
      isActive: true,
      user: { select: { name: true } },
      clinic: { select: { name: true, city: true, timezone: true } },
      specialization: { select: { name: true } },
    },
  });

  if (!doctor || !doctor.isActive) {
    notFound();
  }

  const todayStr = getLocalDateKey(doctor.clinic.timezone || "Asia/Karachi");
  const todayDate = new Date(`${todayStr}T00:00:00Z`);

  const queue = await db.appointment.findMany({
    where: {
      doctorId: doctor.id,
      apptDate: todayDate,
      status: { in: ["IN_PROGRESS", "CHECKED_IN", "BOOKED"] },
    },
    select: {
      id: true,
      status: true,
      source: true,
      tokenNo: true,
      patient: { select: { name: true } },
    },
    orderBy: [{ tokenNo: "asc" }, { startsAt: "asc" }],
    take: 50,
  });

  const nowServing = queue.find((a) => a.status === "IN_PROGRESS") ?? null;
  const upNext = queue.filter((a) => a.id !== nowServing?.id);

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white md:p-10">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Top Clinic & Doctor Banner */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400">
              {doctor.clinic.name}
              {doctor.clinic.city ? ` • ${doctor.clinic.city}` : ""}
            </p>
            <h1 className={`${serif} mt-1.5 text-2xl font-semibold md:text-3xl`}>
              {doctor.user.name}
            </h1>
            <p className="mt-0.5 text-sm text-slate-400">
              {doctor.specialization.name}
            </p>
          </div>

          <AutoRefresh intervalSeconds={15} />
        </header>

        {/* Main Display Cards */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Now Serving Hero Card */}
          <section className="flex flex-col justify-between rounded-2xl border-2 border-amber-500/60 bg-gradient-to-br from-amber-500/15 to-slate-900 p-8 lg:col-span-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-950">
                <Icon name="pulse" className="h-3.5 w-3.5" />
                Now Serving
              </span>

              {nowServing ? (
                <div className="mt-8 space-y-3">
                  <div className="font-mono text-6xl font-bold tracking-tight text-amber-400 md:text-7xl">
                    {nowServing.tokenNo !== null
                      ? `#${nowServing.tokenNo}`
                      : "APPT"}
                  </div>
                  <p className={`${serif} text-2xl font-semibold text-white md:text-3xl`}>
                    {maskPatientName(nowServing.patient.name)}
                  </p>
                  <p className="text-sm text-slate-300">
                    Please proceed to the consultation room.
                  </p>
                </div>
              ) : (
                <div className="mt-10 space-y-2">
                  <p className={`${serif} text-3xl font-semibold text-slate-200`}>
                    Room Available
                  </p>
                  <p className="text-sm text-slate-400">
                    Waiting for the next patient token to be called.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-8 flex items-center gap-2 border-t border-slate-800 pt-4 font-mono text-xs text-slate-400">
              <Icon name="calendar" className="h-3.5 w-3.5 text-teal-400" />
              <span>Queue Date: {todayStr}</span>
            </div>
          </section>

          {/* Up Next Stacked Queue Cards */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Icon name="clock" className="h-4 w-4 text-teal-400" />
                <span>Up Next ({upNext.length})</span>
              </h2>
              <span className="text-xs text-slate-400">In Order of Turn</span>
            </div>

            {upNext.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-500">
                No patients currently waiting in line.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {upNext.slice(0, 6).map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 p-4"
                  >
                    <div className="flex items-center gap-4">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-teal-500/30 bg-teal-950 font-mono text-base font-bold text-teal-300">
                        {item.tokenNo !== null ? `#${item.tokenNo}` : `#${idx + 1}`}
                      </span>
                      <div>
                        <p className="font-semibold text-white">
                          {maskPatientName(item.patient.name)}
                        </p>
                        <p className="text-xs text-slate-400">
                          {item.source === "WALK_IN"
                            ? "Walk-In Token"
                            : "Scheduled Visit"}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        item.status === "CHECKED_IN"
                          ? "bg-teal-500/20 text-teal-300"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {item.status === "CHECKED_IN" ? "Checked In" : "Booked"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}