"use client";

import { useState } from "react";
import { cancelAppointmentAction } from "./actions";
import Link from "next/link";

type Appt = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  reason: string | null;
  fee: number | null;
  doctor: {
    qualification: string | null;
    user: { name: string };
    clinic: { name: string };
    specialization: { name: string };
  };
  visit: {
    diagnosisText: string | null;
    advice: string | null;
  } | null;
};

type PatientDoc = {
  id: string;
  fileName: string;
  type: string;
  createdAt: Date;
  clinic: { name: string };
};

export function PatientView({
  appointments,
  documents = [],
}: {
  appointments: Appt[];
  documents?: PatientDoc[];
}) {
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [optimisticCancelledIds, setOptimisticCancelledIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  async function handleCancel(id: string) {
    if (!reason.trim() || loading) return;
    setLoading(true);
    setFeedback(null);

    const res = await cancelAppointmentAction(id, reason.trim());
    setLoading(false);

    if (res.success) {
      setOptimisticCancelledIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setCancelingId(null);
      setReason("");
      setFeedback({ text: "Appointment cancelled successfully.", isError: false });
    } else {
      setFeedback({
        text: res.error || "Could not cancel appointment.",
        isError: true,
      });
    }
  }

  return (
    <div className="space-y-10">
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.isError
              ? "border-rose-200 bg-rose-50 text-rose-900"
              : "border-teal-200 bg-teal-50 text-teal-900"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-md px-2 py-1 text-xs font-semibold opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Appointments Section */}
      <section className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-[family-name:var(--font-serif)] text-2xl font-semibold tracking-tight text-slate-900">
              My Appointments
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              View upcoming visits, past consultations, and manage bookings.
            </p>
          </div>

          <Link
            href="/doctors"
            prefetch={true}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Book New Appointment
          </Link>
        </div>

        {appointments.length === 0 ? (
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
              You have no active appointments
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Book a visit with a doctor to get started.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {appointments.map((a) => {
              const effectiveStatus = optimisticCancelledIds.includes(a.id)
                ? "CANCELLED"
                : a.status;

              return (
                <article
                  key={a.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6"
                >
                  {/* Header */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-teal-800">
                        {a.doctor.specialization.name}
                      </span>
                      <h3 className="mt-2 font-[family-name:var(--font-serif)] text-lg font-semibold text-slate-900">
                        {a.doctor.user.name}
                        {a.doctor.qualification
                          ? ` (${a.doctor.qualification})`
                          : ""}
                      </h3>
                      <p className="mt-0.5 text-sm text-slate-500">
                        {a.doctor.clinic.name}
                      </p>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold ${
                        effectiveStatus === "BOOKED"
                          ? "border border-blue-200 bg-blue-50 text-blue-800"
                          : effectiveStatus === "COMPLETED"
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border border-rose-200 bg-rose-50 text-rose-800"
                      }`}
                    >
                      {effectiveStatus}
                    </span>
                  </div>

                  {/* Details */}
                  <div className="mt-5 grid gap-3 text-sm text-slate-700 sm:grid-cols-3">
                    <div className="flex items-start gap-2.5">
                      <svg
                        className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <div>
                        <p className="font-medium text-slate-900">
                          {new Date(a.startsAt).toLocaleString("en-GB", {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: "Asia/Karachi",
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <svg
                        className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Reason
                        </p>
                        <p className="font-medium text-slate-900">
                          {a.reason || "N/A"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <svg
                        className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="12" y1="1" x2="12" y2="23" />
                        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                      </svg>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Fee
                        </p>
                        <p className="font-medium text-slate-900">
                          PKR {(a.fee ?? 0).toLocaleString("en-PK")}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Visit notes */}
                  {a.visit && (
                    <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                      <div className="flex items-start gap-2.5">
                        <svg
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                        </svg>
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-emerald-900">
                            Diagnosis: {a.visit.diagnosisText || "Recorded"}
                          </p>
                          {a.visit.advice && (
                            <p className="whitespace-pre-line text-sm leading-relaxed text-emerald-950/90">
                              {a.visit.advice}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Cancel flow */}
                  {effectiveStatus === "BOOKED" && (
                    <div className="mt-5 border-t border-slate-100 pt-4">
                      {cancelingId === a.id ? (
                        <div className="space-y-3">
                          <label
                            htmlFor={`cancel-reason-${a.id}`}
                            className="block text-sm font-medium text-slate-700"
                          >
                            Reason for cancellation
                          </label>
                          <input
                            id={`cancel-reason-${a.id}`}
                            type="text"
                            placeholder="Please provide a short reason..."
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleCancel(a.id);
                              }
                            }}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleCancel(a.id)}
                              disabled={loading || !reason.trim()}
                              className="inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {loading ? "Cancelling…" : "Confirm Cancel"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCancelingId(null);
                                setReason("");
                              }}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setCancelingId(a.id);
                          }}
                          className="text-sm font-medium text-rose-600 transition-colors hover:text-rose-700 hover:underline"
                        >
                          Cancel Appointment
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Documents Vault */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-[family-name:var(--font-serif)] text-xl font-semibold tracking-tight text-slate-900">
              My Medical Reports &amp; Prescriptions
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Secure documents shared by your clinics
            </p>
          </div>
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
            {documents.length} file{documents.length !== 1 ? "s" : ""}
          </span>
        </div>

        {documents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <p className="mt-3 text-sm font-medium text-slate-700">
              No lab reports or prescriptions yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Documents uploaded by your clinics will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <svg
                      className="h-4 w-4 shrink-0 text-teal-700"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {doc.fileName}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {doc.clinic.name} · {doc.type}
                  </p>
                </div>

                <a
                  href={`/api/documents/${doc.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                >
                  View
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <polyline points="15 3 21 3 21 9" />
                    <line x1="10" y1="14" x2="21" y2="3" />
                  </svg>
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}