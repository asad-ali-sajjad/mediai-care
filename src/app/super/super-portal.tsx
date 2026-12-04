"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/landing/Icon";
import {
  onboardClinicAction,
  toggleClinicStatusAction,
  triggerOutboxSweepAction,
} from "./actions";

const serif = "font-[family-name:var(--font-serif)]";

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20";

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

  // UI-only directory filter state
  const [clinicSearch, setClinicSearch] = useState("");
  const [tenantFilter, setTenantFilter] = useState<
    "ALL" | "ACTIVE" | "SUSPENDED"
  >("ALL");

  const [submitting, setSubmitting] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [busyClinicId, setBusyClinicId] = useState<string | null>(null);
  const [optimisticActive, setOptimisticActive] = useState<
    Record<string, boolean>
  >({});
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setOptimisticActive((prev) => {
      if (Object.keys(prev).length === 0) return prev;
      const next: Record<string, boolean> = {};
      for (const c of clinics) {
        if (typeof prev[c.id] === "boolean" && prev[c.id] !== c.isActive) {
          next[c.id] = prev[c.id];
        }
      }
      return next;
    });
  }, [clinics]);

  function handleNameChange(nextName: string) {
    setName(nextName);
    if (!slugEdited) {
      setSlug(slugifyClinicName(nextName));
    }
  }

  async function handleOnboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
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
        text: `Partner clinic "${name}" and admin account provisioned.`,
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
    setOptimisticActive((prev) => ({ ...prev, [clinicId]: nextActive }));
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
          ? "Clinic activated on platform."
          : "Clinic suspended.",
      });
    } else {
      setOptimisticActive((prev) => {
        const copy = { ...prev };
        delete copy[clinicId];
        return copy;
      });
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleManualCronSweep() {
    if (sweeping) return;
    setSweeping(true);
    setFeedback(null);

    const res = await triggerOutboxSweepAction();
    setSweeping(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: `Outbox sweep complete — Reminders checked: ${res.stats.remindersScanned}, Sent: ${res.stats.sent}, Retried: ${res.stats.retried}, Failed: ${res.stats.failed}.`,
      });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  const effectiveClinics = useMemo(
    () =>
      clinics.map((c) => ({
        ...c,
        isActive:
          typeof optimisticActive[c.id] === "boolean"
            ? optimisticActive[c.id]
            : c.isActive,
      })),
    [clinics, optimisticActive]
  );

  const { totalDoctors, totalAppointments, activeTenantsCount } = useMemo(() => {
    let docs = 0;
    let appts = 0;
    let active = 0;
    for (const c of effectiveClinics) {
      docs += c.doctorCount;
      appts += c.appointmentCount;
      if (c.isActive) active += 1;
    }
    return {
      totalDoctors: docs,
      totalAppointments: appts,
      activeTenantsCount: active,
    };
  }, [effectiveClinics]);

  const filteredClinics = useMemo(() => {
    const q = clinicSearch.trim().toLowerCase();
    return effectiveClinics.filter((c) => {
      if (tenantFilter === "ACTIVE" && !c.isActive) return false;
      if (tenantFilter === "SUSPENDED" && c.isActive) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.city ?? "").toLowerCase().includes(q) ||
        (c.primaryAdminName ?? "").toLowerCase().includes(q)
      );
    });
  }, [effectiveClinics, tenantFilter, clinicSearch]);

  return (
    <div className="space-y-6">
      {/* Platform KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Partner Clinics
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
              <Icon name="shield" className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {effectiveClinics.length}
          </p>
          <p className="mt-1 text-xs font-medium text-teal-800">
            {activeTenantsCount} active tenant
            {activeTenantsCount === 1 ? "" : "s"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Platform Clinicians
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
              <Icon name="pulse" className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-teal-800">
            {totalDoctors}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across all clinics</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Bookings
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Icon name="calendar" className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {totalAppointments.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Online &amp; walk-in visits
          </p>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Outbox &amp; Daily Cron
            </p>
            <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-800">
              08:00 UTC
            </span>
          </div>
          <p className="font-mono text-xs text-slate-700">
            <strong className="text-teal-800">{outbox.sent}</strong> sent •{" "}
            <strong className="text-amber-700">{outbox.queued}</strong> queued •{" "}
            <strong className="text-rose-700">{outbox.failed}</strong> failed
          </p>
          <button
            type="button"
            disabled={sweeping}
            onClick={handleManualCronSweep}
            className="w-full rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"
          >
            {sweeping ? "Running Sweep..." : "Run Outbox Sweep Now"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-sm font-medium shadow-sm ${
            feedback.type === "success"
              ? "border-teal-200 bg-teal-50 text-teal-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-3">
            <Icon
              name={feedback.type === "success" ? "check" : "shield"}
              className={`h-4 w-4 shrink-0 ${
                feedback.type === "success" ? "text-teal-700" : "text-rose-700"
              }`}
            />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Left Card: Onboard New Partner Clinic */}
        <section className="lg:sticky lg:top-6 lg:col-span-5">
          <form
            onSubmit={handleOnboardSubmit}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
                <Icon name="shield" className="h-5 w-5" />
              </div>
              <div>
                <h2
                  className={`${serif} text-lg font-semibold text-slate-900`}
                >
                  Onboard Partner Clinic
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                  Creates an isolated clinic tenant and provisions its primary
                  Clinic Admin login in one atomic transaction.
                </p>
              </div>
            </div>

            <div className="space-y-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                1. Clinic Tenant Details
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Clinic Name <span className="text-teal-700">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Gulberg Skin & Laser Clinic"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    URL Slug <span className="text-teal-700">*</span>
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
                    className={`${inputClass} font-mono text-xs`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    City
                  </label>
                  <input
                    type="text"
                    placeholder="Lahore"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Clinic Phone
                  </label>
                  <input
                    type="tel"
                    placeholder="03001234567"
                    value={clinicPhone}
                    onChange={(e) => setClinicPhone(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Timezone <span className="text-teal-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className={`${inputClass} font-mono text-xs`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Address
                </label>
                <input
                  type="text"
                  placeholder="Main Boulevard, Gulberg III"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-3.5 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                2. Primary Clinic Administrator
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Admin Full Name <span className="text-teal-700">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Dr. Ayesha Tariq"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Admin Email <span className="text-teal-700">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="admin@clinic.pk"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Admin Phone <span className="text-teal-700">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="03009876543"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Initial Password (Min 8 chars){" "}
                  <span className="text-teal-700">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="••••••••"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-teal-800 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Provisioning Tenant..." : "Create Clinic & Admin"}
            </button>
          </form>
        </section>

        {/* Right Column: Stacked Partner Clinic Cards */}
        <section className="space-y-4 lg:col-span-7">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2
                  className={`${serif} text-lg font-semibold text-slate-900`}
                >
                  Registered Partner Clinics
                </h2>
                <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-800">
                  {filteredClinics.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {(["ALL", "ACTIVE", "SUSPENDED"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setTenantFilter(status)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      tenantFilter === status
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {status === "ALL"
                      ? "All"
                      : status === "ACTIVE"
                      ? "Active"
                      : "Suspended"}
                  </button>
                ))}
              </div>
            </div>

            {effectiveClinics.length > 0 && (
              <input
                type="search"
                value={clinicSearch}
                onChange={(e) => setClinicSearch(e.target.value)}
                placeholder="Search clinics by name, slug, city, or admin..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            )}
          </div>

          {effectiveClinics.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
              <p className="text-sm font-semibold text-slate-800">
                No clinics registered yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Use the onboarding form to provision your first partner clinic.
              </p>
            </div>
          ) : filteredClinics.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No matching clinics
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Clear your search or status filter to view all partner clinics.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredClinics.map((c) => (
                <article
                  key={c.id}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-slate-300 hover:shadow-md sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`${serif} text-lg font-semibold text-slate-900`}
                        >
                          {c.name}
                        </h3>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                          /{c.slug}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {c.city || "City Unspecified"}
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">
                          •
                        </span>
                        <span className="font-mono">{c.timezone}</span>
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        c.isActive
                          ? "border-teal-200 bg-teal-50 text-teal-800"
                          : "border-rose-200 bg-rose-50 text-rose-800"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          c.isActive ? "bg-teal-600" : "bg-rose-600"
                        }`}
                      />
                      {c.isActive ? "ACTIVE" : "SUSPENDED"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 py-3 text-center text-xs">
                    <div>
                      <span className="block font-mono text-base font-bold text-slate-900">
                        {c.doctorCount}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        Doctors
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-base font-bold text-slate-900">
                        {c.patientCount}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        Patients
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-base font-bold text-slate-900">
                        {c.appointmentCount}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        Visits
                      </span>
                    </div>
                  </div>

                  {c.primaryAdminEmail && (
                    <div className="flex items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/60 px-3 py-2 text-xs text-slate-600">
                      <Icon
                        name="lock"
                        className="h-3.5 w-3.5 shrink-0 text-teal-700"
                      />
                      <span className="truncate">
                        Primary Admin:{" "}
                        <strong className="font-semibold text-slate-900">
                          {c.primaryAdminName ?? "Clinic Admin"}
                        </strong>{" "}
                        <span className="font-mono text-[11px] text-slate-500">
                          ({c.primaryAdminEmail})
                        </span>
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <Link
                      href={`/admin?clinicId=${c.id}`}
                      prefetch={true}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-800 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                    >
                      <span>Manage Clinic in /admin</span>
                      <span aria-hidden="true">→</span>
                    </Link>

                    <button
                      type="button"
                      disabled={busyClinicId === c.id}
                      onClick={() => handleToggleClinic(c.id, !c.isActive)}
                      className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 disabled:opacity-50 ${
                        c.isActive
                          ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50 focus-visible:ring-rose-600"
                          : "border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 focus-visible:ring-teal-700"
                      }`}
                    >
                      {busyClinicId === c.id
                        ? "Updating..."
                        : c.isActive
                        ? "Suspend Clinic"
                        : "Activate Clinic"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}