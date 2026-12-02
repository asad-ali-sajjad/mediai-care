"use client";

import { useState } from "react";
import Link from "next/link";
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

export function ReceptionBoard({
  doctors,
  appointments,
}: {
  doctors: ReceptionDoctor[];
  appointments: ReceptionAppt[];
}) {
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    doctors[0]?.id ?? ""
  );
  const [filterDoctorId, setFilterDoctorId] = useState<string>("ALL");
  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleWalkInSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoctorId) return;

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
        text: `🎫 Token #${res.tokenNo} issued for ${res.patientName}!`,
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
    const res = await changeQueueStatusAction({ appointmentId, status });
    setUpdatingId(null);

    if (!res.success) {
      setFeedback({ type: "error", text: res.error });
    }
  }


  const visibleAppointments =
    filterDoctorId === "ALL"
      ? appointments
      : appointments.filter((a) => a.doctorId === filterDoctorId);

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left Column: Walk-In Registration Card */}
      <section className="lg:col-span-5">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900">
            🎟️ Register Walk-In Patient
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Generates an atomic queue token for immediate clinic check-in.
          </p>

          <form onSubmit={handleWalkInSubmit} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Assign Doctor
              </label>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border bg-white p-2 text-sm"
              >
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} — {doc.specialization} (PKR {doc.fee})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Patient Full Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Ali Hassan"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Mobile Number
              </label>
              <input
                type="tel"
                required
                placeholder="03001234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Visit Note (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Fever, follow-up..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || doctors.length === 0}
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? "Generating Token..." : "Issue Queue Token"}
            </button>
          </form>

          {feedback && (
            <div
              className={`mt-4 rounded-lg border p-3 text-xs font-medium ${
                feedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        {/* Live TV Screen Quick Links */}
        <div className="mt-4 rounded-xl border bg-gray-50 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
            📺 Waiting Room TV Displays
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {doctors.map((doc) => (
              <Link
                key={doc.id}
                href={`/queue/${doc.id}`}
                target="_blank"
                className="rounded-md border bg-white px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
              >
                {doc.name} ↗
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Right Column: Live Clinic Queue Cards */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-gray-900">
            📋 Today&apos;s Clinic Queue ({visibleAppointments.length})
          </h2>

          <select
            value={filterDoctorId}
            onChange={(e) => setFilterDoctorId(e.target.value)}
            className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium text-gray-700"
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
          <div className="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">
            No patients in today&apos;s queue yet.
          </div>
        ) : (
          <div className="space-y-3">
            {visibleAppointments.map((appt) => (
              <div
                key={appt.id}
                className="rounded-xl border bg-white p-4 shadow-sm transition hover:border-gray-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {appt.tokenNo !== null ? (
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
                        #{appt.tokenNo}
                      </span>
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 text-xs font-semibold text-gray-600">
                        WEB
                      </span>
                    )}

                    <div>
                      <h3 className="font-bold text-gray-900">
                        {appt.patientName}
                      </h3>
                      <p className="text-xs text-gray-500">
                        📞 {appt.patientPhone} • 👨‍⚕️ {appt.doctorName}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      appt.status === "IN_PROGRESS"
                        ? "bg-amber-100 text-amber-800"
                        : appt.status === "CHECKED_IN"
                        ? "bg-blue-100 text-blue-800"
                        : appt.status === "COMPLETED"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {appt.status.replace("_", " ")}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
                  <span className="text-gray-600">
                    💬 {appt.reason || "General consultation"}
                  </span>

                  <div className="flex flex-wrap gap-2">
                    {appt.status === "BOOKED" && (
                      <button
                        disabled={updatingId === appt.id}
                        onClick={() =>
                          handleStatusChange(appt.id, "CHECKED_IN")
                        }
                        className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        Check In
                      </button>
                    )}

                    {appt.status === "CHECKED_IN" && (
                      <button
                        disabled={updatingId === appt.id}
                        onClick={() =>
                          handleStatusChange(appt.id, "IN_PROGRESS")
                        }
                        className="rounded-md bg-amber-600 px-3 py-1 font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        Call to Room
                      </button>
                    )}

                    {appt.status === "IN_PROGRESS" && (
                      <button
                        disabled={updatingId === appt.id}
                        onClick={() =>
                          handleStatusChange(appt.id, "COMPLETED")
                        }
                        className="rounded-md bg-emerald-600 px-3 py-1 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Complete Visit
                      </button>
                    )}

                    {(appt.status === "BOOKED" ||
                      appt.status === "CHECKED_IN") && (
                      <button
                        disabled={updatingId === appt.id}
                        onClick={() => handleStatusChange(appt.id, "NO_SHOW")}
                        className="rounded-md border px-2.5 py-1 font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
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