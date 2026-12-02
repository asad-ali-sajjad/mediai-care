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

  async function handleCancel(id: string) {
    if (!reason.trim()) return;
    setLoading(true);
    const res = await cancelAppointmentAction(id, reason);
    setLoading(false);
    if (res.success) {
      setCancelingId(null);
      setReason("");
    } else {
      alert("Could not cancel appointment.");
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">My Appointments</h2>
          <Link
            href="/doctors"
            className="rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            + Book New Appointment
          </Link>
        </div>

        {appointments.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-gray-500">
            You have no active appointments.
          </div>
        ) : (
          <div className="grid gap-4">
            {appointments.map((a) => (
              <div
                key={a.id}
                className="space-y-3 rounded-lg border bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-semibold uppercase text-indigo-600">
                      {a.doctor.specialization.name}
                    </span>
                    <h3 className="font-bold text-gray-900">
                      {a.doctor.user.name}
                      {a.doctor.qualification ? ` (${a.doctor.qualification})` : ""}
                    </h3>
                    <p className="text-sm text-gray-500">{a.doctor.clinic.name}</p>
                  </div>
                  <span
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      a.status === "BOOKED"
                        ? "bg-blue-100 text-blue-800"
                        : a.status === "COMPLETED"
                        ? "bg-green-100 text-green-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {a.status}
                  </span>
                </div>

                <div className="text-sm text-gray-700">
                  <p>
                    📅 <span className="font-medium">Time:</span>{" "}
                    {new Date(a.startsAt).toLocaleString()}
                  </p>
                  <p>
                    💬 <span className="font-medium">Reason:</span>{" "}
                    {a.reason || "N/A"}
                  </p>
                  <p>
                    💰 <span className="font-medium">Fee:</span> PKR {a.fee ?? 0}
                  </p>
                </div>

                {a.visit && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs space-y-1">
                    <p className="font-bold text-emerald-900">
                      🩺 Diagnosis: {a.visit.diagnosisText || "Recorded"}
                    </p>
                    {a.visit.advice && (
                      <p className="whitespace-pre-line text-emerald-950">
                        {a.visit.advice}
                      </p>
                    )}
                  </div>
                )}

                {a.status === "BOOKED" && (
                  <div className="border-t pt-3">
                    {cancelingId === a.id ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          placeholder="Reason for cancellation..."
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          className="w-full rounded border p-2 text-sm"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleCancel(a.id)}
                            disabled={loading || !reason.trim()}
                            className="rounded bg-red-600 px-3 py-1 text-xs text-white disabled:opacity-50"
                          >
                            Confirm Cancel
                          </button>
                          <button
                            onClick={() => setCancelingId(null)}
                            className="rounded border px-3 py-1 text-xs text-gray-600"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setCancelingId(a.id)}
                        className="text-xs font-medium text-red-600 hover:underline"
                      >
                        Cancel Appointment
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Patient Medical Documents Vault */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-gray-900">
          🔐 My Medical Reports & Prescriptions ({documents.length})
        </h2>

        {documents.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-xs text-gray-500">
            No lab reports or prescriptions uploaded yet.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded-lg border bg-white p-3.5 shadow-sm"
              >
                <div>
                  <p className="text-sm font-bold text-gray-900">{doc.fileName}</p>
                  <p className="text-xs text-gray-500">
                    {doc.clinic.name} • {doc.type}
                  </p>
                </div>
                <a
                  href={`/api/documents/${doc.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  View ↗
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}