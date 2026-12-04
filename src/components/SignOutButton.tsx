"use client";

import { useEffect, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { Icon } from "@/components/landing/Icon";

type SignOutButtonProps = {
  variant?: "dark" | "light";
  /** Hide the text label below the `sm` breakpoint (icon-only on phones). */
  responsiveLabel?: boolean;
  className?: string;
};

const VARIANTS = {
  dark: "border-slate-700 bg-slate-800 text-slate-200 hover:border-rose-500/50 hover:bg-rose-950/60 hover:text-rose-200 focus-visible:ring-offset-slate-900",
  light:
    "border-slate-300 bg-white text-slate-700 shadow-sm hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-offset-white",
};

function LogOutIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function SignOutButton({
  variant = "dark",
  responsiveLabel = true,
  className = "",
}: SignOutButtonProps) {
  const { pending } = useFormStatus();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock background scroll while the sign-out overlay is visible
  useEffect(() => {
    if (!pending) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [pending]);

  const label = pending ? "Signing out…" : "Sign out";

  return (
    <>
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        aria-label={label}
        title="Sign out"
        className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg border px-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-75 sm:px-3.5 ${VARIANTS[variant]} ${className}`}
      >
        {pending ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        ) : (
          <LogOutIcon className="h-4 w-4" />
        )}
        <span className={responsiveLabel ? "hidden sm:inline" : ""}>{label}</span>
      </button>

      {mounted &&
        pending &&
        createPortal(
          <div
            role="status"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-6 backdrop-blur-sm"
          >
            <div className="w-full max-w-xs rounded-xl border border-slate-200 bg-white px-7 py-8 text-center shadow-2xl">
              <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 animate-ping rounded-xl bg-teal-600/20"
                />
                <span className="relative flex h-14 w-14 items-center justify-center rounded-xl bg-teal-800 text-white shadow-sm">
                  <Icon name="pulse" className="h-7 w-7" />
                </span>
              </div>

              <p className="mt-4 text-base font-bold tracking-tight text-slate-900">
                MediAI <span className="text-teal-700">Care</span>
              </p>
              <p className="mt-1.5 text-sm font-semibold text-slate-800">Signing out…</p>
              <p className="mt-1 text-xs text-slate-500">Securing your clinical session</p>

              <div
                aria-hidden="true"
                className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
              >
                <div className="h-full w-2/5 animate-indeterminate rounded-full bg-teal-700" />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}