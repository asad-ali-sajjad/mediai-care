import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { AutoRefresh } from "./auto-refresh";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ doctorId: string }>;
};

function maskPatientName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] ?? "Patient";
  return `${parts[0]} ${parts[1][0]?.toUpperCase()}.`;
}

export default async function LiveQueuePage({ params }: PageProps) {
  const { doctorId } = await params;

  const doctor = await db.doctor.findUnique({
    where: { id: doctorId },
    include: {
      user: { select: { name: true } },
      clinic: { select: { name: true, city: true } },
      specialization: { select: { name: true } },
    },
  });

  if (!doctor || !doctor.isActive) {
    notFound();
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayDate = new Date(`${todayStr}T00:00:00Z`);

  const queue = await db.appointment.findMany({
    where: {
      doctorId: doctor.id,
      apptDate: todayDate,
      status: { in: ["IN_PROGRESS", "CHECKED_IN", "BOOKED"] },
    },
    include: {
      patient: { select: { name: true } },
    },
    orderBy: [{ tokenNo: "asc" }, { startsAt: "asc" }],
  });

  const nowServing = queue.find((a) => a.status === "IN_PROGRESS") ?? null;
  const upNext = queue.filter((a) => a.id !== nowServing?.id);

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white md:p-10">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Top Clinic & Doctor Banner */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-400">
              {doctor.clinic.name} • {doctor.clinic.city}
            </p>
            <h1 className="mt-1 text-2xl font-bold md:text-3xl">
              {doctor.user.name}
            </h1>
            <p className="text-sm text-slate-400">{doctor.specialization.name}</p>
          </div>

          <AutoRefresh intervalSeconds={15} />
        </header>

        {/* Main Display Cards */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Now Serving Hero Card */}
          <section className="flex flex-col justify-between rounded-2xl border-2 border-amber-500/60 bg-gradient-to-br from-amber-500/20 to-slate-900 p-8 lg:col-span-6">
            <div>
              <span className="inline-block rounded-md bg-amber-500 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950">
                🔔 Now Serving
              </span>

              {nowServing ? (
                <div className="mt-8 space-y-3">
                  <div className="text-6xl font-black tracking-tight text-amber-400 md:text-7xl">
                    {nowServing.tokenNo !== null
                      ? `#${nowServing.tokenNo}`
                      : "APPT"}
                  </div>
                  <p className="text-2xl font-bold text-white md:text-3xl">
                    {maskPatientName(nowServing.patient.name)}
                  </p>
                  <p className="text-sm text-slate-300">
                    Please proceed to the consultation room.
                  </p>
                </div>
              ) : (
                <div className="mt-10 space-y-2">
                  <p className="text-3xl font-bold text-slate-300">
                    Room Available
                  </p>
                  <p className="text-sm text-slate-400">
                    Waiting for the next patient token to be called.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-8 border-t border-slate-800 pt-4 text-xs text-slate-400">
              📅 Queue Date: {todayStr}
            </div>
          </section>

          {/* Up Next Stacked Queue Cards */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 className="text-lg font-bold text-white">
                ⏳ Up Next ({upNext.length})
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
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600/20 text-base font-extrabold text-indigo-400">
                        {item.tokenNo !== null ? `#${item.tokenNo}` : `#${idx + 1}`}
                      </span>
                      <div>
                        <p className="font-bold text-white">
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
                          ? "bg-emerald-500/20 text-emerald-300"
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