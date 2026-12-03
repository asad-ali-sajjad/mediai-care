import Link from "next/link";
import { Icon } from "@/components/landing/Icon";

const serif = "font-[family-name:var(--font-serif)]";

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 text-slate-800">
      {/* Top Minimal Brand Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-800 text-white shadow-sm">
              <Icon name="pulse" className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              MediAI <span className="text-teal-800">Care</span>
            </span>
          </Link>

          <Link
            href="/login"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            Switch Account
          </Link>
        </div>
      </header>

      {/* Centered Access Restriction Card */}
      <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-6 py-12">
        <section className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700">
            <Icon name="lock" className="h-6 w-6" />
          </div>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 font-mono text-xs font-semibold text-rose-800">
            <span>HTTP 403</span>
            <span aria-hidden="true">•</span>
            <span>RESTRICTED WORKSPACE</span>
          </div>

          <h1
            className={`${serif} mt-4 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
          >
            Access Forbidden
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            You do not have permission to view this page with your current role.
            Clinic workspaces are isolated by role-based access control.
          </p>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-left text-xs text-slate-600">
            <div className="flex items-start gap-2.5">
              <Icon
                name="shield"
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
              />
              <p className="leading-relaxed">
                If you believe you need access to this workspace, ask your clinic
                administrator to verify your assigned staff role or switch to an
                authorized account.
              </p>
            </div>
          </div>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/dashboard"
              className="flex-1 rounded-lg bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              Back to Dashboard
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              Home
            </Link>
          </div>
        </section>
      </main>

      {/* Subtle Security Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        MediAI Care • Role-Based Access Enforcement
      </footer>
    </div>
  );
}