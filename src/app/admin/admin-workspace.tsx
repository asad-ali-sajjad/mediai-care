"use client";

import { useState } from "react";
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

  // Clinic Settings State
  const [clinicName, setClinicName] = useState(clinic.name);
  const [clinicPhone, setClinicPhone] = useState(clinic.phone);
  const [clinicEmail, setClinicEmail] = useState(clinic.email);
  const [clinicCity, setClinicCity] = useState(clinic.city);
  const [clinicAddress, setClinicAddress] = useState(clinic.address);
  const [timezone, setTimezone] = useState(clinic.timezone);
  const [cancelWindowHrs, setCancelWindowHrs] = useState(String(clinic.cancelWindowHrs));
  const [advanceBookingDays, setAdvanceBookingDays] = useState(String(clinic.advanceBookingDays));
  const [minLeadMinutes, setMinLeadMinutes] = useState(String(clinic.minLeadMinutes));
  const [noShowGraceMinutes, setNoShowGraceMinutes] = useState(String(clinic.noShowGraceMinutes));
  const [publicBookingEnabled, setPublicBookingEnabled] = useState(clinic.publicBookingEnabled);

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
  const [paymentKind, setPaymentKind] = useState<"PAYMENT" | "REFUND">("PAYMENT");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "CARD" | "ONLINE" | "OTHER"
  >("CASH");
  const [paymentNote, setPaymentNote] = useState("");

  async function handleSaveClinic(e: React.FormEvent) {
    e.preventDefault();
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
        ? { type: "success", text: "✅ Clinic booking rules and profile saved!" }
        : { type: "error", text: res.error }
    );
  }

  async function handleSaveDoctor(doctorId: string) {
    const cfg = docConfigs[doctorId];
    if (!cfg) return;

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
        ? { type: "success", text: "✅ Doctor fee and availability updated!" }
        : { type: "error", text: res.error }
    );
  }

  async function handleAddShift(doctorId: string) {
    const draft = shiftDrafts[doctorId];
    if (!draft) return;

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
        ? { type: "success", text: "🗓️ Weekly shift added to doctor schedule!" }
        : { type: "error", text: res.error }
    );
  }

  async function handleRemoveShift(shiftId: string) {
    setBusyKey(`del_shift_${shiftId}`);
    setFeedback(null);

    const res = await deleteDoctorShiftAction({
      clinicId: clinic.id,
      shiftId,
    });

    setBusyKey(null);
    setFeedback(
      res.success
        ? { type: "success", text: "🗑️ Shift removed." }
        : { type: "error", text: res.error }
    );
  }

  async function handleAddLeave(doctorId: string) {
    const draft = leaveDrafts[doctorId];
    if (!draft?.startDate || !draft?.endDate) return;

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
      setFeedback({ type: "success", text: "🌴 Doctor leave dates blocked!" });
      setLeaveDrafts((prev) => ({
        ...prev,
        [doctorId]: { startDate: "", endDate: "", reason: "" },
      }));
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleRemoveLeave(leaveId: string) {
    setBusyKey(`del_leave_${leaveId}`);
    setFeedback(null);

    const res = await deleteDoctorLeaveAction({
      clinicId: clinic.id,
      leaveId,
    });

    setBusyKey(null);
    setFeedback(
      res.success
        ? { type: "success", text: "🗑️ Leave block removed." }
        : { type: "error", text: res.error }
    );
  }

  async function handlePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedApptId) return;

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
            ? "↩️ Refund recorded in clinic ledger."
            : "💳 Payment collected and logged!",
      });
      setPaymentNote("");
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  const totalCollected = payments
    .filter((p) => p.kind === "PAYMENT")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalRefunded = payments
    .filter((p) => p.kind === "REFUND")
    .reduce((sum, p) => sum + p.amount, 0);
  const netRevenue = totalCollected - totalRefunded;

  return (
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("DOCTORS")}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "DOCTORS"
              ? "bg-indigo-600 text-white shadow-sm"
              : "border bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          👨‍⚕️ Doctors, Shifts & Leaves ({doctors.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("BILLING")}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "BILLING"
              ? "bg-indigo-600 text-white shadow-sm"
              : "border bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          💳 Fee Collections & Ledger ({payments.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("SETTINGS")}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "SETTINGS"
              ? "bg-indigo-600 text-white shadow-sm"
              : "border bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          ⚙️ Clinic Policies & Hours
        </button>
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

      {/* TAB 1: DOCTORS, SCHEDULES & LEAVES */}
      {activeTab === "DOCTORS" && (
        <div className="space-y-6">
          {doctors.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">
              No doctors assigned to this clinic yet.
            </div>
          ) : (
            doctors.map((doc) => {
              const cfg = docConfigs[doc.id];
              const shiftDraft = shiftDrafts[doc.id];
              const leaveDraft = leaveDrafts[doc.id];

              return (
                <div
                  key={doc.id}
                  className="space-y-5 rounded-xl border bg-white p-5 shadow-sm"
                >
                  {/* Doctor Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                    <div>
                      <span className="text-xs font-bold uppercase text-indigo-600">
                        {doc.specialization}
                      </span>
                      <h2 className="text-lg font-bold text-gray-900">
                        {doc.name}
                        {doc.qualification ? ` (${doc.qualification})` : ""}
                      </h2>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        cfg?.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {cfg?.isActive ? "Active Clinician" : "Inactive"}
                    </span>
                  </div>

                  {/* Fee & Slot Configuration */}
                  {cfg && (
                    <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-semibold text-gray-700">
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
                          className="mt-1 w-full rounded-lg border p-2 text-sm"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-gray-700">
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
                              [doc.id]: { ...cfg, slotMinutes: e.target.value },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border p-2 text-sm"
                        />
                      </div>

                      <div className="flex flex-wrap gap-4 sm:col-span-5 sm:pb-2">
                        <label className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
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
                          />
                          Online Booking
                        </label>

                        <label className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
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
                          />
                          Video Consult
                        </label>

                        <label className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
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
                          />
                          Active
                        </label>
                      </div>

                      <div className="sm:col-span-2">
                        <button
                          type="button"
                          disabled={busyKey === `doc_${doc.id}`}
                          onClick={() => handleSaveDoctor(doc.id)}
                          className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          {busyKey === `doc_${doc.id}` ? "Saving..." : "Update"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Weekly Shifts & Leave Blocks Grid */}
                  <div className="grid gap-6 border-t pt-4 lg:grid-cols-2">
                    {/* Weekly Shifts */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                        🗓️ Weekly Clinic Shifts
                      </h3>

                      {doc.schedules.length === 0 ? (
                        <p className="text-xs text-gray-400">
                          No weekly shifts configured yet.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {doc.schedules.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center justify-between rounded-lg border bg-gray-50 px-3 py-1.5 text-xs"
                            >
                              <span>
                                <strong>{WEEKDAY_NAMES[s.weekday]}</strong>:{" "}
                                {s.startTime} – {s.endTime}
                              </span>
                              <button
                                type="button"
                                disabled={busyKey === `del_shift_${s.id}`}
                                onClick={() => handleRemoveShift(s.id)}
                                className="font-medium text-red-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {shiftDraft && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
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
                            className="rounded-lg border bg-white px-2 py-1.5 text-xs"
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
                            className="rounded-lg border px-2 py-1.5 text-xs"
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
                            className="rounded-lg border px-2 py-1.5 text-xs"
                          />

                          <button
                            type="button"
                            disabled={busyKey === `shift_${doc.id}`}
                            onClick={() => handleAddShift(doc.id)}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            + Add Shift
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Leave Blocks */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                        🌴 Approved Leaves & Time Off
                      </h3>

                      {doc.leaves.length === 0 ? (
                        <p className="text-xs text-gray-400">
                          No leave blocks scheduled.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {doc.leaves.map((lv) => (
                            <div
                              key={lv.id}
                              className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-1.5 text-xs"
                            >
                              <span>
                                <strong>{lv.startDate}</strong> →{" "}
                                <strong>{lv.endDate}</strong>
                                {lv.reason ? ` (${lv.reason})` : ""}
                              </span>
                              <button
                                type="button"
                                disabled={busyKey === `del_leave_${lv.id}`}
                                onClick={() => handleRemoveLeave(lv.id)}
                                className="font-medium text-red-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {leaveDraft && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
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
                            className="rounded-lg border px-2 py-1.5 text-xs"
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
                            className="rounded-lg border px-2 py-1.5 text-xs"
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
                            className="w-32 rounded-lg border px-2 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={
                              busyKey === `leave_${doc.id}` ||
                              !leaveDraft.startDate ||
                              !leaveDraft.endDate
                            }
                            onClick={() => handleAddLeave(doc.id)}
                            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                          >
                            + Block Leave
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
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
            <div className="rounded-xl border bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-gray-500">
                Gross Collections
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {clinic.currency} {totalCollected.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-gray-500">
                Total Refunds
              </p>
              <p className="mt-1 text-2xl font-bold text-red-600">
                {clinic.currency} {totalRefunded.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-gray-500">
                Net Clinic Revenue
              </p>
              <p className="mt-1 text-2xl font-bold text-gray-900">
                {clinic.currency} {netRevenue.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Collect / Refund Form Card */}
            <section className="lg:col-span-5">
              <form
                onSubmit={handlePaymentSubmit}
                className="space-y-3 rounded-xl border bg-white p-5 shadow-sm"
              >
                <h2 className="text-base font-bold text-gray-900">
                  🧾 Record Fee Payment or Refund
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Appointment *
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
                    className="mt-1 w-full rounded-lg border bg-white p-2 text-xs"
                  >
                    {billableAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700">
                      Entry Type
                    </label>
                    <select
                      value={paymentKind}
                      onChange={(e) =>
                        setPaymentKind(e.target.value as "PAYMENT" | "REFUND")
                      }
                      className="mt-1 w-full rounded-lg border bg-white p-2 text-xs"
                    >
                      <option value="PAYMENT">Payment (+)</option>
                      <option value="REFUND">Refund (-)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700">
                      Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(
                          e.target.value as "CASH" | "CARD" | "ONLINE" | "OTHER"
                        )
                      }
                      className="mt-1 w-full rounded-lg border bg-white p-2 text-xs"
                    >
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card / POS</option>
                      <option value="ONLINE">Online / Raast</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Amount ({clinic.currency}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="mt-1 w-full rounded-lg border p-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Receipt Note (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Paid at front desk"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    className="mt-1 w-full rounded-lg border p-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    busyKey === "payment" || billableAppointments.length === 0
                  }
                  className="w-full rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busyKey === "payment" ? "Recording..." : "Save Ledger Entry"}
                </button>
              </form>
            </section>

            {/* Recent Ledger Cards */}
            <section className="space-y-3 lg:col-span-7">
              <h2 className="text-base font-bold text-gray-900">
                📚 Recent Transactions
              </h2>

              {payments.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-xs text-gray-500">
                  No payment entries recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border bg-white p-3.5 text-xs shadow-sm"
                    >
                      <div>
                        <p className="font-bold text-gray-900">
                          {p.patientName} •{" "}
                          <span className="font-normal text-gray-500">
                            {p.doctorName}
                          </span>
                        </p>
                        <p className="text-gray-500">
                          {p.method} • {p.createdAtIso.slice(0, 10)}
                          {p.note ? ` — "${p.note}"` : ""}
                        </p>
                      </div>

                      <span
                        className={`rounded-lg px-2.5 py-1 font-bold ${
                          p.kind === "REFUND"
                            ? "bg-red-50 text-red-700"
                            : "bg-emerald-50 text-emerald-700"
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
          className="space-y-5 rounded-xl border bg-white p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                🏥 Clinic Profile & Scheduling Rules
              </h2>
              <p className="text-xs text-gray-500">
                Controls public online booking windows, cancellation deadlines,
                and grace periods.
              </p>
            </div>

            <label className="flex items-center gap-2 rounded-lg border bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-800">
              <input
                type="checkbox"
                checked={publicBookingEnabled}
                onChange={(e) => setPublicBookingEnabled(e.target.checked)}
              />
              Accepting Public Online Bookings
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Clinic Name *
              </label>
              <input
                type="text"
                required
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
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
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Clinic Phone (E.164 or 0300...)
              </label>
              <input
                type="tel"
                value={clinicPhone}
                onChange={(e) => setClinicPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Clinic Email
              </label>
              <input
                type="email"
                value={clinicEmail}
                onChange={(e) => setClinicEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                City
              </label>
              <input
                type="text"
                value={clinicCity}
                onChange={(e) => setClinicCity(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Street Address
              </label>
              <input
                type="text"
                value={clinicAddress}
                onChange={(e) => setClinicAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 border-t pt-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Cancel Window (Hrs)
              </label>
              <input
                type="number"
                min={0}
                max={168}
                value={cancelWindowHrs}
                onChange={(e) => setCancelWindowHrs(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Advance Booking (Days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={advanceBookingDays}
                onChange={(e) => setAdvanceBookingDays(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                Min Lead Time (Mins)
              </label>
              <input
                type="number"
                min={0}
                max={1440}
                value={minLeadMinutes}
                onChange={(e) => setMinLeadMinutes(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700">
                No-Show Grace (Mins)
              </label>
              <input
                type="number"
                min={0}
                max={180}
                value={noShowGraceMinutes}
                onChange={(e) => setNoShowGraceMinutes(e.target.value)}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </div>
          </div>

          <div className="border-t pt-4">
            <button
              type="submit"
              disabled={busyKey === "clinic"}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {busyKey === "clinic" ? "Saving Policies..." : "Save Clinic Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}