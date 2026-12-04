"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";

const links = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#roles", label: "For clinics" },
  { href: "#ai-support", label: "AI support" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        {/* Header Logo */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-teal-800 text-white shadow-sm transition-colors group-hover:bg-teal-900">
            <svg
              className="h-5 w-5 stroke-white"
              viewBox="0 0 24 24"
              fill="none"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2.5 12h3.5l2.5-5 3.5 10 3-7 2 4h4.5" />
              <circle
                cx="12"
                cy="17"
                r="1.3"
                className="fill-emerald-300 stroke-none"
              />
            </svg>
          </span>

          <span className="text-lg font-bold tracking-tight text-slate-900">
            MediAI <span className="text-teal-800">Care</span>
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              {l.label}
            </a>
          ))}
          <Link
            href="/login"
            prefetch={true}
            className="ml-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            Sign in
          </Link>
          <Link
            href="/doctors"
            prefetch={true}
            className="ml-1.5 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            Book appointment
          </Link>
        </nav>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 md:hidden"
        >
          <Icon name={open ? "close" : "menu"} className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {open && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="border-t border-slate-200 bg-white px-6 py-4 shadow-lg md:hidden"
        >
          <ul className="space-y-1">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  {l.label}
                </a>
              </li>
            ))}
            <li className="pt-2">
              <Link
                href="/login"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="block rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Sign in
              </Link>
            </li>
            <li className="pt-1.5">
              <Link
                href="/doctors"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="block rounded-lg bg-teal-800 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-teal-900"
              >
                Book appointment
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}