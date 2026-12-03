"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./Icon";

const serif = "font-[family-name:var(--font-serif)]";

const specialties = [
  {
    name: "General Physician",
    doctor: "Dr. Kamran Siddiqui",
    clinic: "Noor Family Clinic • Gulberg",
    fee: "PKR 1,500",
  },
  {
    name: "Dermatology",
    doctor: "Dr. Mehwish Zafar",
    clinic: "Noor Family Clinic • Gulberg",
    fee: "PKR 2,800",
  },
  {
    name: "Pediatrics",
    doctor: "Dr. Ayesha Tariq",
    clinic: "City Care Center • DHA",
    fee: "PKR 2,000",
  },
];

const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const times = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
];

function isTaken(s: number, d: number, t: number) {
  return (s * 7 + d * 5 + t * 3) % 4 === 0;
}

export function BookingPreview() {
  const [specialty, setSpecialty] = useState(0);
  const [day, setDay] = useState(0);
  const [time, setTime] = useState<number | null>(2);

  const pickSpecialty = (i: number) => {
    setSpecialty(i);
    setTime(null);
  };
  const pickDay = (i: number) => {
    setDay(i);
    setTime(null);
  };

  const activeSpec = specialties[specialty];
  const openCount = times.filter((_, i) => !isTaken(specialty, day, i)).length;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/70 sm:p-7">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
            <span className="h-2 w-2 rounded-full bg-teal-600" />
            Interactive Slot Preview
          </span>
          <h2 className={`${serif} mt-1 text-xl font-semibold text-slate-900`}>
            Preview an appointment
          </h2>
        </div>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          Sample schedule
        </span>
      </div>

      {/* Specialty Selector */}
      <fieldset className="mt-5">
        <legend className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          1. Specialty
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {specialties.map((s, i) => (
            <button
              key={s.name}
              type="button"
              onClick={() => pickSpecialty(i)}
              aria-pressed={specialty === i}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                specialty === i
                  ? "border-teal-800 bg-teal-800 text-white shadow-sm"
                  : "border-slate-300 bg-white text-slate-700 hover:border-teal-700 hover:bg-teal-50/50"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Sample Clinician Strip */}
      <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs">
        <div>
          <p className="font-semibold text-slate-900">{activeSpec.doctor}</p>
          <p className="text-[11px] text-slate-500">{activeSpec.clinic}</p>
        </div>
        <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-1 font-mono text-[11px] font-semibold text-teal-800">
          {activeSpec.fee}
        </span>
      </div>

      {/* Day Selector */}
      <fieldset className="mt-4">
        <legend className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          2. Day
        </legend>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {days.map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => pickDay(i)}
              aria-pressed={day === i}
              className={`rounded-lg border py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                day === i
                  ? "border-teal-800 bg-teal-50 text-teal-900"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Time Slots */}
      <fieldset className="mt-4">
        <div className="flex items-center justify-between">
          <legend className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            3. Available times
          </legend>
          <span className="text-[11px] font-medium text-teal-800">
            {openCount} open
          </span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {times.map((t, i) => {
            const taken = isTaken(specialty, day, i);
            const selected = time === i;
            return (
              <button
                key={t}
                type="button"
                disabled={taken}
                onClick={() => setTime(i)}
                aria-pressed={selected}
                className={`rounded-lg border py-2 font-mono text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  taken
                    ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through"
                    : selected
                    ? "border-teal-800 bg-teal-800 text-white shadow-sm"
                    : "border-slate-300 bg-white text-slate-700 hover:border-teal-700 hover:bg-teal-50"
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Live Selection Summary */}
      <div
        className="mt-5 flex min-h-[3.25rem] items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs"
        aria-live="polite"
      >
        {time === null ? (
          <p className="flex items-center gap-2 text-slate-500">
            <Icon name="clock" className="h-4 w-4 shrink-0 text-teal-700" />
            Select an open time slot above to preview your visit ticket.
          </p>
        ) : (
          <div className="flex w-full items-center justify-between gap-2">
            <p className="text-slate-700">
              <span className="font-semibold text-slate-900">
                {activeSpec.doctor}
              </span>{" "}
              ({activeSpec.name})
            </p>
            <span className="shrink-0 rounded-md bg-teal-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
              {days[day]} • {times[time]}
            </span>
          </div>
        )}
      </div>

      <Link
        href="/doctors"
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
      >
        <span>Browse Real Doctors &amp; Book</span>
        <Icon name="arrow" className="h-4 w-4" />
      </Link>
      <p className="mt-3 text-center text-[11px] text-slate-500">
        Illustrative preview. Real live slots appear after choosing a clinic doctor.
      </p>
    </div>
  );
}