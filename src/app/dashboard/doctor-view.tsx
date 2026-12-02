import Link from "next/link";

type Appt = {
  id: string;
  startsAt: Date;
  status: string;
  reason: string | null;
  tokenNo: number | null;
  patient: { name: string; phone: string };
  visit: { diagnosisText: string | null } | null;
};

export function DoctorView({ appointments }: { appointments: Appt[] }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-gray-900">
          Today&apos;s Patient Schedule
        </h2>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/doctor/knowledge"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            📚 Clinical Knowledge RAG
          </Link>

          <Link
            href="/doctor/skin-ai"
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            🔬 Skin-Lesion AI Screening
          </Link>
        </div>
      </div>

      {appointments.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-gray-500">
          No appointments scheduled yet.
        </div>
      ) : (
        <div className="grid gap-3">
          {appointments.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-center gap-2">
                  {a.tokenNo !== null && (
                    <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700">
                      Token #{a.tokenNo}
                    </span>
                  )}
                  <h3 className="font-bold text-gray-900">{a.patient.name}</h3>
                </div>
                <p className="text-sm text-gray-500">📞 {a.patient.phone}</p>
                <p className="mt-1 text-xs text-gray-600">
                  💬 Reason: {a.reason || "Checkup"}
                </p>
                {a.visit?.diagnosisText && (
                  <p className="mt-1 text-xs font-medium text-emerald-700">
                    🩺 Diagnosis: {a.visit.diagnosisText}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className="block text-sm font-semibold text-indigo-600">
                    {new Date(a.startsAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                    {a.status}
                  </span>
                </div>

                <Link
                  href={`/doctor/consult/${a.id}`}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  {a.visit ? "View / Edit Note" : "Open Consult"}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}