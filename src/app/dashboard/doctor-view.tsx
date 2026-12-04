"use client";

import { useMemo, useState } from "react";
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

type FilterTab = "ALL" | "ACTIVE" | "COMPLETED";

export function DoctorView({ appointments }: { appointments: Appt[] }) {
  const [filter, setFilter] = useState<FilterTab>("ALL");

  const filteredAppointments = useMemo(() => {
    if (filter === "ACTIVE") {
      return appointments.filter((a) =>
        ["BOOKED", "CHECKED_IN", "IN_PROGRESS"].includes(a.status)
      );
    }
    if (filter === "COMPLETED") {
      return appointments.filter((a) => a.status === "COMPLETED");
    }
    return appointments;
  }, [appointments, filter]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-[family-name:var(--font-serif)] text-2xl font-semibold tracking-tight text-slate-900">
            Patient Schedule
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Review appointments, open consultations, and access clinical tools.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/doctor/knowledge"
            prefetch={true}
            className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            Clinical Knowledge RAG
          </Link>

          <Link
            href="/doctor/skin-ai"
            prefetch={true}
            className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
            Skin-Lesion AI Screening
          </Link>
        </div>
      </div>

      {/* Quick Filter Pills */}
      {appointments.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "ALL", label: `All (${appointments.length})` },
              {
                id: "ACTIVE",
                label: `Active (${
                  appointments.filter((a) =>
                    ["BOOKED", "CHECKED_IN", "IN_PROGRESS"].includes(a.status)
                  ).length
                })`,
              },
              {
                id: "COMPLETED",
                label: `Completed (${
                  appointments.filter((a) => a.status === "COMPLETED").length
                })`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.id
                  ? "border-teal-800 bg-teal-800 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Empty State */}
      {filteredAppointments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <svg
              className="h-6 w-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <p className="mt-4 text-sm font-medium text-slate-700">
            No appointments in this view
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Your scheduled visits will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredAppointments.map((a) => (
            <article
              key={a.id}
              className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-6"
            >
              {/* Left: Patient Info */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  {a.tokenNo !== null && (
                    <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800">
                      Token #{a.tokenNo}
                    </span>
                  )}
                  <h3 className="font-[family-name:var(--font-serif)] text-lg font-semibold text-slate-900">
                    {a.patient.name}
                  </h3>
                </div>

                <div className="mt-2 space-y-1.5 text-sm text-slate-600">
                  <p className="flex items-center gap-2">
                    <svg
                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                    {a.patient.phone}
                  </p>

                  <p className="flex items-start gap-2">
                    <svg
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    <span>
                      <span className="font-medium text-slate-700">Reason:</span>{" "}
                      {a.reason || "Checkup"}
                    </span>
                  </p>

                  {a.visit?.diagnosisText && (
                    <p className="flex items-start gap-2 text-emerald-700">
                      <svg
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                      </svg>
                      <span>
                        <span className="font-medium">Diagnosis:</span>{" "}
                        {a.visit.diagnosisText}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Time + Status + Action */}
              <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-3">
                <div className="text-right">
                  <p className="text-sm font-semibold text-teal-800">
                    {new Date(a.startsAt).toLocaleString("en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Karachi",
                    })}
                  </p>
                  <span
                    className={`mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      a.status === "BOOKED"
                        ? "border border-blue-200 bg-blue-50 text-blue-800"
                        : a.status === "COMPLETED"
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border border-slate-200 bg-slate-100 text-slate-700"
                    }`}
                  >
                    {a.status}
                  </span>
                </div>

                <Link
                  href={`/doctor/consult/${a.id}`}
                  prefetch={true}
                  className="inline-flex items-center justify-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                >
                  {a.visit ? "View / Edit Note" : "Open Consult"}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}