"use client";

import { useState } from "react";
import Link from "next/link";
import {
  onboardClinicAction,
  toggleClinicStatusAction,
  triggerOutboxSweepAction,
} from "./actions";

export type SerializedPlatformClinic = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  timezone: string;
  isActive: boolean;
  publicBookingEnabled: boolean;
  doctorCount: number;
  patientCount: number;
  appointmentCount: number;
  primaryAdminName: string | null;
  primaryAdminEmail: string | null;
  createdAtIso: string;
};

export type OutboxHealthSummary = {
  queued: number;
  sent: number;
  failed: number;
};

function slugifyClinicName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function SuperPortal({
  clinics,
  outbox,
}: {
  clinics: SerializedPlatformClinic[];
  outbox: OutboxHealthSummary;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [clinicPhone, setClinicPhone] = useState("");
  const [clinicEmail, setClinicEmail] = useState("");
  const [timezone, setTimezone] = useState("Asia/Karachi");

  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [busyClinicId, setBusyClinicId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function handleNameChange(nextName: string) {
    setName(nextName);
    if (!slugEdited) {
      setSlug(slugifyClinicName(nextName));
    }
  }

  async function handleOnboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const res = await onboardClinicAction({
      name,
      slug,
      city: city.trim() || null,
      address: address.trim() || null,
      clinicPhone: clinicPhone.trim() || null,
      clinicEmail: clinicEmail.trim() || null,
      timezone,
      adminName,
      adminEmail,
      adminPhone,
      adminPassword,
    });

    setSubmitting(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: `🏥 Partner clinic "${name}" and admin account provisioned!`,
      });
      setName("");
      setSlug("");
      setSlugEdited(false);
      setCity("");
      setAddress("");
      setClinicPhone("");
      setClinicEmail("");
      setAdminName("");
      setAdminEmail("");
      setAdminPhone("");
      setAdminPassword("");
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleToggleClinic(clinicId: string, nextActive: boolean) {
    setBusyClinicId(clinicId);
    setFeedback(null);

    const res = await toggleClinicStatusAction({
      clinicId,
      isActive: nextActive,
    });

    setBusyClinicId(null);

    if (res.success) {
      setFeedback({
        type: "success",
        text: nextActive
          ? "✅ Clinic activated on platform."
          : "⏸️ Clinic suspended.",
      });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleManualCronSweep() {
    setSweeping(true);
    setFeedback(null);

    const res = await triggerOutboxSweepAction();
    setSweeping(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: `📬 Outbox sweep complete — Reminders checked: ${res.stats.remindersScanned}, Sent: ${res.stats.sent}, Retried: ${res.stats.retried}, Failed: ${res.stats.failed}.`,
      });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  const totalDoctors = clinics.reduce((sum, c) => sum + c.doctorCount, 0);
  const totalAppointments = clinics.reduce(
    (sum, c) => sum + c.appointmentCount,
    0
  );

  return (
    <div className="space-y-6">
      {/* Platform KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500">Partner Clinics</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">
            {clinics.length}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">
            {clinics.filter((c) => c.isActive).length} active tenants
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500">
            Platform Clinicians
          </p>
          <p className="mt-1 text-2xl font-bold text-indigo-700">
            {totalDoctors}
          </p>
          <p className="mt-0.5 text-[11px] text-gray-500">
            Across all clinics
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500">
            Total Bookings
          </p>
          <p className="mt-1 text-2xl font-bold text-gray-900">
            {totalAppointments.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-gray-500">
            Online &amp; walk-in visits
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-500">
              Outbox &amp; Daily Cron
            </p>
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
              08:00 UTC
            </span>
          </div>
          <p className="text-xs text-gray-700">
            <strong className="text-emerald-700">{outbox.sent}</strong> sent •{" "}
            <strong className="text-amber-700">{outbox.queued}</strong> queued •{" "}
            <strong className="text-red-600">{outbox.failed}</strong> failed
          </p>
          <button
            type="button"
            disabled={sweeping}
            onClick={handleManualCronSweep}
            className="w-full rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
          >
            {sweeping ? "Running Sweep..." : "⚡ Run Outbox Sweep Now"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border p-4 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Card: Onboard New Partner Clinic */}
        <section className="lg:col-span-5">
          <form
            onSubmit={handleOnboardSubmit}
            className="space-y-4 rounded-xl border bg-white p-5 shadow-sm"
          >
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                🏥 Onboard New Partner Clinic
              </h2>
              <p className="text-xs text-gray-500">
                Creates an isolated clinic tenant and provisions its primary
                Clinic Admin login in one atomic transaction.
              </p>
            </div>

            <div className="space-y-3 border-t pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                1. Clinic Tenant Details
              </p>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  Clinic Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Gulberg Skin & Laser Clinic"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    URL Slug *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="gulberg-skin-clinic"
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(e.target.value.toLowerCase());
                    }}
                    className="mt-1 w-full rounded-lg border p-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    City
                  </label>
                  <input
                    type="text"
                    placeholder="Lahore"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1 w-full rounded-lg border p-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Clinic Phone
                  </label>
                  <input
                    type="tel"
                    placeholder="03001234567"
                    value={clinicPhone}
                    onChange={(e) => setClinicPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border p-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Timezone *
                  </label>
                  <input
                    type="text"
                    required
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="mt-1 w-full rounded-lg border p-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  Address
                </label>
                <input
                  type="text"
                  placeholder="Main Boulevard, Gulberg III"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-3 border-t pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                2. Primary Clinic Administrator
              </p>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  Admin Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Dr. Ayesha Tariq"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Admin Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="admin@clinic.pk"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border p-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Admin Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="03009876543"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border p-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  Initial Password (Min 8 chars) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="••••••••"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-2 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? "Provisioning Tenant..." : "Create Clinic & Admin"}
            </button>
          </form>
        </section>

        {/* Right Column: Stacked Partner Clinic Cards */}
        <section className="space-y-4 lg:col-span-7">
          <h2 className="text-lg font-bold text-gray-900">
            🌐 Registered Partner Clinics ({clinics.length})
          </h2>

          {clinics.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">
              No clinics registered yet.
            </div>
          ) : (
            <div className="space-y-3">
              {clinics.map((c) => (
                <div
                  key={c.id}
                  className="space-y-3 rounded-xl border bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-gray-900">
                          {c.name}
                        </h3>
                        <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-[11px] text-gray-600">
                          /{c.slug}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        {c.city || "City Unspecified"} • {c.timezone}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        c.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {c.isActive ? "ACTIVE" : "SUSPENDED"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg border bg-gray-50 p-3 text-center text-xs">
                    <div>
                      <span className="block font-bold text-gray-900">
                        {c.doctorCount}
                      </span>
                      <span className="text-[11px] text-gray-500">Doctors</span>
                    </div>
                    <div>
                      <span className="block font-bold text-gray-900">
                        {c.patientCount}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        Patients
                      </span>
                    </div>
                    <div>
                      <span className="block font-bold text-gray-900">
                        {c.appointmentCount}
                      </span>
                      <span className="text-[11px] text-gray-500">Visits</span>
                    </div>
                  </div>

                  {c.primaryAdminEmail && (
                    <p className="text-xs text-gray-600">
                      👤 Primary Admin:{" "}
                      <strong>{c.primaryAdminName ?? "Clinic Admin"}</strong> (
                      {c.primaryAdminEmail})
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                    <Link
                      href={`/admin?clinicId=${c.id}`}
                      className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Manage Clinic in /admin →
                    </Link>

                    <button
                      type="button"
                      disabled={busyClinicId === c.id}
                      onClick={() => handleToggleClinic(c.id, !c.isActive)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                        c.isActive
                          ? "border-red-200 text-red-600 hover:bg-red-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      {busyClinicId === c.id
                        ? "Updating..."
                        : c.isActive
                        ? "Suspend Clinic"
                        : "Activate Clinic"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}