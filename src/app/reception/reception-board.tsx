"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/landing/Icon";
import { registerWalkInAction, changeQueueStatusAction } from "./actions";

export type QueueStatus =
  | "BOOKED"
  | "CHECKED_IN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "NO_SHOW"
  | "CANCELLED";

export type ReceptionDoctor = {
  id: string;
  name: string;
  specialization: string;
  fee: number;
};

export type ReceptionAppt = {
  id: string;
  doctorId: string;
  doctorName: string;
  patientName: string;
  patientPhone: string;
  startsAtIso: string;
  status: QueueStatus;
  source: string;
  tokenNo: number | null;
  reason: string | null;
};

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20";

export function ReceptionBoard({
  doctors,
  appointments,
}: {
  doctors: ReceptionDoctor[];
  appointments: ReceptionAppt[];
}) {
  const router = useRouter();
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    doctors[0]?.id ?? ""
  );
  const [filterDoctorId, setFilterDoctorId] = useState<string>("ALL");
  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [optimisticStatuses, setOptimisticStatuses] = useState<
    Record<string, QueueStatus>
  >({});
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Sync fresh server props and clear superseded optimistic overrides
  useEffect(() => {
    setOptimisticStatuses((prev) => {
      if (Object.keys(prev).length === 0) return prev;
      const next: Record<string, QueueStatus> = {};
      for (const appt of appointments) {
        if (prev[appt.id] && prev[appt.id] !== appt.status) {
          next[appt.id] = prev[appt.id];
        }
      }
      return next;
    });
  }, [appointments]);

  // Visibility-aware background refresh for live online bookings
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 15000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [router]);

  async function handleWalkInSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoctorId || submitting) return;

    setSubmitting(true);
    setFeedback(null);

    const res = await registerWalkInAction({
      doctorId: selectedDoctorId,
      patientName,
      phone,
      reason: reason.trim() || undefined,
    });

    setSubmitting(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: `Token #${res.tokenNo} issued for ${res.patientName}.`,
      });
      setPatientName("");
      setPhone("");
      setReason("");
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleStatusChange(
    appointmentId: string,
    status: Exclude<QueueStatus, "BOOKED">
  ) {
    setUpdatingId(appointmentId);
    setOptimisticStatuses((prev) => ({ ...prev, [appointmentId]: status }));

    const res = await changeQueueStatusAction({ appointmentId, status });
    setUpdatingId(null);

    if (!res.success) {
      setOptimisticStatuses((prev) => {
        const copy = { ...prev };
        delete copy[appointmentId];
        return copy;
      });
      setFeedback({ type: "error", text: res.error });
    }
  }

  const visibleAppointments = useMemo(() => {
    const merged = appointments.map((a) => ({
      ...a,
      status: optimisticStatuses[a.id] ?? a.status,
    }));
    if (filterDoctorId === "ALL") return merged;
    return merged.filter((a) => a.doctorId === filterDoctorId);
  }, [appointments, optimisticStatuses, filterDoctorId]);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-12">
      {/* Left Column: Walk-In Registration & Waiting Room TV Links */}
      <section className="space-y-5 lg:sticky lg:top-6 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
              <Icon name="calendar" className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Register Walk-In Patient
              </h2>
              <p className="text-xs text-slate-500">
                Generates an atomic queue token for immediate clinic check-in.
              </p>
            </div>
          </div>

          <form onSubmit={handleWalkInSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Assign Doctor <span className="text-teal-700">*</span>
              </label>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                required
                className={inputClass}
              >
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} — {doc.specialization} (PKR {doc.fee})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Patient Full Name <span className="text-teal-700">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Ali Hassan"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mobile Number <span className="text-teal-700">*</span>
              </label>
              <input
                type="tel"
                required
                placeholder="03001234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Visit Note (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Fever, follow-up..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={submitting || doctors.length === 0}
              className="w-full rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Generating Token..." : "Issue Queue Token"}
            </button>
          </form>

          {feedback && (
            <div
              role="status"
              className={`mt-4 flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === "success"
                  ? "border-teal-200 bg-teal-50 text-teal-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              <Icon
                name={feedback.type === "success" ? "check" : "shield"}
                className={`h-4 w-4 shrink-0 ${
                  feedback.type === "success" ? "text-teal-700" : "text-rose-700"
                }`}
              />
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        {/* Live TV Screen Quick Links */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Icon name="eye" className="h-4 w-4 text-teal-700" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Waiting Room TV Displays
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Open live token boards in a separate window for lobby screens.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {doctors.map((doc) => (
              <Link
                key={doc.id}
                href={`/queue/${doc.id}`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
              >
                <span>{doc.name}</span>
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Right Column: Live Clinic Queue Cards */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-slate-900">
              Today&apos;s Clinic Queue
            </h2>
            <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
              {visibleAppointments.length}
            </span>
          </div>

          <select
            value={filterDoctorId}
            onChange={(e) => setFilterDoctorId(e.target.value)}
            aria-label="Filter queue by doctor"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          >
            <option value="ALL">All Doctors</option>
            {doctors.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name}
              </option>
            ))}
          </select>
        </div>

        {visibleAppointments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              Queue is currently empty
            </p>
            <p className="mt-1 text-xs text-slate-500">
              No patients are scheduled or checked in for this selection yet.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleAppointments.map((appt) => (
              <div
                key={appt.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    {appt.tokenNo !== null ? (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-teal-800 font-mono text-sm font-bold text-white shadow-sm">
                        #{appt.tokenNo}
                      </span>
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 font-mono text-xs font-semibold text-slate-700">
                        WEB
                      </span>
                    )}

                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {appt.patientName}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono text-slate-600">
                          {appt.patientPhone}
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">
                          •
                        </span>
                        <span className="font-medium text-slate-700">
                          {appt.doctorName}
                        </span>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                      appt.status === "IN_PROGRESS"
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : appt.status === "CHECKED_IN"
                        ? "border-sky-200 bg-sky-50 text-sky-900"
                        : appt.status === "COMPLETED"
                        ? "border-teal-200 bg-teal-50 text-teal-800"
                        : appt.status === "NO_SHOW" || appt.status === "CANCELLED"
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-slate-200 bg-slate-100 text-slate-700"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        appt.status === "IN_PROGRESS"
                          ? "bg-amber-500"
                          : appt.status === "CHECKED_IN"
                          ? "bg-sky-600"
                          : appt.status === "COMPLETED"
                          ? "bg-teal-600"
                          : appt.status === "NO_SHOW" || appt.status === "CANCELLED"
                          ? "bg-rose-600"
                          : "bg-slate-500"
                      }`}
                    />
                    {appt.status.replace("_", " ")}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs">
                  <span className="text-slate-600">
                    <span className="font-medium text-slate-500">Reason:</span>{" "}
                    {appt.reason || "General consultation"}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {appt.status === "BOOKED" && (
                      <button
                        type="button"
                        disabled={updatingId === appt.id}
                        onClick={() =>
                          handleStatusChange(appt.id, "CHECKED_IN")
                        }
                        className="rounded-lg bg-teal-800 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"
                      >
                        Check In
                      </button>
                    )}

                    {appt.status === "CHECKED_IN" && (
                      <button
                        type="button"
                        disabled={updatingId === appt.id}
                        onClick={() =>
                          handleStatusChange(appt.id, "IN_PROGRESS")
                        }
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-950 transition-colors hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:opacity-50"
                      >
                        Call to Room
                      </button>
                    )}

                    {appt.status === "IN_PROGRESS" && (
                      <button
                        type="button"
                        disabled={updatingId === appt.id}
                        onClick={() =>
                          handleStatusChange(appt.id, "COMPLETED")
                        }
                        className="rounded-lg bg-teal-800 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"
                      >
                        Complete Visit
                      </button>
                    )}

                    {(appt.status === "BOOKED" ||
                      appt.status === "CHECKED_IN") && (
                      <button
                        type="button"
                        disabled={updatingId === appt.id}
                        onClick={() => handleStatusChange(appt.id, "NO_SHOW")}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"
                      >
                        No-Show
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}