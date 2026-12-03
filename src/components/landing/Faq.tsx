"use client";

import { useState } from "react";
import { Icon } from "./Icon";

const items = [
  {
    q: "Do I need a separate account for each clinic?",
    a: "No. You have one patient account. Each clinic keeps its own records and visits for you, and clinics cannot see each other's data.",
  },
  {
    q: "Can I sign in with my phone number?",
    a: "Yes. You can sign in with your email or your phone number, in local or international format.",
  },
  {
    q: "Is the AI skin screening a diagnosis?",
    a: "No. It is a decision-support tool. Results are reviewed by a qualified doctor, and uncertain cases are routed to a clinician rather than guessed.",
  },
  {
    q: "How is my information protected?",
    a: "Clinic data is isolated at the database level, access depends on your role, accounts are temporarily locked after repeated failed sign-ins, and security records are kept in an append-only audit log.",
  },
  {
    q: "What if I need urgent care?",
    a: "Do not use this website for emergencies. Call your local emergency hotline (e.g., Rescue 1122) or go directly to the nearest hospital emergency department.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="mt-10 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div
            key={item.q}
            className={`transition-colors ${isOpen ? "bg-teal-50/25" : "bg-white"}`}
          >
            <h3>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                aria-expanded={isOpen}
                aria-controls={`faq-${i}`}
                className="flex w-full items-center justify-between gap-4 px-6 py-4.5 text-left text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"
              >
                <span>{item.q}</span>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isOpen
                      ? "border-teal-200 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-slate-50 text-slate-500"
                  }`}
                >
                  <Icon
                    name="chevron"
                    className={`h-4 w-4 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>
            </h3>
            <div
              id={`faq-${i}`}
              role="region"
              hidden={!isOpen}
              className="px-6 pb-5 text-sm leading-relaxed text-slate-600"
            >
              {item.a}
            </div>
          </div>
        );
      })}
    </div>
  );
}