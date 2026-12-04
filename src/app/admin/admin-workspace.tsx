"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/landing/Icon";
import {
  addDoctorLeaveAction,
  addDoctorShiftAction,
  createPaymentEntryAction,
  deleteDoctorLeaveAction,
  deleteDoctorShiftAction,
  saveClinicSettingsAction,
  saveDoctorConfigAction,
} from "./actions";

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const serif = "font-[family-name:var(--font-serif)]";

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20";

export type SerializedClinic = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  timezone: string;
  currency: string;
  cancelWindowHrs: number;
  advanceBookingDays: number;
  minLeadMinutes: number;
  noShowGraceMinutes: number;
  publicBookingEnabled: boolean;
};

export type SerializedDoctor = {
  id: string;
  name: string;
  specialization: string;
  qualification: string | null;
  fee: number;
  slotMinutes: number;
  acceptsOnline: boolean;
  videoEnabled: boolean;
  isActive: boolean;
  schedules: Array<{
    id: string;
    weekday: number;
    startTime: string;
    endTime: string;
  }>;
  leaves: Array<{
    id: string;
    startDate: string;
    endDate: string;
    reason: string | null;
  }>;
};

export type SerializedBillableAppt = {
  id: string;
  label: string;
  defaultFee: number;
};

export type SerializedPayment = {
  id: string;
  amount: number;
  kind: "PAYMENT" | "REFUND";
  method: "CASH" | "CARD" | "ONLINE" | "OTHER";
  note: string | null;
  patientName: string;
  doctorName: string;
  createdAtIso: string;
};

type TabKey = "DOCTORS" | "BILLING" | "SETTINGS";

function formatClinicDate(isoString: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(isoString));
}

