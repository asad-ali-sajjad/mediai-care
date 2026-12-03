"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, type IconName } from "./Icon";

const serif = "font-[family-name:var(--font-serif)]";

const roles: {
  id: string;
  label: string;
  badge: string;
  icon: IconName;
  heading: string;
  subtitle: string;
  points: string[];
  href: string;
  cta: string;
}[] = [
  {
    id: "patients",
    label: "Patients",
    badge: "PATIENT PORTAL",
    icon: "users",
    heading: "Book and manage visits on your own time",
    subtitle:
      "Browse verified clinic doctors, reserve instant time slots, and access your prescriptions from any device.",
    points: [
      "One account across participating clinics",
      "Choose a doctor and see real time slots",
      "Printable appointment tickets & live queue tracking",
      "View your own visit history and clinical documents",
    ],
    href: "/dashboard",
    cta: "Open Patient Dashboard",
  },
  {
    id: "reception",
    label: "Reception",
    badge: "FRONT DESK",
    icon: "clipboard",
    heading: "Keep the front desk calm and organized",
    subtitle:
      "Handle walk-in arrivals and scheduled check-ins without paper registers or duplicate token numbers.",
    points: [
      "Register walk-in patients in seconds",
      "Atomic daily token numbers issued without duplicates",
      "One-click check-in, call-to-room, and no-show actions",
      "Live queue display for the clinic waiting area",
    ],
    href: "/reception",
    cta: "Open Reception Desk",
  },
  {
    id: "doctors",
    label: "Doctors",
    badge: "CLINICIAN WORKSPACE",
    icon: "pulse",
    heading: "A clear, focused clinical workspace",
    subtitle:
      "See today's queue, patient history, and clinician-reviewed AI decision support in one structured view.",
    points: [
      "Real-time daily schedule and queue progression",
      "Review patient history and prior notes before the visit",
      "Write structured consultation notes and advice",
      "Review AI screening results with attention explanations",
    ],
    href: "/doctor",
    cta: "Open Doctor Workspace",
  },
  {
    id: "admins",
    label: "Clinic admins",
    badge: "CLINIC GOVERNANCE",
    icon: "shield",
    heading: "Control your clinic, and only your clinic",
    subtitle:
      "Configure doctor shifts, leave blocks, consultation fees, and booking policies with strict tenant isolation.",
    points: [
      "Manage doctor fees, slot durations, and weekly shifts",
      "Block leave dates and control online booking windows",
      "Record immutable fee collections and refunds in the ledger",
      "Data is isolated to your clinic at the database level",
    ],
    href: "/admin",
    cta: "Open Clinic Admin",
  },
];

export function RoleTabs() {
  const [active, setActive] = useState(0);
  const role = roles[active];

  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key === "ArrowRight") setActive((i + 1) % roles.length);
    if (e.key === "ArrowLeft") setActive((i - 1 + roles.length) % roles.length);
  };

  return (
    <div className="mt-10">
      <div
        role="tablist"
        aria-label="Clinic roles"
        className="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1.5"
      >
        {roles.map((r, i) => (
          <button
            key={r.id}
            role="tab"
            id={`tab-${r.id}`}
            aria-selected={active === i}
            aria-controls={`panel-${r.id}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKey(e, i)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              active === i
                ? "bg-white text-teal-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Icon name={r.icon} className="h-4 w-4 text-teal-700" />
            {r.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`panel-${role.id}`}
        aria-labelledby={`tab-${role.id}`}
        className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-800">
              {role.badge}
            </span>
            <h3 className={`${serif} mt-2.5 text-2xl font-semibold text-slate-900`}>
              {role.heading}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {role.subtitle}
            </p>
          </div>

          <Link
            href={role.href}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <span>{role.cta}</span>
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>

        <ul className="mt-6 grid gap-3.5 sm:grid-cols-2">
          {role.points.map((p) => (
            <li
              key={p}
              className="flex items-start gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 text-sm text-slate-700 shadow-2xs"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                <Icon name="check" className="h-3.5 w-3.5" />
              </span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}