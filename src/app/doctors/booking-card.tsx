"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/landing/Icon";
import { fetchSlotsAction, bookAppointmentAction } from "./actions";
import type { AvailableSlot } from "@/lib/slots";

const serif = "font-[family-name:var(--font-serif)]";

type DoctorProps = {
  doctor: {
    id: string;
    fee: number | null;
    slotMinutes: number;
    qualification: string | null;
    experienceYears: number | null;
    clinic: { name: string; city: string | null; timezone?: string | null };
    specialization: { name: string };
    user?: { name: string } | null;
  };
  initialDate?: string;
  initialSlots?: AvailableSlot[];
};

type ConfirmationDetails = {
  date: string;
  time: string;
  reason: string;
};

function getLocalToday(timeZone = "Asia/Karachi"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function DoctorBookingCard({
  doctor,
  initialDate,
  initialSlots,
}: DoctorProps) {
  const todayStr =
    initialDate ?? getLocalToday(doctor.clinic.timezone || "Asia/Karachi");

  const slotCacheRef = useRef<Record<string, AvailableSlot[]>>(
    initialSlots ? { [todayStr]: initialSlots } : {}
  );

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [slots, setSlots] = useState<AvailableSlot[]>(initialSlots ?? []);
  const [hasCheckedSlots, setHasCheckedSlots] = useState(Boolean(initialSlots));
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [reason, setReason] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [bookingConfirmation, setBookingConfirmation] = useState<ConfirmationDetails | null>(null);

  async function handleLoadSlots(date: string, forceRefresh = false) {
    if (!date) return;
    setSelectedDate(date);
    setSelectedSlot(null);
    setMessage(null);

    if (!forceRefresh && slotCacheRef.current[date]) {
      setSlots(slotCacheRef.current[date]);
      setHasCheckedSlots(true);
      return;
    }

    setLoadingSlots(true);
    const res = await fetchSlotsAction(doctor.id, date);
    setLoadingSlots(false);
    setHasCheckedSlots(true);

    if (res.success && res.slots) {
      slotCacheRef.current[date] = res.slots;
      setSlots(res.slots);
    } else {
      setMessage({ text: res.error ?? "Could not load slots", isError: true });
    }
  }

  async function handleBook() {
    if (!selectedSlot || !reason.trim() || submitting) return;
    setSubmitting(true);
    setMessage(null);

    const startsAtIso =
      selectedSlot.startsAt instanceof Date
        ? selectedSlot.startsAt.toISOString()
        : new Date(selectedSlot.startsAt).toISOString();

    const res = await bookAppointmentAction({
      doctorId: doctor.id,
      startsAt: startsAtIso,
      reason: reason.trim(),
    });

    setSubmitting(false);

    if (res.success) {
      delete slotCacheRef.current[selectedDate];
      setBookingConfirmation({
        date: selectedDate,
        time: selectedSlot.formattedTime,
        reason: reason.trim(),
      });
      setSelectedSlot(null);
      setReason("");
      setSlots([]);
      setHasCheckedSlots(false);
    } else {
      delete slotCacheRef.current[selectedDate];
      const errText =
        res.error === "SLOT_ALREADY_BOOKED"
          ? "This slot was just taken by another patient. Please pick another."
          : res.error === "UNAUTHENTICATED"
          ? "Please sign in to book an appointment."
          : "Booking failed. Please try again.";
      setMessage({ text: errText, isError: true });
    }
  }

  function handleReset() {
    setBookingConfirmation(null);
    handleLoadSlots(selectedDate, true);
  }

  const selectedTimeMs = selectedSlot
    ? new Date(selectedSlot.startsAt).getTime()
    : null;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-teal-300 hover:shadow-md">
      <div>
        {/* Doctor Header */}
        <div className="border-b border-slate-100 pb-5">
          <div className="flex items-start justify-between gap-3">
            <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
              {doctor.specialization.name}
            </span>
            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
              {doctor.slotMinutes} min visit
            </span>
          </div>

          <h2
            className={`${serif} mt-2.5 text-xl font-semibold tracking-tight text-slate-900`}
          >
            {doctor.user?.name || doctor.qualification || "General Specialist"}
          </h2>

          {doctor.user?.name && doctor.qualification && (
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {doctor.qualification}
            </p>
          )}

          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <Icon name="shield" className="h-3.5 w-3.5 shrink-0 text-teal-700" />
            <span>
              {doctor.clinic.name}
              {doctor.clinic.city ? ` • ${doctor.clinic.city}` : ""}
            </span>
          </p>

          {/* Key Metadata Strip */}
          <div className="mt-4 grid grid-cols-2 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 text-xs">
            <div className="px-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Consultation Fee
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                PKR {(doctor.fee ?? 0).toLocaleString("en-PK")}
              </p>
            </div>
            <div className="px-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Experience
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {doctor.experienceYears ?? 0} Years
              </p>
            </div>
          </div>
        </div>

        {/* Booking Body */}
        {bookingConfirmation ? (
          <div className="mt-5 space-y-4 rounded-xl border border-teal-200 bg-teal-50/70 p-4">
            <div className="flex items-center gap-2.5 text-teal-900">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-800 text-white">
                <Icon name="check" className="h-3.5 w-3.5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold">Appointment Confirmed</h3>
                <p className="text-[11px] text-teal-800">
                  Your slot has been reserved at {doctor.clinic.name}.
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-teal-200/80 bg-white p-3 text-xs text-slate-700">
              <p className="flex justify-between">
                <span className="font-medium text-slate-500">Date</span>
                <span className="font-mono font-semibold text-slate-900">
                  {bookingConfirmation.date}
                </span>
              </p>
              <p className="flex justify-between">
                <span className="font-medium text-slate-500">Time</span>
                <span className="font-mono font-semibold text-slate-900">
                  {bookingConfirmation.time}
                </span>
              </p>
              <p className="flex justify-between gap-4 border-t border-slate-100 pt-1.5">
                <span className="shrink-0 font-medium text-slate-500">Reason</span>
                <span className="truncate font-semibold text-slate-900">
                  {bookingConfirmation.reason}
                </span>
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Link
                href="/dashboard"
                prefetch={true}
                className="flex-1 rounded-lg bg-teal-800 py-2.5 text-center text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                View in Dashboard
              </Link>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                Book Another
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-7">
                <label className="block text-xs font-semibold text-slate-700">
                  Appointment Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  min={todayStr}
                  onChange={(e) => handleLoadSlots(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div className="sm:col-span-5">
                <button
                  type="button"
                  onClick={() => handleLoadSlots(selectedDate, true)}
                  disabled={loadingSlots}
                  className="w-full rounded-lg border border-teal-200 bg-teal-50 px-3 py-2.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"
                >
                  {loadingSlots ? "Checking..." : "Refresh Slots"}
                </button>
              </div>
            </div>

            {slots.length > 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    Available Time Slots
                  </label>
                  <span className="text-[11px] font-medium text-teal-800">
                    {slots.length} open
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {slots.map((s) => {
                    const slotTimeMs = new Date(s.startsAt).getTime();
                    const isSelected = selectedTimeMs === slotTimeMs;
                    return (
                      <button
                        type="button"
                        key={slotTimeMs}
                        onClick={() => setSelectedSlot(s)}
                        className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                          isSelected
                            ? "border-teal-800 bg-teal-800 text-white shadow-sm"
                            : "border-slate-300 bg-white text-slate-700 hover:border-teal-700 hover:bg-teal-50"
                        }`}
                      >
                        {s.formattedTime}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              hasCheckedSlots &&
              !loadingSlots && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs text-slate-500">
                  No open slots on <span className="font-mono font-medium text-slate-700">{selectedDate}</span>. Try selecting another date.
                </div>
              )
            )}

            {selectedSlot && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Reason for Visit <span className="text-teal-700">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Routine checkup, fever..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleBook();
                      }
                    }}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleBook}
                  disabled={submitting || !reason.trim()}
                  className="w-full rounded-lg bg-teal-800 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting
                    ? "Confirming Appointment..."
                    : `Confirm Booking (${selectedSlot.formattedTime})`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {message && (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            message.isError
              ? "border-rose-200 bg-rose-50 text-rose-900"
              : "border-teal-200 bg-teal-50 text-teal-900"
          }`}
        >
          <Icon
            name={message.isError ? "shield" : "check"}
            className={`h-4 w-4 shrink-0 ${
              message.isError ? "text-rose-700" : "text-teal-700"
            }`}
          />
          <span>{message.text}</span>
        </div>
      )}
    </article>
  );
}