export function AdminWorkspace({
  clinic,
  doctors,
  billableAppointments,
  payments,
}: {
  clinic: SerializedClinic;
  doctors: SerializedDoctor[];
  billableAppointments: SerializedBillableAppt[];
  payments: SerializedPayment[];
}) {
  const [activeTab, setActiveTab] = useState<TabKey>("DOCTORS");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // UI-only filter & accordion state for Doctors tab
  const [doctorQuery, setDoctorQuery] = useState("");
  const [doctorStatusFilter, setDoctorStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const [collapsedDoctors, setCollapsedDoctors] = useState<
    Record<string, boolean>
  >({});

  // Clinic Settings State
  const [clinicName, setClinicName] = useState(clinic.name);
  const [clinicPhone, setClinicPhone] = useState(clinic.phone);
  const [clinicEmail, setClinicEmail] = useState(clinic.email);
  const [clinicCity, setClinicCity] = useState(clinic.city);
  const [clinicAddress, setClinicAddress] = useState(clinic.address);
  const [timezone, setTimezone] = useState(clinic.timezone);
  const [cancelWindowHrs, setCancelWindowHrs] = useState(
    String(clinic.cancelWindowHrs)
  );
  const [advanceBookingDays, setAdvanceBookingDays] = useState(
    String(clinic.advanceBookingDays)
  );
  const [minLeadMinutes, setMinLeadMinutes] = useState(
    String(clinic.minLeadMinutes)
  );
  const [noShowGraceMinutes, setNoShowGraceMinutes] = useState(
    String(clinic.noShowGraceMinutes)
  );
  const [publicBookingEnabled, setPublicBookingEnabled] = useState(
    clinic.publicBookingEnabled
  );

  // Doctor Config State keyed by doctorId
  const [docConfigs, setDocConfigs] = useState<
    Record<
      string,
      {
        fee: string;
        slotMinutes: string;
        acceptsOnline: boolean;
        videoEnabled: boolean;
        isActive: boolean;
      }
    >
  >(() =>
    Object.fromEntries(
      doctors.map((d) => [
        d.id,
        {
          fee: String(d.fee),
          slotMinutes: String(d.slotMinutes),
          acceptsOnline: d.acceptsOnline,
          videoEnabled: d.videoEnabled,
          isActive: d.isActive,
        },
      ])
    )
  );

  // New Shift Drafts keyed by doctorId
  const [shiftDrafts, setShiftDrafts] = useState<
    Record<string, { weekday: string; startTime: string; endTime: string }>
  >(() =>
    Object.fromEntries(
      doctors.map((d) => [
        d.id,
        { weekday: "1", startTime: "09:00", endTime: "14:00" },
      ])
    )
  );

  // New Leave Drafts keyed by doctorId
  const [leaveDrafts, setLeaveDrafts] = useState<
    Record<string, { startDate: string; endDate: string; reason: string }>
  >(() =>
    Object.fromEntries(
      doctors.map((d) => [
        d.id,
        { startDate: "", endDate: "", reason: "" },
      ])
    )
  );

  // Billing Form State
  const [selectedApptId, setSelectedApptId] = useState(
    billableAppointments[0]?.id ?? ""
  );
  const [paymentAmount, setPaymentAmount] = useState(
    String(billableAppointments[0]?.defaultFee ?? 1500)
  );
  const [paymentKind, setPaymentKind] = useState<"PAYMENT" | "REFUND">(
    "PAYMENT"
  );
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "CARD" | "ONLINE" | "OTHER"
  >("CASH");
  const [paymentNote, setPaymentNote] = useState("");

  async function handleSaveClinic(e: React.FormEvent) {
    e.preventDefault();
    if (busyKey) return;
    setBusyKey("clinic");
    setFeedback(null);

    const res = await saveClinicSettingsAction({
      clinicId: clinic.id,
      name: clinicName,
      phone: clinicPhone || null,
      email: clinicEmail || null,
      city: clinicCity || null,
      address: clinicAddress || null,
      timezone,
      cancelWindowHrs: parseInt(cancelWindowHrs, 10) || 0,
      advanceBookingDays: parseInt(advanceBookingDays, 10) || 30,
      minLeadMinutes: parseInt(minLeadMinutes, 10) || 0,
      noShowGraceMinutes: parseInt(noShowGraceMinutes, 10) || 15,
      publicBookingEnabled,
    });

    setBusyKey(null);
    setFeedback(
      res.success
        ? { type: "success", text: "Clinic booking rules and profile saved." }
        : { type: "error", text: res.error }
    );
  }

  async function handleSaveDoctor(doctorId: string) {
    const cfg = docConfigs[doctorId];
    if (!cfg || busyKey) return;

    setBusyKey(`doc_${doctorId}`);
    setFeedback(null);

    const res = await saveDoctorConfigAction({
      clinicId: clinic.id,
      doctorId,
      fee: parseInt(cfg.fee, 10) || 0,
      slotMinutes: parseInt(cfg.slotMinutes, 10) || 15,
      acceptsOnline: cfg.acceptsOnline,
      videoEnabled: cfg.videoEnabled,
      isActive: cfg.isActive,
    });

    setBusyKey(null);
    setFeedback(
      res.success
        ? { type: "success", text: "Doctor fee and availability updated." }
        : { type: "error", text: res.error }
    );
  }

  async function handleAddShift(doctorId: string) {
    const draft = shiftDrafts[doctorId];
    if (!draft || busyKey) return;

    setBusyKey(`shift_${doctorId}`);
    setFeedback(null);

    const res = await addDoctorShiftAction({
      clinicId: clinic.id,
      doctorId,
      weekday: parseInt(draft.weekday, 10),
      startTime: draft.startTime,
      endTime: draft.endTime,
    });

    setBusyKey(null);
    setFeedback(
      res.success
        ? { type: "success", text: "Weekly shift added to doctor schedule." }
        : { type: "error", text: res.error }
    );
  }

  async function handleRemoveShift(shiftId: string) {
    if (busyKey) return;
    setBusyKey(`del_shift_${shiftId}`);
    setFeedback(null);

    const res = await deleteDoctorShiftAction({
      clinicId: clinic.id,
      shiftId,
    });

    setBusyKey(null);
    setFeedback(
      res.success
        ? { type: "success", text: "Weekly shift removed." }
        : { type: "error", text: res.error }
    );
  }

  async function handleAddLeave(doctorId: string) {
    const draft = leaveDrafts[doctorId];
    if (!draft?.startDate || !draft?.endDate || busyKey) return;

    setBusyKey(`leave_${doctorId}`);
    setFeedback(null);

    const res = await addDoctorLeaveAction({
      clinicId: clinic.id,
      doctorId,
      startDate: draft.startDate,
      endDate: draft.endDate,
      reason: draft.reason.trim() || undefined,
    });

    setBusyKey(null);
    if (res.success) {
      setFeedback({ type: "success", text: "Doctor leave dates blocked." });
      setLeaveDrafts((prev) => ({
        ...prev,
        [doctorId]: { startDate: "", endDate: "", reason: "" },
      }));
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleRemoveLeave(leaveId: string) {
    if (busyKey) return;
    setBusyKey(`del_leave_${leaveId}`);
    setFeedback(null);

    const res = await deleteDoctorLeaveAction({
      clinicId: clinic.id,
      leaveId,
    });

    setBusyKey(null);
    setFeedback(
      res.success
        ? { type: "success", text: "Leave block removed." }
        : { type: "error", text: res.error }
    );
  }

  async function handlePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedApptId || busyKey) return;

    setBusyKey("payment");
    setFeedback(null);

    const res = await createPaymentEntryAction({
      clinicId: clinic.id,
      appointmentId: selectedApptId,
      amount: parseInt(paymentAmount, 10) || 0,
      kind: paymentKind,
      method: paymentMethod,
      note: paymentNote.trim() || undefined,
    });

    setBusyKey(null);
    if (res.success) {
      setFeedback({
        type: "success",
        text:
          paymentKind === "REFUND"
            ? "Refund recorded in clinic ledger."
            : "Payment collected and logged.",
      });
      setPaymentNote("");
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  const { totalCollected, totalRefunded, netRevenue } = useMemo(() => {
    let collected = 0;
    let refunded = 0;
    for (const p of payments) {
      if (p.kind === "PAYMENT") collected += p.amount;
      else if (p.kind === "REFUND") refunded += p.amount;
    }
    return {
      totalCollected: collected,
      totalRefunded: refunded,
      netRevenue: collected - refunded,
    };
  }, [payments]);

  const activeDoctorsCount = useMemo(
    () =>
      doctors.filter((d) => docConfigs[d.id]?.isActive ?? d.isActive).length,
    [doctors, docConfigs]
  );

  const filteredDoctors = useMemo(() => {
    const q = doctorQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      const isDocActive = docConfigs[doc.id]?.isActive ?? doc.isActive;
      if (doctorStatusFilter === "ACTIVE" && !isDocActive) return false;
      if (doctorStatusFilter === "INACTIVE" && isDocActive) return false;
      if (!q) return true;
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.specialization.toLowerCase().includes(q) ||
        (doc.qualification ?? "").toLowerCase().includes(q)
      );
    });
  }, [doctors, docConfigs, doctorStatusFilter, doctorQuery]);

  const effectiveTz = clinic.timezone || "Asia/Karachi";

  return (
    <div className="space-y-6">
      {/* Top Clinic Overview Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Clinicians
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
            {activeDoctorsCount}
            <span className="ml-1 text-xs font-normal text-slate-500">
              / {doctors.length} total
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Online Booking Status
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                publicBookingEnabled ? "bg-teal-600" : "bg-amber-500"
              }`}
            />
            <span className="text-sm font-semibold text-slate-900">
              {publicBookingEnabled ? "Open to Patients" : "Paused"}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Recent Net Ledger
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-teal-800">
            {clinic.currency} {netRevenue.toLocaleString()}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Booking Window
          </p>
          <p className="mt-1.5 font-mono text-lg font-semibold text-slate-900">
            {advanceBookingDays}d ahead{" "}
            <span className="text-xs font-normal text-slate-500">
              • {minLeadMinutes}m lead
            </span>
          </p>
        </div>
      </div>

      {/* Segmented Workspace Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("DOCTORS")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              activeTab === "DOCTORS"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon name="calendar" className="h-4 w-4" />
            <span>Doctors, Shifts &amp; Leaves</span>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                activeTab === "DOCTORS"
                  ? "bg-teal-700 text-teal-50"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {doctors.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("BILLING")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              activeTab === "BILLING"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon name="file" className="h-4 w-4" />
            <span>Fee Collections &amp; Ledger</span>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                activeTab === "BILLING"
                  ? "bg-teal-700 text-teal-50"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {payments.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("SETTINGS")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              activeTab === "SETTINGS"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon name="shield" className="h-4 w-4" />
            <span>Clinic Policies &amp; Hours</span>
          </button>
        </div>

        <span className="hidden px-3 font-mono text-[11px] text-slate-400 md:inline">
          TZ: {clinic.timezone}
        </span>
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

      {/* TAB 1: DOCTORS, SCHEDULES & LEAVES */}
      {activeTab === "DOCTORS" && (
        <div className="space-y-5">
          {/* Search & Status Filter Toolbar */}
          {doctors.length > 0 && (
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-xs">
                <input
                  type="search"
                  value={doctorQuery}
                  onChange={(e) => setDoctorQuery(e.target.value)}
                  placeholder="Filter by doctor or specialty..."
                  className="w-full rounded-lg border border-slate-300 bg-slate-50/60 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(["ALL", "ACTIVE", "INACTIVE"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setDoctorStatusFilter(status)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      doctorStatusFilter === status
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {status === "ALL"
                      ? `All (${doctors.length})`
                      : status === "ACTIVE"
                      ? `Active (${activeDoctorsCount})`
                      : `Inactive (${doctors.length - activeDoctorsCount})`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {doctors.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
              <p className="text-sm font-semibold text-slate-800">
                No doctors assigned
              </p>
              <p className="mt-1 text-xs text-slate-500">
                No doctors have been assigned to this clinic yet.
              </p>
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No matching doctors
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your search filter to view all clinic specialists.
              </p>
            </div>
          ) : (
            filteredDoctors.map((doc) => {
              const cfg = docConfigs[doc.id];
              const shiftDraft = shiftDrafts[doc.id];
              const leaveDraft = leaveDrafts[doc.id];
              const isCollapsed = !!collapsedDoctors[doc.id];

              return (
                <article
                  key={doc.id}
                  className="rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                >
                  {/* Doctor Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                          {doc.specialization}
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                          {doc.schedules.length} shift
                          {doc.schedules.length === 1 ? "" : "s"}
                        </span>
                        {doc.leaves.length > 0 && (
                          <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] text-amber-900">
                            {doc.leaves.length} leave
                            {doc.leaves.length === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>

                      <h2
                        className={`${serif} mt-2 text-xl font-semibold text-slate-900`}
                      >
                        {doc.name}
                        {doc.qualification ? (
                          <span className="ml-1.5 font-sans text-sm font-normal text-slate-500">
                            ({doc.qualification})
                          </span>
                        ) : (
                          ""
                        )}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                          cfg?.isActive
                            ? "border-teal-200 bg-teal-50 text-teal-800"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            cfg?.isActive ? "bg-teal-600" : "bg-slate-400"
                          }`}
                        />
                        {cfg?.isActive ? "Active Clinician" : "Inactive"}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedDoctors((prev) => ({
                            ...prev,
                            [doc.id]: !prev[doc.id],
                          }))
                        }
                        aria-expanded={!isCollapsed}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        {isCollapsed ? "Expand" : "Collapse"}
                      </button>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="space-y-5 border-t border-slate-100 px-5 pb-6 pt-5 sm:px-6">
                      {/* Fee & Slot Configuration */}
                      {cfg && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                          <div className="grid gap-4 sm:grid-cols-12 sm:items-end">
                            <div className="sm:col-span-3">
                              <label className="block text-xs font-semibold text-slate-700">
                                Consultation Fee ({clinic.currency})
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={cfg.fee}
                                onChange={(e) =>
                                  setDocConfigs((prev) => ({
                                    ...prev,
                                    [doc.id]: { ...cfg, fee: e.target.value },
                                  }))
                                }
                                className={inputClass}
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <label className="block text-xs font-semibold text-slate-700">
                                Slot (Mins)
                              </label>
                              <input
                                type="number"
                                min={5}
                                max={120}
                                value={cfg.slotMinutes}
                                onChange={(e) =>
                                  setDocConfigs((prev) => ({
                                    ...prev,
                                    [doc.id]: {
                                      ...cfg,
                                      slotMinutes: e.target.value,
                                    },
                                  }))
                                }
                                className={inputClass}
                              />
                            </div>

                            <div className="flex flex-wrap gap-4 sm:col-span-5 sm:pb-2.5">
                              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={cfg.acceptsOnline}
                                  onChange={(e) =>
                                    setDocConfigs((prev) => ({
                                      ...prev,
                                      [doc.id]: {
                                        ...cfg,
                                        acceptsOnline: e.target.checked,
                                      },
                                    }))
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                                />
                                Online Booking
                              </label>

                              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={cfg.videoEnabled}
                                  onChange={(e) =>
                                    setDocConfigs((prev) => ({
                                      ...prev,
                                      [doc.id]: {
                                        ...cfg,
                                        videoEnabled: e.target.checked,
                                      },
                                    }))
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                                />
                                Video Consult
                              </label>

                              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={cfg.isActive}
                                  onChange={(e) =>
                                    setDocConfigs((prev) => ({
                                      ...prev,
                                      [doc.id]: {
                                        ...cfg,
                                        isActive: e.target.checked,
                                      },
                                    }))
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                                />
                                Active
                              </label>
                            </div>

                            <div className="sm:col-span-2">
                              <button
                                type="button"
                                disabled={busyKey === `doc_${doc.id}`}
                                onClick={() => handleSaveDoctor(doc.id)}
                                className="w-full rounded-lg bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:opacity-50"
                              >
                                {busyKey === `doc_${doc.id}`
                                  ? "Saving..."
                                  : "Update"}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Weekly Shifts & Leave Blocks Grid */}
                      <div className="grid gap-5 lg:grid-cols-2">
                        {/* Weekly Shifts */}
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                            <div className="flex items-center gap-2">
                              <Icon
                                name="calendar"
                                className="h-4 w-4 text-teal-700"
                              />
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                                Weekly Clinic Shifts
                              </h3>
                            </div>
                            <span className="font-mono text-[11px] text-slate-400">
                              {doc.schedules.length} active
                            </span>
                          </div>

                          {doc.schedules.length === 0 ? (
                            <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 py-4 text-center text-xs text-slate-500">
                              No weekly shifts configured yet.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {doc.schedules.map((s) => (
                                <div
                                  key={s.id}
                                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs transition-colors hover:bg-white"
                                >
                                  <span className="text-slate-700">
                                    <strong className="font-semibold text-slate-900">
                                      {WEEKDAY_NAMES[s.weekday]}
                                    </strong>
                                    :{" "}
                                    <span className="font-mono text-slate-600">
                                      {s.startTime} – {s.endTime}
                                    </span>
                                  </span>
                                  <button
                                    type="button"
                                    disabled={busyKey === `del_shift_${s.id}`}
                                    onClick={() => handleRemoveShift(s.id)}
                                    className="font-semibold text-rose-700 transition-colors hover:text-rose-800 hover:underline disabled:opacity-50"
                                  >
                                    Remove
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {shiftDraft && (
                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                              <select
                                value={shiftDraft.weekday}
                                onChange={(e) =>
                                  setShiftDrafts((prev) => ({
                                    ...prev,
                                    [doc.id]: {
                                      ...shiftDraft,
                                      weekday: e.target.value,
                                    },
                                  }))
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                              >
                                {WEEKDAY_NAMES.map((day, idx) => (
                                  <option key={day} value={idx}>
                                    {day}
                                  </option>
                                ))}
                              </select>

                              <input
                                type="time"
                                value={shiftDraft.startTime}
                                onChange={(e) =>
                                  setShiftDrafts((prev) => ({
                                    ...prev,
                                    [doc.id]: {
                                      ...shiftDraft,
                                      startTime: e.target.value,
                                    },
                                  }))
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                              />

                              <input
                                type="time"
                                value={shiftDraft.endTime}
                                onChange={(e) =>
                                  setShiftDrafts((prev) => ({
                                    ...prev,
                                    [doc.id]: {
                                      ...shiftDraft,
                                      endTime: e.target.value,
                                    },
                                  }))
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                              />

                              <button
                                type="button"
                                disabled={busyKey === `shift_${doc.id}`}
                                onClick={() => handleAddShift(doc.id)}
                                className="rounded-lg bg-teal-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"
                              >
                                + Add Shift
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Leave Blocks */}
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                            <div className="flex items-center gap-2">
                              <Icon
                                name="lock"
                                className="h-4 w-4 text-amber-700"
                              />
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                                Approved Leaves &amp; Time Off
                              </h3>
                            </div>
                            <span className="font-mono text-[11px] text-slate-400">
                              {doc.leaves.length} blocked
                            </span>
                          </div>

                          {doc.leaves.length === 0 ? (
                            <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 py-4 text-center text-xs text-slate-500">
                              No leave blocks scheduled.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {doc.leaves.map((lv) => (
                                <div
                                  key={lv.id}
                                  className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                                >
                                  <span>
                                    <strong className="font-mono font-semibold">
                                      {lv.startDate}
                                    </strong>{" "}
                                    →{" "}
                                    <strong className="font-mono font-semibold">
                                      {lv.endDate}
                                    </strong>
                                    {lv.reason ? ` (${lv.reason})` : ""}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={busyKey === `del_leave_${lv.id}`}
                                    onClick={() => handleRemoveLeave(lv.id)}
                                    className="font-semibold text-rose-700 transition-colors hover:text-rose-800 hover:underline disabled:opacity-50"
                                  >
                                    Remove
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {leaveDraft && (
                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                              <input
                                type="date"
                                value={leaveDraft.startDate}
                                onChange={(e) =>
                                  setLeaveDrafts((prev) => ({
                                    ...prev,
                                    [doc.id]: {
                                      ...leaveDraft,
                                      startDate: e.target.value,
                                    },
                                  }))
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                              />
                              <input
                                type="date"
                                value={leaveDraft.endDate}
                                onChange={(e) =>
                                  setLeaveDrafts((prev) => ({
                                    ...prev,
                                    [doc.id]: {
                                      ...leaveDraft,
                                      endDate: e.target.value,
                                    },
                                  }))
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                              />
                              <input
                                type="text"
                                placeholder="Reason (optional)"
                                value={leaveDraft.reason}
                                onChange={(e) =>
                                  setLeaveDrafts((prev) => ({
                                    ...prev,
                                    [doc.id]: {
                                      ...leaveDraft,
                                      reason: e.target.value,
                                    },
                                  }))
                                }
                                className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                              />
                              <button
                                type="button"
                                disabled={
                                  busyKey === `leave_${doc.id}` ||
                                  !leaveDraft.startDate ||
                                  !leaveDraft.endDate
                                }
                                onClick={() => handleAddLeave(doc.id)}
                                className="rounded-lg border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:opacity-50"
                              >
                                + Block Leave
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: BILLING & FEE LEDGER */}
      {activeTab === "BILLING" && (
        <div className="space-y-6">
          {/* Revenue Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Gross Collections
                </p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
                  <Icon name="check" className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2.5 font-mono text-2xl font-bold text-teal-800">
                {clinic.currency} {totalCollected.toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Refunds
                </p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                  <Icon name="shield" className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2.5 font-mono text-2xl font-bold text-rose-700">
                {clinic.currency} {totalRefunded.toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-900">
                  Net Clinic Revenue
                </p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-800 text-white">
                  <Icon name="pulse" className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2.5 font-mono text-2xl font-bold text-slate-900">
                {clinic.currency} {netRevenue.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* Collect / Refund Form Card */}
            <section className="lg:sticky lg:top-6 lg:col-span-5">
              <form
                onSubmit={handlePaymentSubmit}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
                    <Icon name="file" className="h-5 w-5" />
                  </div>
                  <div>
                    <h2
                      className={`${serif} text-lg font-semibold text-slate-900`}
                    >
                      Record Payment or Refund
                    </h2>
                    <p className="text-xs text-slate-500">
                      Append an immutable entry to the clinic fee ledger
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Appointment <span className="text-teal-700">*</span>
                  </label>
                  <select
                    value={selectedApptId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedApptId(nextId);
                      const found = billableAppointments.find(
                        (a) => a.id === nextId
                      );
                      if (found) setPaymentAmount(String(found.defaultFee));
                    }}
                    required
                    className={inputClass}
                  >
                    {billableAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Entry Type
                    </label>
                    <select
                      value={paymentKind}
                      onChange={(e) =>
                        setPaymentKind(e.target.value as "PAYMENT" | "REFUND")
                      }
                      className={inputClass}
                    >
                      <option value="PAYMENT">Payment (+)</option>
                      <option value="REFUND">Refund (-)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(
                          e.target.value as "CASH" | "CARD" | "ONLINE" | "OTHER"
                        )
                      }
                      className={inputClass}
                    >
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card / POS</option>
                      <option value="ONLINE">Online / Raast</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Amount ({clinic.currency}){" "}
                    <span className="text-teal-700">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Receipt Note (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Paid at front desk"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    busyKey === "payment" || billableAppointments.length === 0
                  }
                  className="w-full rounded-lg bg-teal-800 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyKey === "payment" ? "Recording..." : "Save Ledger Entry"}
                </button>
              </form>
            </section>

            {/* Recent Ledger Cards */}
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2
                    className={`${serif} text-lg font-semibold text-slate-900`}
                  >
                    Recent Transactions
                  </h2>
                  <p className="text-xs text-slate-500">
                    Latest 30 recorded payments and refunds
                  </p>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  {payments.length} entries
                </span>
              </div>

              {payments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center text-xs text-slate-500">
                  No payment entries recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-xs transition-colors hover:bg-white"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {p.patientName}{" "}
                          <span className="font-normal text-slate-500">
                            • {p.doctorName}
                          </span>
                        </p>
                        <p className="mt-1 text-slate-500">
                          <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                            {p.method}
                          </span>{" "}
                          <span className="ml-1 font-mono">
                            {formatClinicDate(p.createdAtIso, effectiveTz)}
                          </span>
                          {p.note ? ` — "${p.note}"` : ""}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono font-semibold ${
                          p.kind === "REFUND"
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-teal-200 bg-teal-50 text-teal-800"
                        }`}
                      >
                        {p.kind === "REFUND" ? "-" : "+"}
                        {clinic.currency} {p.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: CLINIC POLICIES & HOURS */}
      {activeTab === "SETTINGS" && (
        <form
          onSubmit={handleSaveClinic}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                <Icon name="shield" className="h-5 w-5" />
              </div>
              <div>
                <h2
                  className={`${serif} text-lg font-semibold text-slate-900`}
                >
                  Clinic Profile &amp; Scheduling Rules
                </h2>
                <p className="text-xs text-slate-500">
                  Controls public online booking windows, cancellation deadlines,
                  and grace periods.
                </p>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-50">
              <input
                type="checkbox"
                checked={publicBookingEnabled}
                onChange={(e) => setPublicBookingEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
              />
              Accepting Public Online Bookings
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Clinic Name <span className="text-teal-700">*</span>
              </label>
              <input
                type="text"
                required
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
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
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Clinic Phone (E.164 or 0300...)
              </label>
              <input
                type="tel"
                value={clinicPhone}
                onChange={(e) => setClinicPhone(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Clinic Email
              </label>
              <input
                type="email"
                value={clinicEmail}
                onChange={(e) => setClinicEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                City
              </label>
              <input
                type="text"
                value={clinicCity}
                onChange={(e) => setClinicCity(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Street Address
              </label>
              <input
                type="text"
                value={clinicAddress}
                onChange={(e) => setClinicAddress(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Booking Windows &amp; Grace Periods
            </h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Cancel Window (Hrs)
                </label>
                <input
                  type="number"
                  min={0}
                  max={168}
                  value={cancelWindowHrs}
                  onChange={(e) => setCancelWindowHrs(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Advance Booking (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={advanceBookingDays}
                  onChange={(e) => setAdvanceBookingDays(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Min Lead Time (Mins)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={minLeadMinutes}
                  onChange={(e) => setMinLeadMinutes(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  No-Show Grace (Mins)
                </label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={noShowGraceMinutes}
                  onChange={(e) => setNoShowGraceMinutes(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={busyKey === "clinic"}
              className="rounded-lg bg-teal-800 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busyKey === "clinic"
                ? "Saving Policies..."
                : "Save Clinic Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}